import { BOARD } from '../welcome/board.ts'
import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { expressions as koreanExpressions } from '../../catalog/catalog.ts'
import { allConversations, conversations, essentials } from '../../catalog/conversations.ts'
import { choiceOptions } from '../domain/choices.ts'
import { expressionsOf, type Conversation } from '../domain/conversation.ts'
import { focusQueue, nextBatch, topicBatch } from '../domain/progress.ts'
import { newConversationCard, newDirectionCard } from '../domain/scheduler.ts'
import type { DirectionCard } from '../domain/types.ts'
import { lessons } from '../foundations/Foundations.tsx'
import { sharedStats } from '../packs/stats.ts'
import { summarizeProgress, type StoredProgress } from '../progress/useProgress.ts'
import { ConversationsPage } from '../screens/Conversations.tsx'
import { Stats } from '../screens/Stats.tsx'
import { Topics } from '../screens/Topics.tsx'
import { core, helpSections, quickPhrases } from './essentials.ts'
import { catalog, expressionById, topics } from './index.ts'
import { koreanConversationOnly, koreanCourse, koreanLearnable, koreanReference, koreanSurfaced, learnCatalog } from './inventory.ts'
import { offeredConversations, publicConversations, retiredConversations } from './publicConversations.ts'
import { findPhrases, shownIds } from './search.ts'
import { publicCatalog, withheld } from './withheld.ts'

// The Korean relaunch inventory (src/catalog/inventory.ts): Learn, reviews, Focus, options, counts and the landing page
// teach and show only the course, Start Here shows its reference words, and the six Essentials Conversations their own
// lines. Everything else stays in the source and in stored Progress, untouched, and is never surfaced.

/** Omitted by the approved content cut (spec: Editorial rules), plus lines only the retired scripts use. */
const omitted = [
  'keep-up-good-work', 'ticket-to-busan', 'staying-a-month', 'instalment-heard', 'gift-wrap-heard', 'points-card-heard',
  'thank-you-2', 'thanks-soft', 'thanks-for-help', 'see-you-again', 'heat-up-heard', 'heat-it-up', 'price-3200-heard',
  'price-6800-heard', 'two-for-heard', 'discount', 'beer', 'soju', 'zero',
]

const lessonTerms = (l: (typeof lessons)[number]) => [...l.examples.map((e) => e.term), ...l.groups.flatMap((g) => g.items), l.listen, l.say]
const conversationIds = (c: Conversation) => [
  ...expressionsOf(c),
  ...Object.values(c.turns).flatMap((t) => (t.kind === 'reply' ? (t.distractors ?? []) : [])),
]
const koreanIds = new Set(koreanExpressions.map((e) => e.id))
const course = new Set(koreanCourse)
const shownInStartHere = new Set(lessons.flatMap(lessonTerms).map((t) => t.id).filter((id) => koreanIds.has(id)))
const usedByEssentials = new Set(essentials.flatMap(conversationIds))
const numbersOf = (ids: string[]) => ids.filter((id) => expressionById.get(id)!.topic === 'numbers')

function fresh(over: Partial<StoredProgress> = {}): StoredProgress {
  return {
    introductions: [], cards: [], answers: [], sessions: [], stars: [], focus: [], ignored: [], conversationCards: [], foundations: [],
    ...over,
  }
}

const learned = (id: string, at = 1): DirectionCard => ({ ...newDirectionCard(id, 'speak', at), stability: 30, learnedAt: at, due: at })

describe('the role boundary', () => {
  it('lists real, unique Expressions in exactly one role each, with no withheld one', () => {
    const all = [...koreanCourse, ...koreanReference, ...koreanConversationOnly]
    for (const id of all) expect(koreanIds.has(id), id).toBe(true)
    expect(new Set(all).size, 'an id is in two roles or listed twice').toBe(all.length)
    for (const id of all) expect(withheld.has(id), id).toBe(false)
    expect(koreanSurfaced.size).toBe(all.length)
  })

  it('makes the course the whole lookup core plus the Numbers and time words Start Here teaches', () => {
    for (const id of core) expect(course.has(id), `core ${id}`).toBe(true)
    for (const id of [...quickPhrases, ...helpSections.flatMap((s) => s.ids)]) expect(course.has(id), id).toBe(true)
    const extra = koreanCourse.filter((id) => !core.has(id))
    expect(extra.filter((id) => expressionById.get(id)!.topic !== 'numbers').sort()).toEqual(['thirty-minutes', 'three-oclock', 'yesterday'])
    expect(numbersOf(extra).sort()).toEqual([
      ...Array.from({ length: 10 }, (_, i) => `native-${i + 1}`), ...Array.from({ length: 10 }, (_, i) => `sino-${i + 1}`),
      'sino-100', 'sino-1000', 'sino-10000', 'won', 'counter-one', 'counter-two', 'counter-three', 'counter-four',
    ].sort())
    expect(learnCatalog.map((e) => e.id)).toEqual([...koreanCourse])
    expect([...koreanLearnable]).toEqual([...koreanCourse])
  })

  it('classifies exactly what the six Essentials Conversations use beyond the course as Conversation only', () => {
    expect([...usedByEssentials].filter((id) => !course.has(id)).sort()).toEqual([...koreanConversationOnly].sort())
  })

  it('classifies exactly what Start Here shows beyond the course and the Conversations as reference', () => {
    const reference = [...shownInStartHere].filter((id) => !course.has(id) && !koreanConversationOnly.includes(id))
    expect(reference.sort()).toEqual([...koreanReference].sort())
  })

  it('omits everything else, including the cut phrases, while keeping them in the source', () => {
    for (const id of omitted) {
      expect(koreanIds.has(id), `${id} stays in the source`).toBe(true)
      expect(koreanSurfaced.has(id), `${id} is omitted`).toBe(false)
    }
    // The course is the essentials-first inventory, not the whole public Catalog.
    expect(publicCatalog.length).toBe(328)
    expect(learnCatalog.length).toBe(129)
    expect(koreanSurfaced.size).toBeLessThan(publicCatalog.length / 2)
  })
})

