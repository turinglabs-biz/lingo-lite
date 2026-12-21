import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { allConversations, essentials } from '../../catalog/conversations.ts'
import { clipPaths } from '../../scripts/foundation-review.ts'
import { expressionById } from '../catalog/index.ts'
import { aliases } from '../catalog/lookup.ts'
import { ShowCard } from '../components/ShowCard.tsx'
import {
  canPlay, checkReply, expressionsOf, forMode, replyOptions, scheduleAfterRun, validateConversation, walkIntended,
  type Turn,
} from '../domain/conversation.ts'
import type { Progress } from '../progress/useProgress.ts'
import { ConversationsPage } from '../screens/Conversations.tsx'
import { Home } from '../screens/Home.tsx'
import { findPhrases, phraseIds } from '../catalog/search.ts'
import { advance, canCheck, choices, recommend, type Step } from './checks.ts'
import { course, type Lesson } from './course.ts'
import { Foundations, lessons } from './Foundations.tsx'
import { publicConversations, publicEssentials, withheldConversations } from '../catalog/publicConversations.ts'
import { publicCatalog } from '../catalog/withheld.ts'
import { heldForNativeReview, isApproved, nativeApprovals, unapprovedSafetyUses } from './safety.ts'
import { units } from './units.ts'

const pharmacy = units.find(u => u.id === 'pharmacy')!
const counter = essentials.find(c => c.id === pharmacy.conversation)!
const foundations = course(drafts)
const termsOf = (l: Lesson) => [...l.examples.map(e => e.term), ...l.groups.flatMap(g => g.items)]
type Reply = Extract<Turn, { kind: 'reply' }>
const replies = Object.entries(counter.turns).filter((e): e is [string, Reply] => e[1].kind === 'reply')
const reply = (id: string) => counter.turns[id] as Reply
const staff = ['welcome-heard', 'problem-heard', 'where-hurts-heard', 'since-when-heard', 'certainly-heard']
const held = new Set<string>(heldForNativeReview)
// Everything the unit and Conversation can play or offer: terms, Lines, Catches, Replies and distractors.
const offered = new Set([...termsOf(pharmacy).map(t => t.id), pharmacy.listen.id, pharmacy.say.id, ...expressionsOf(counter),
  ...replies.flatMap(([, t]) => t.distractors ?? [])])
// The English a learner reads in the unit and the Conversation.
const prose = [pharmacy.title, pharmacy.goal, pharmacy.prompt, ...pharmacy.examples.map(e => e.label),
  ...pharmacy.groups.flatMap(g => [g.title, g.hint]), counter.title, counter.setting,
  ...Object.values(counter.turns).flatMap(t => t.kind === 'reply' ? [t.intent] : t.kind === 'catch' ? [t.question, t.answer, ...t.wrong] : []),
  ...[...offered].map(id => expressionById.get(id)!.english)].join('\n')

function fresh(): Progress {
  return {
    practiceCatalog: publicCatalog, introduced: new Set(), learned: new Set(), ignored: new Set(), focus: new Set(),
    nextBatchSize: 15, dueCount: 0, stars: new Map(), foundations: new Set<string>(), conversationCards: new Map(),
    dueConversations: 0, now: 0,
  } as unknown as Progress
}

it('recommends the pharmacy unit last, after the other travel units, without gating it', () => {
  const done = new Set<string>()
  expect(recommend(lessons, done)?.id).toBe('greetings')
  // Finishing the pharmacy unit first completes nothing earlier.
  done.add('pharmacy')
  expect(recommend(lessons, done)?.id).toBe('greetings')
  for (const l of foundations) done.add(l.id)
  done.add('meal').add('taxi').add('hotel')
  expect(recommend(lessons, done)).toBeUndefined()
  done.delete('pharmacy')
  expect(recommend(lessons, done)?.id).toBe('pharmacy')
  expect(lessons.map(l => l.id).slice(5)).toEqual(['meal', 'taxi', 'hotel', 'pharmacy'])
  const home = renderToStaticMarkup(createElement(Home, {
    progress: { ...fresh(), foundations: done }, phrasesLearned: 0, openLesson() {}, onReview() {}, onLearn() {}, onFocus() {}, onConversations() {},
  }))
  expect(home).toContain('Start Here · Ask for help at a pharmacy')
})

