import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { allConversations, conversations, essentials } from '../../catalog/conversations.ts'
import { choiceOptions } from '../domain/choices.ts'
import { expressionsOf, replyOptions, type Turn } from '../domain/conversation.ts'
import { nextBatch, topicBatch } from '../domain/progress.ts'
import type { Progress } from '../progress/useProgress.ts'
import { findPhrases, shownIds } from './search.ts'
import { situations } from './essentials.ts'
import { Topics } from '../screens/Topics.tsx'
import { search, shopSearch } from '../train/content.ts'
import { catalog, expressionById, topics } from './index.ts'
import { clusterMembers, clusters } from './clusters.ts'
import { publicConversations, publicEssentials, retiredConversations, withheldConversations } from './publicConversations.ts'
import { heldForNativeReview, nativeApprovals, publicCatalog, withheld } from './withheld.ts'
import { learnCatalog } from './inventory.ts'

const heldText = [...withheld].flatMap(id => [expressionById.get(id)!.hangul, expressionById.get(id)!.english])

it('withholds every held safety Expression while nothing is approved, and keeps it in the source Catalog', () => {
  expect(nativeApprovals).toEqual([])
  expect([...withheld].sort()).toEqual([...heldForNativeReview].sort())
  for (const id of withheld) expect(expressionById.has(id), id).toBe(true)
  expect(publicCatalog.length).toBe(catalog.length - withheld.size)
  expect(publicCatalog.some(e => withheld.has(e.id))).toBe(false)
  // The everyday help and symptom lines are not held.
  for (const id of ['pharmacy-where', 'help-me-please', 'headache', 'since-yesterday', 'once-more']) expect(withheld.has(id), id).toBe(false)
})

it('withholds the original pharmacy script, kept in the source with the other retired scripts, and lists every Essentials one', () => {
  expect([...withheldConversations]).toEqual(['pharmacy'])
  expect(allConversations.some(c => c.id === 'pharmacy')).toBe(true)
  expect(retiredConversations.has('pharmacy')).toBe(true)
  expect(publicEssentials.map(c => c.id)).toEqual(essentials.map(c => c.id))
  expect(publicConversations.map(c => c.id)).toEqual(essentials.map(c => c.id))
  expect([...retiredConversations].sort()).toEqual(conversations.map(c => c.id).sort())
  for (const c of publicConversations) {
    const distractors = Object.values(c.turns).flatMap((t: Turn) => t.kind === 'reply' ? t.distractors ?? [] : [])
    for (const id of [...expressionsOf(c), ...distractors]) expect(withheld.has(id), `${c.id}: ${id}`).toBe(false)
  }
})

it('never finds, browses or groups a withheld Expression in the Phrasebook or the train lookup', () => {
  const found = (q: string) => shownIds(findPhrases(q))
  // Browsing everything, every Topic, and searches aimed straight at the held lines.
  const queries = ['', 'allergy', 'allergic', 'peanut', 'ambulance', 'police', 'emergency', 'urgent', 'help', 'medicine',
    'cold', 'dosage', 'three times', 'drowsy', '119', '112', '알레르기', '구급차', '약', 'yak', 'il-il-gu', 'gyeong-chal']
  for (const q of queries) for (const id of found(q)) expect(withheld.has(id), `${q || '(browse)'}: ${id}`).toBe(false)
  for (const t of topics) for (const id of shownIds(findPhrases('', { topic: t.id }))) expect(withheld.has(id), `${t.id}: ${id}`).toBe(false)
  for (const s of situations) for (const id of shownIds(findPhrases('', { situation: s.id }))) expect(withheld.has(id), `${s.id}: ${id}`).toBe(false)
  for (const c of clusters) for (const e of clusterMembers(c)) expect(withheld.has(e.id), c.id).toBe(false)
  // The safe basics are still found.
  expect(found('pharmacy')).toEqual(expect.arrayContaining(['pharmacy-where', 'help-me-please', 'headache']))
  expect(found('help')).toContain('help-me-please')
  expect(found('repeat')).toContain('once-more')
  for (const q of queries) for (const e of [...search(q), ...shopSearch(q)]) expect(withheld.has(e.id), `train ${q}: ${e.id}`).toBe(false)
})

it('never introduces, offers or counts a withheld Expression in practice', () => {
  const introduced = new Set<string>()
  // Every Batch, until the course is used up.
  for (let batch = nextBatch(learnCatalog, introduced); batch.length; batch = nextBatch(learnCatalog, introduced)) {
    for (const e of batch) {
      expect(withheld.has(e.id), e.id).toBe(false)
      introduced.add(e.id)
    }
  }
  expect(introduced.size).toBe(learnCatalog.length)
  // Focus on a withheld Expression cannot pull it into a Batch built from the course.
  const focus = new Set(withheld)
  for (const t of topics) for (const e of topicBatch(learnCatalog, t.id, new Set(), focus)) expect(withheld.has(e.id), e.id).toBe(false)
  // No withheld Expression is a choice option or a Reply option in any Conversation that can be opened.
  for (const e of learnCatalog) for (const id of choiceOptions(e, learnCatalog, new Set(), new Set())) expect(withheld.has(id), `${e.id}: ${id}`).toBe(false)
  for (const c of publicConversations) {
    for (const t of Object.values(c.turns)) {
      if (t.kind !== 'reply') continue
      for (const mode of ['guided', 'free'] as const) {
        for (const id of replyOptions(t, c.topic, [], new Set(), Math.random, 4, mode)) expect(withheld.has(id), `${c.id}: ${id}`).toBe(false)
      }
    }
  }
})

it('leaves withheld Expressions out of the Topic counts and the Learn buttons', () => {
  const progress = {
    practiceCatalog: learnCatalog, introduced: new Set(), learned: new Set(), ignored: new Set(), focus: new Set(),
    stars: new Map(), foundations: new Set<string>(),
  } as unknown as Progress
  const html = renderToStaticMarkup(createElement(Topics, { progress, openLesson() {}, onOpen() {}, onLearn() {} }))
  const health = learnCatalog.filter(e => e.topic === 'health').length
  expect(health).toBeLessThan(catalog.filter(e => e.topic === 'health').length)
  expect(html).toContain(`0/${health} introduced`)
  for (const text of heldText) expect(html, text).not.toContain(text)
})
