import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { essentials } from '../../catalog/conversations.ts'
import { clipPaths } from '../../scripts/foundation-review.ts'
import { expressionById } from '../catalog/index.ts'
import { learnCatalog } from '../catalog/inventory.ts'
import { findPhrases, phraseIds } from '../catalog/search.ts'
import {
  canPlay, checkReply, expressionsOf, forMode, replyOptions, scheduleAfterRun, validateConversation, walkIntended,
  type Turn,
} from '../domain/conversation.ts'
import type { Progress } from '../progress/useProgress.ts'
import { ConversationsPage } from '../screens/Conversations.tsx'
import { Home } from '../screens/Home.tsx'
import { train as preview } from '../train/content.ts'
import { advance, canCheck, choices, recommend, type Step } from './checks.ts'
import { course } from './course.ts'
import { Foundations, lessons } from './Foundations.tsx'
import { units } from './units.ts'

// Ticket 10 blocker: the accepted private-preview Train slice (Ticket 02), ported into the app as the third travel unit
// and its Essentials Conversation `ko-train-exit`.

const unit = units.find(u => u.id === 'train')!
const station = essentials.find(c => c.id === unit.conversation)!
const foundations = course(drafts)
const termsOf = (l: typeof unit) => [...l.examples.map(e => e.term), ...l.groups.flatMap(g => g.items)]
type Reply = Extract<Turn, { kind: 'reply' }>
const replies = Object.entries(station.turns).filter((e): e is [string, Reply] => e[1].kind === 'reply')
const reply = (id: string) => station.turns[id] as Reply

function fresh(): Progress {
  return {
    practiceCatalog: learnCatalog, introduced: new Set(), learned: new Set(), ignored: new Set(), focus: new Set(),
    nextBatchSize: 15, dueCount: 0, stars: new Map(), foundations: new Set<string>(), conversationCards: new Map(),
    dueConversations: 0, now: 0,
  } as unknown as Progress
}

it('ports the accepted preview train exchange Turn for Turn, under a new stable Essentials identity', () => {
  expect(station.id).toBe('ko-train-exit')
  expect(station.id).not.toBe(preview.id)
  expect(station.essentials).toBe(true)
  expect(station.start).toBe(preview.start)
  expect(station.turns).toEqual(preview.turns)
  expect(validateConversation(station, expressionById)).toEqual([])
})

it('recommends the train unit after the meal and shop units, without gating it or completing anything earlier', () => {
  const done = new Set<string>(['train'])
  expect(recommend(lessons, done)?.id).toBe('greetings')
  for (const l of foundations) done.add(l.id)
  done.delete('train')
  done.add('meal').add('shop')
  expect(recommend(lessons, done)?.id).toBe('train')
  const ids = lessons.map(l => l.id)
  expect(ids.indexOf('train')).toBe(ids.indexOf('shop') + 1)
  expect(ids.indexOf('train')).toBeLessThan(ids.indexOf('taxi'))
  const home = renderToStaticMarkup(createElement(Home, {
    progress: { ...fresh(), foundations: done }, phrasesLearned: 0, openLesson() {}, onReview() {}, onLearn() {}, onFocus() {}, onConversations() {},
  }))
  expect(home).toContain('Start Here · Find the right train or exit')
})

it('reuses the Start Here attention, thanks and repair by the same ids, and uses only existing lines', () => {
  const taught = new Map(foundations.flatMap(termsOf).map(t => [t.hangul, t.id]))
  for (const id of ['excuse-me-attention', 'thank-you', 'once-more', 'slowly-please']) expect([...taught.values()]).toContain(id)
  for (const id of ['excuse-me-attention', 'thank-you']) expect(termsOf(unit).map(t => t.id)).toContain(id)
  for (const id of [...termsOf(unit).map(t => t.id), ...expressionsOf(station)]) {
    const e = expressionById.get(id)!
    expect(e, id).toBeDefined()
    if (taught.has(e.hangul)) expect(taught.get(e.hangul), e.hangul).toBe(id)
  }
  expect(new Set(termsOf(unit).map(t => t.id)).size).toBe(termsOf(unit).length)
  expect(unit.examples.filter(e => e.label.includes('· new')).map(e => e.term.id)).toEqual(['station-where', 'which-line', 'which-exit'])
  // The numbered exit Line from the original subway script stays outside the approved cut.
  expect(expressionsOf(station)).not.toContain('exit-six-heard')
})

it('passes the unit by catching the directions and asking for the station, offering only sayable Korean', () => {
  expect(canCheck(unit, new Set())).toBe(true)
  let step: Step = 'listen'
  for (const pick of ['played', 'station-where', 'go-straight-right-heard', 'spoken', 'go-straight-right-heard', 'station-where']) {
    step = advance(unit, step, pick)
  }
  expect(step).toBe('passed')
  expect(choices(unit, 'meaning', new Set()).map(o => o.label)).toContain('Go straight, then turn right at the intersection.')
  const korean = choices(unit, 'korean', new Set())
  expect(korean).toHaveLength(4)
  expect(korean.map(o => o.id)).toContain('station-where')
  expect(korean.some(o => o.term?.heard)).toBe(false)
})