it('reuses the Start Here help, repeat and thanks by the same ids, so reuse adds no new card', () => {
  const taught = new Map(foundations.flatMap(termsOf).map(t => [t.hangul, t.id]))
  for (const id of ['help-me-please', 'once-more', 'slowly-please', 'excuse-me-attention']) {
    expect([...taught.values()]).toContain(id)
    expect(termsOf(pharmacy).map(t => t.id)).toContain(id)
  }
  expect(expressionsOf(counter)).toEqual(expect.arrayContaining(['help-me-please', 'once-more', 'slowly-please', 'thank-you']))
  // No Korean line in the unit or its Conversation duplicates a foundation line under another id.
  for (const id of offered) {
    const e = expressionById.get(id)!
    if (taught.has(e.hangul)) expect(taught.get(e.hangul), e.hangul).toBe(id)
  }
  for (const t of termsOf(pharmacy)) expect(expressionById.get(t.id), t.id).toBe(t)
  expect(new Set(termsOf(pharmacy).map(t => t.id)).size).toBe(termsOf(pharmacy).length)
})

it('passes the unit by catching "since when?" and saying the symptom, offering only sayable Korean', () => {
  expect(canCheck(pharmacy, new Set())).toBe(true)
  let step: Step = 'listen'
  for (const pick of ['played', 'headache', 'since-when-heard', 'spoken', 'since-when-heard', 'headache']) {
    step = advance(pharmacy, step, pick)
  }
  expect(step).toBe('passed')
  expect(choices(pharmacy, 'meaning', new Set()).map(o => o.label)).toContain('Since when have you been unwell?')
  const korean = choices(pharmacy, 'korean', new Set())
  expect(korean).toHaveLength(4)
  expect(korean.map(o => o.id)).toContain('headache')
  expect(korean.some(o => o.term?.heard)).toBe(false)
})

it('ships normal and slow Clips in both Voices for every unit, Conversation, distractor and Repair line', () => {
  const ids = new Set([...offered, 'pardon', 'slowly-please', 'speak-english'])
  for (const id of ids) for (const path of clipPaths(id)) expect(readFileSync('public/' + path).length, path).toBeGreaterThan(1000)
})

it('asks for help, says the headache, asks the pharmacist to repeat or catches "since when?" and thanks them', () => {
  expect(validateConversation(counter, expressionById)).toEqual([])
  const script = (random: number) => walkIntended(counter, () => random).map(id => {
    const t = counter.turns[id]
    return t.kind === 'reply' ? t.accepted[0].expressionId : t.kind === 'catch' ? t.answer : t.kind === 'line' ? t.expressionId : id
  })
  const start = ['welcome-heard', 'help-me-please', 'problem-heard', 'headache', 'since-when-heard']
  const end = ['since-when-heard', 'Since when you’ve been unwell', 'since-yesterday', 'certainly-heard', 'thank-you']
  expect(script(0)).toEqual([...start, ...end.slice(1)])
  expect(script(0.99)).toEqual([...start, 'once-more', ...end])
  const count = (random: number) => walkIntended(counter, () => random).filter(id => counter.turns[id].kind === 'reply').length
  expect([count(0), count(0.99)]).toEqual([4, 5])
  // A vague 아파요 is accepted in Free play, and the pharmacist asks where.
  expect(checkReply(reply('symptom'), 'it-hurts')).toEqual({ correct: true, next: 'where-hurts' })
  // Every staff turn is a Heard Expression, and the learner never says one.
  const lines = Object.values(counter.turns).flatMap(t => t.kind === 'line' || t.kind === 'catch' ? [t.expressionId] : [])
  expect(new Set(lines)).toEqual(new Set(staff))
  for (const id of staff) expect(expressionById.get(id)?.heard, id).toBe(true)
})