describe('a fresh Learn sequence', () => {
  const batches: string[][] = []
  const introduced = new Set<string>()
  for (let b = nextBatch(learnCatalog, introduced); b.length; b = nextBatch(learnCatalog, introduced)) {
    batches.push(b.map((e) => e.id))
    for (const e of b) introduced.add(e.id)
  }
  const sequence = batches.flat()
  const at = (id: string) => sequence.indexOf(id)

  it('starts with courtesy and repair only: Say these first, then the first polite requests and repair', () => {
    expect(batches[0].slice(0, 6)).toEqual(['hello', 'thank-you', 'excuse-me-attention', 'help-me-please', 'once-more', 'slowly-please'])
    expect(batches[0]).toEqual(expect.arrayContaining(['sorry', 'this-one-please', 'i-dont-understand', 'speak-english', 'its-okay']))
    expect(numbersOf(batches[0])).toEqual([])
    expect(batches[0]).toHaveLength(15)
  })

  it('brings Numbers in gradually from the second Batch, small ones first, never more than three at a time', () => {
    expect(numbersOf(batches[1])).toEqual(['sino-1', 'sino-2', 'sino-3'])
    for (const b of batches) expect(numbersOf(b).length).toBeLessThanOrEqual(3)
    expect(at('sino-1')).toBeLessThan(at('sino-5'))
    expect(at('sino-5')).toBeLessThan(at('sino-10'))
    expect(at('sino-10')).toBeLessThan(at('sino-10000'))
  })

  it('teaches every reusable courtesy and repair phrase before any travel situation, then the units in Start Here order', () => {
    const basics = ['hello', 'thank-you', 'sorry', 'excuse-me-attention', 'excuse-me-passing', 'goodbye-staying', 'goodbye-leaving',
      'once-more', 'pardon', 'slowly-please', 'i-dont-understand', 'write-it-please', 'speak-english', 'dont-speak-korean',
      'help-me-please', 'just-a-moment', 'yes', 'no', 'its-okay', 'here-you-are', 'what-is-this', 'there-is', 'there-isnt']
    const travel = ['menu-please', 'card-ok', 'station-where', 'to-this-address', 'have-reservation', 'pharmacy-where']
    const lastBasic = Math.max(...basics.map(at))
    for (const id of travel) expect(at(id), id).toBeGreaterThan(lastBasic)
    expect(travel.map(at)).toEqual([...travel.map(at)].sort((a, b) => a - b))
  })

  it('introduces the whole course once and nothing omitted, withheld or Conversation only', () => {
    expect(sequence.sort()).toEqual([...koreanCourse].sort())
    for (const id of [...omitted, ...withheld, ...koreanConversationOnly, ...koreanReference]) expect(introduced.has(id), id).toBe(false)
  })
})