it('ships normal and slow Clips in both Voices for every unit, Conversation, distractor and Repair line', () => {
  const ids = new Set([...termsOf(unit).map(t => t.id), ...expressionsOf(station), 'pardon', 'slowly-please', 'speak-english',
    ...replies.flatMap(([, t]) => t.distractors ?? [])])
  for (const id of ids) for (const path of clipPaths(id)) expect(readFileSync('public/' + path).length, path).toBeGreaterThan(1000)
})

it('asks for the station, catches the directions and thanks them; the inside-the-station questions are always wrong', () => {
  const script = walkIntended(station).map(id => {
    const t = station.turns[id]
    return t.kind === 'reply' ? t.accepted[0].expressionId : t.kind === 'catch' ? t.answer : t.kind === 'line' ? t.expressionId : id
  })
  expect(script).toEqual(['station-where', 'go-straight-right-heard', 'Straight, then right at the intersection', 'thank-you'])
  for (const mode of ['guided', 'free'] as const) {
    for (const wrong of ['which-exit', 'which-line', 'where-transfer']) expect(checkReply(forMode(reply('ask'), mode), wrong).correct).toBe(false)
    // A Repair phrase asks for the directions again; it doesn't thank anyone.
    expect(checkReply(forMode(reply('thanks'), mode), 'pardon').correct).toBe(false)
  }
  for (const [id, turn] of replies) {
    const approved = new Set([...turn.accepted.map(a => a.expressionId), ...(turn.distractors ?? [])])
    for (const mode of ['guided', 'free'] as const) {
      for (const seed of [0.1, 0.5, 0.9]) {
        const r = forMode(turn, mode)
        const options = replyOptions(r, station.topic, [], new Set(), () => seed, 4, mode)
        expect(new Set(options).size, id).toBe(4)
        expect(options.every(o => approved.has(o) && !expressionById.get(o)!.heard), id).toBe(true)
        expect(options.filter(o => checkReply(r, o).correct), id).toHaveLength(1)
      }
    }
  }
})

it('plays with nothing learned, is listed and opens directly; only Guided runs schedule the Conversation', () => {
  expect(canPlay(station, new Set(), new Set())).toBe(true)
  expect(scheduleAfterRun(undefined, station.id, { mode: 'free', missed: 0, textShown: false }, 0)).toBeUndefined()
  expect(scheduleAfterRun(undefined, station.id, { mode: 'guided', missed: 0, textShown: false }, 0)?.conversationId).toBe(station.id)
  const page = (openId: string | null) => renderToStaticMarkup(createElement(ConversationsPage, {
    progress: fresh(), openId, onOpen() {}, onPlay() {}, onPrepare() {}, onClose() {},
  }))
  const list = page(null)
  expect(list.indexOf('Buy and pay at a shop')).toBeLessThan(list.indexOf('Find the right train or exit'))
  expect(list.indexOf('Find the right train or exit')).toBeLessThan(list.indexOf('Take a taxi'))
  expect(list).toMatch(/Find the right train or exit.*?Ready/)
  // The original subway and asking-the-way scripts are not listed.
  for (const title of ['Finding your way in the subway', 'Asking the way']) expect(list).not.toContain(title)
  const open = page(station.id)
  for (const label of ['Play with hints', 'Play without hints', 'Watch']) expect(open).toContain('>' + label + '<')
  expect(open).not.toContain('Prepare')
  expect(open).not.toContain('disabled')
})

it('opens the unit with its Conversation and listen-only directions', () => {
  const html = renderToStaticMarkup(createElement(Foundations, { lesson: unit, completed: new Set<string>(), open() {}, close() {}, practise() {} }))
  expect(html).toContain('Practise the conversation')
  expect(html).toContain('Get their attention · from Say these first')
  expect(html).toContain('Show Where is the subway station? full screen')
  expect(html).toContain(expressionById.get('go-straight-right-heard')!.hangul)
  expect(html).not.toContain(`Show ${expressionById.get('go-straight-right-heard')!.english} full screen`)
  expect(html).toContain('Inside the station')
})

it('finds the station, line and exit phrases with zero lessons done', () => {
  const ids = (q: string) => phraseIds(findPhrases(q))
  expect(ids('station')).toContain('station-where')
  expect(ids('exit')).toEqual(expect.arrayContaining(['which-exit', 'exit']))
  expect(ids('line')).toContain('which-line')
  expect(ids('change trains')).toContain('where-transfer')
  expect(ids('지하철역')).toContain('station-where')
  expect(findPhrases('intersection').heard.map(e => e.id)).toContain('go-straight-right-heard')
})