it('accepts only the intent in Guided play, approved alternatives in Free play, and never a Heard line', () => {
  expect(checkReply(forMode(reply('ask'), 'guided'), 'excuse-me-attention')).toMatchObject({ correct: false, expected: 'help-me-please' })
  expect(checkReply(forMode(reply('ask'), 'free'), 'excuse-me-attention').correct).toBe(true)
  expect(checkReply(forMode(reply('symptom'), 'guided'), 'it-hurts').correct).toBe(false)
  expect(checkReply(forMode(reply('repeat'), 'guided'), 'slowly-please').correct).toBe(false)
  expect(checkReply(forMode(reply('repeat'), 'free'), 'slowly-please').correct).toBe(true)
  expect(checkReply(forMode(reply('since'), 'free'), 'yesterday').correct).toBe(true)
  // The wrong symptom, a second vague 아파요, the wrong day and "I'm fine" for a request are always wrong.
  expect(checkReply(forMode(reply('symptom'), 'free'), 'stomach-ache').correct).toBe(false)
  expect(checkReply(forMode(reply('head'), 'free'), 'it-hurts').correct).toBe(false)
  expect(checkReply(forMode(reply('since'), 'free'), 'tomorrow').correct).toBe(false)
  expect(checkReply(forMode(reply('repeat'), 'free'), 'its-okay').correct).toBe(false)
  expect(checkReply(forMode(reply('thanks'), 'free'), 'sorry').correct).toBe(false)
  for (const [id, turn] of replies) {
    const approved = new Set([...turn.accepted.map(a => a.expressionId), ...(turn.distractors ?? [])])
    for (const mode of ['guided', 'free'] as const) {
      for (const seed of [0.1, 0.5, 0.9]) {
        const r = forMode(turn, mode)
        const options = replyOptions(r, counter.topic, [], new Set(), () => seed, 4, mode)
        expect(new Set(options).size, id).toBe(4)
        expect(options.every(o => approved.has(o) && !expressionById.get(o)!.heard), id).toBe(true)
        expect(options.filter(o => checkReply(r, o).correct), id).toHaveLength(mode === 'guided' || turn.accepted.length === 1 ? 1 : 2)
      }
    }
  }
})

it('plays with nothing learned and leaves Expression schedules alone; only Guided runs schedule the Conversation', () => {
  expect(canPlay(counter, new Set(), new Set())).toBe(true)
  expect(scheduleAfterRun(undefined, counter.id, { mode: 'free', missed: 0, textShown: false }, 0)).toBeUndefined()
  expect(scheduleAfterRun(undefined, counter.id, { mode: 'guided', missed: 0, textShown: false }, 0)?.conversationId).toBe(counter.id)
  const page = (openId: string | null) => renderToStaticMarkup(createElement(ConversationsPage, {
    progress: fresh(), openId, onOpen() {}, onPlay() {}, onPrepare() {}, onClose() {},
  }))
  const list = page(null)
  expect(list.indexOf('Check in at a hotel')).toBeLessThan(list.indexOf('Ask for help at a pharmacy'))
  expect(list.indexOf('Ask for help at a pharmacy')).toBeLessThan(list.indexOf('More conversations'))
  expect(list).toMatch(/Ask for help at a pharmacy.*?Ready/)
  // The original script, with its allergy and dosage lines, is withheld: not listed, and its id opens nothing.
  expect(list).not.toContain('>Pharmacy<')
  expect(page('pharmacy')).toBe(list)
  for (const id of held) expect(list, id).not.toContain(expressionById.get(id)!.hangul)
  const open = page(counter.id)
  for (const label of ['Play with hints', 'Play without hints', 'Watch']) expect(open).toContain('>' + label + '<')
  expect(open).not.toContain('Prepare')
  expect(open).not.toContain('disabled')
})