describe('practice paths', () => {
  it('builds Topic Batches, options and Focus only from the course', () => {
    const focusAll = new Set(catalog.map((e) => e.id))
    for (const t of topics) for (const e of topicBatch(learnCatalog, t.id, new Set(), focusAll, Math.random, 500)) expect(course.has(e.id), e.id).toBe(true)
    for (const e of learnCatalog) for (const id of choiceOptions(e, learnCatalog, new Set(), new Set())) expect(course.has(id), `${e.id}: ${id}`).toBe(true)
  })

  it('keeps stored Progress for omitted and withheld Expressions but never schedules, reviews, focuses or counts it', () => {
    const stored = fresh({
      introductions: ['keep-up-good-work', 'ticket-to-busan', 'allergy', 'hello'].map((expressionId) => ({ expressionId })),
      cards: [learned('keep-up-good-work'), learned('ticket-to-busan'), learned('allergy'), learned('hello')],
      focus: [{ expressionId: 'ticket-to-busan' }, { expressionId: 'hello' }],
      ignored: [{ expressionId: 'gift-wrap-heard' }],
    })
    const before = JSON.stringify(stored)
    const p = summarizeProgress(stored, 10)
    expect([...p.introduced]).toEqual(['hello'])
    expect(p.cards.map((c) => c.expressionId)).toEqual(['hello'])
    expect([...p.learned]).toEqual(['hello'])
    expect([...p.focus]).toEqual(['hello'])
    expect(p.ignored.size).toBe(0)
    expect(p.dueCount).toBe(1)
    expect(focusQueue(p.practiceCards, p.focus, 10).map((c) => c.expressionId)).toEqual(['hello'])
    expect(p.practiceCatalog.map((e) => e.id)).toEqual([...koreanCourse])
    // Nothing stored was changed or dropped: XP still counts every stored card.
    expect(JSON.stringify(stored)).toBe(before)
    expect(p.storedCards).toHaveLength(4)
    // The shared Phrases learned counts the course only.
    expect(sharedStats([{ pack: 'ko', cards: p.storedCards, sessions: [], answers: [], countable: koreanLearnable }], 10).phrasesLearned).toBe(1)
  })

  it('shows Topic and Stats counts over the course, and no Topic left without one', () => {
    const p = summarizeProgress(fresh(), 0)
    const topicsHtml = renderToStaticMarkup(createElement(Topics, { progress: p, openLesson() {}, onOpen() {}, onLearn() {} }))
    expect(topicsHtml).not.toContain('Small talk')
    const greetings = learnCatalog.filter((e) => e.topic === 'greetings').length
    expect(greetings).toBe(7)
    expect(topicsHtml).toContain(`0/${greetings} introduced`)
    const stats = sharedStats([{ pack: 'ko', cards: [], sessions: [], answers: [], countable: koreanLearnable }], 0)
    const statsHtml = renderToStaticMarkup(createElement(Stats, { progress: p, shared: stats }))
    expect(statsHtml).toContain(`<b>0</b> of ${learnCatalog.length} introduced`)
    expect(statsHtml).not.toContain('Small talk')
    for (const id of omitted) {
      const e = expressionById.get(id)!
      expect(topicsHtml + statsHtml, id).not.toContain(e.english)
    }
  })

  it('never finds an omitted Expression in lookup or Help', () => {
    for (const id of omitted) {
      const e = expressionById.get(id)!
      for (const q of [e.english, e.romanization, e.hangul]) expect(shownIds(findPhrases(q)), `${id}: ${q}`).not.toContain(id)
    }
  })

  it('shows only course Expressions on the landing page, and counts them right', () => {
    for (const id of BOARD) expect(course.has(id), id).toBe(true)
    // The page and its link previews are static HTML: every number of phrases in it is the course's.
    const html = readFileSync('welcome/index.html', 'utf8')
    const counts = [...html.matchAll(/(\d+) everyday travel phrases/g)].map((m) => Number(m[1]))
    expect(counts).toEqual([learnCatalog.length, learnCatalog.length, learnCatalog.length])
    expect(html.match(/Korean\s+only, for now/g)).toHaveLength(3)
  })
})

describe('the original Conversations', () => {
  it('are retired from every list and direct open, and kept in the source', () => {
    expect(conversations).toHaveLength(14)
    expect([...retiredConversations].sort()).toEqual(conversations.map((c) => c.id).sort())
    expect(publicConversations.map((c) => c.id)).toEqual(['ko-order-food', 'ko-shop-pay', 'ko-train-exit', 'ko-take-taxi', 'ko-hotel-check-in', 'ko-pharmacy-help'])
    expect(allConversations).toHaveLength(20)
    const p = summarizeProgress(fresh(), 0)
    const page = (openId: string | null) => renderToStaticMarkup(createElement(ConversationsPage, {
      progress: p, openId, onOpen() {}, onPlay() {}, onPrepare() {}, onClose() {},
    }))
    const list = page(null)
    expect(list).not.toContain('More conversations')
    for (const c of conversations) {
      expect(list, c.title).not.toContain(c.title)
      // Opening one by id shows the list instead.
      expect(page(c.id), c.id).toBe(list)
    }
    for (const c of essentials) expect(list).toContain(c.title)
  })

  it('keep a stored run schedule untouched but never list, count or bring it due', () => {
    const stored = fresh({
      conversationCards: [{ ...newConversationCard('convenience-store', 0), due: 0 }, { ...newConversationCard('pharmacy', 0), due: 0 },
        { ...newConversationCard('ko-shop-pay', 0), due: 0 }],
    })
    const p = summarizeProgress(stored, 5)
    expect([...p.conversationCards.keys()]).toEqual(['ko-shop-pay'])
    expect(p.dueConversations).toBe(1)
    expect(stored.conversationCards).toHaveLength(3)
    for (const c of conversations) expect(offeredConversations.has(c.id), c.id).toBe(false)
  })
})