it('opens the unit with its Conversation and listen-only pharmacist lines', () => {
  const html = renderToStaticMarkup(createElement(Foundations, { lesson: pharmacy, completed: new Set<string>(), open() {}, close() {}, practise() {} }))
  expect(html).toContain('Practise the conversation')
  expect(html).toContain('Ask for help · from Say these first')
  expect(html).toContain('they are not medical advice')
  for (const id of ['pharmacy-where', 'help-me-please', 'headache', 'since-yesterday', 'once-more', 'stomach-ache']) {
    expect(html).toContain(`Show ${expressionById.get(id)!.english} full screen`)
  }
  for (const id of staff) {
    expect(html).toContain(expressionById.get(id)!.hangul)
    expect(html).not.toContain(`Show ${expressionById.get(id)!.english} full screen`)
  }
  expect(html).toContain('If you don’t catch it')
  expect(html).not.toContain('Add the address')
})

it('finds the pharmacy phrases with zero lessons done and shows them with both speeds', () => {
  const ids = (q: string) => phraseIds(findPhrases(q))
  // Basics first (Get unstuck), then the Pharmacy and help situation.
  expect(ids('pharmacy')).toEqual(['help-me-please', 'pharmacy-where', 'headache', 'stomach-ache', 'fever', 'it-hurts'])
  for (const [q, id] of [
    ['pharmacy', 'pharmacy-where'], ['chemist', 'pharmacy-where'], ['drugstore', 'pharmacy-where'], ['약국', 'pharmacy-where'],
    ['yak kkuk', 'pharmacy-where'], ['help me', 'help-me-please'], ['symptom', 'headache'], ['headache', 'headache'],
    ['tummy', 'stomach-ache'], ['temperature', 'fever'], ['pain', 'it-hurts'], ['repeat', 'once-more'], ['say again', 'once-more'],
    ['slowly', 'slowly-please'],
  ]) expect(ids(q), q).toContain(id)
  // The new pharmacy and symptom searches surface no allergy, emergency or medicine line.
  for (const q of ['pharmacy', 'symptom', 'chemist', 'drugstore', 'pain', 'repeat']) {
    for (const id of ids(q)) expect(held.has(id), `${q}: ${id}`).toBe(false)
  }
  for (const id of Object.keys(aliases)) expect(expressionById.get(id)?.heard, id).toBeUndefined()
  for (const id of ['pharmacy-where', 'help-me-please', 'headache', 'once-more']) {
    const card = renderToStaticMarkup(createElement(ShowCard, { expression: expressionById.get(id)!, onClose() {} }))
    expect(card, id).toContain(expressionById.get(id)!.hangul)
    expect(card, id).toContain('aria-label="Play slowly"')
    expect(card, id).not.toContain('Add the address')
  }
})

it('publishes no allergy, emergency, medicine or dosage line on a new surface without a recorded native approval', () => {
  // Nobody has reviewed this Korean, so nothing is approved.
  expect(nativeApprovals).toEqual([])
  for (const id of held) {
    expect(expressionById.has(id), id).toBe(true)
    expect(isApproved(id), id).toBe(false)
  }
  expect(unapprovedSafetyUses(lessons)).toEqual([])
  for (const id of offered) expect(held.has(id), id).toBe(false)
  expect(prose).not.toMatch(/allerg|dos(e|age)|tablet|\bmg\b|times a day|after meals|ambulance|emergency|11[29]|prescri|medicine|drug/i)
  // The gate is live: a lesson that offered a held line, or a new script using one, would fail it.
  const allergyCard = { ...pharmacy, examples: [...pharmacy.examples, { label: 'x', term: expressionById.get('allergy')! }] }
  expect(unapprovedSafetyUses([allergyCard])).toEqual(['lesson pharmacy: allergy'])
  // Only the original pharmacy script uses held lines. It stays in the source, unchanged, but is withheld as a whole.
  expect([...withheldConversations]).toEqual(['pharmacy'])
  expect(publicConversations.some(c => c.id === 'pharmacy')).toBe(false)
  expect(publicEssentials.map(c => c.id)).toContain(counter.id)
  const original = allConversations.find(c => c.id === 'pharmacy')!
  expect(expressionsOf(original)).toEqual(expect.arrayContaining(['allergy-heard', 'peanut-allergy', 'dosage-heard']))
  // A listed script that used a held line would be withheld with it, so the gate cannot be bypassed by listing.
  expect(essentials.every(c => !withheldConversations.has(c.id))).toBe(true)
})
