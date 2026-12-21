import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { essentials } from '../../catalog/conversations.ts'
import { clipPaths } from '../../scripts/foundation-review.ts'
import { catalog, expressionById } from '../catalog/index.ts'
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
import { course } from './course.ts'
import { Foundations, lessons } from './Foundations.tsx'
import { units } from './units.ts'

const taxi = units.find(u => u.id === 'taxi')!
const ride = essentials.find(c => c.id === taxi.conversation)!
const foundations = course(drafts)
const termsOf = (l: typeof taxi) => [...l.examples.map(e => e.term), ...l.groups.flatMap(g => g.items)]
type Reply = Extract<Turn, { kind: 'reply' }>
const replies = Object.entries(ride.turns).filter((e): e is [string, Reply] => e[1].kind === 'reply')
const reply = (id: string) => ride.turns[id] as Reply

function fresh(): Progress {
  return {
    practiceCatalog: catalog, introduced: new Set(), learned: new Set(), ignored: new Set(), focus: new Set(),
    nextBatchSize: 15, dueCount: 0, stars: new Map(), foundations: new Set<string>(), conversationCards: new Map(),
    dueConversations: 0, now: 0,
  } as unknown as Progress
}

it('recommends greetings first and the taxi unit only after the foundations and the meal, shop and train units, without gating it', () => {
  const done = new Set<string>()
  expect(recommend(lessons, done)?.id).toBe('greetings')
  // Finishing the taxi unit first completes nothing earlier.
  done.add('taxi')
  expect(recommend(lessons, done)?.id).toBe('greetings')
  for (const l of foundations) done.add(l.id)
  expect(recommend(lessons, done)?.id).toBe('meal')
  done.add('meal').add('shop').add('train')
  done.delete('taxi')
  expect(recommend(lessons, done)?.id).toBe('taxi')
  expect(lessons.map(l => l.id).slice(5, 9)).toEqual(['meal', 'shop', 'train', 'taxi'])
  const home = renderToStaticMarkup(createElement(Home, {
    progress: { ...fresh(), foundations: done }, phrasesLearned: 0, openLesson() {}, onReview() {}, onLearn() {}, onFocus() {}, onConversations() {},
  }))
  expect(home).toContain('Start Here · Take a taxi')
})

it('reuses the Start Here greeting, thanks and repair by the same ids, so reuse adds no new card', () => {
  const taught = new Map(foundations.flatMap(termsOf).map(t => [t.hangul, t.id]))
  for (const id of ['hello', 'thank-you', 'once-more', 'slowly-please']) expect([...taught.values()]).toContain(id)
  for (const id of ['hello', 'thank-you']) expect(termsOf(taxi).map(t => t.id)).toContain(id)
  // No Korean line in the unit or its Conversation duplicates a foundation line under another id.
  for (const id of [...termsOf(taxi).map(t => t.id), ...expressionsOf(ride)]) {
    const e = expressionById.get(id)!
    if (taught.has(e.hangul)) expect(taught.get(e.hangul), e.hangul).toBe(id)
  }
  expect(expressionsOf(ride)).toEqual(expect.arrayContaining(['hello', 'thank-you']))
  // Every unit and Conversation line is an existing Catalog Expression.
  for (const t of termsOf(taxi)) expect(expressionById.get(t.id), t.id).toBe(t)
  expect(new Set(termsOf(taxi).map(t => t.id)).size).toBe(termsOf(taxi).length)
})

it('passes the unit by catching the ETA and saying the address request, offering only sayable Korean', () => {
  expect(canCheck(taxi, new Set())).toBe(true)
  let step: Step = 'listen'
  for (const pick of ['played', 'to-this-address', 'twenty-minutes-heard', 'spoken', 'twenty-minutes-heard', 'to-this-address']) {
    step = advance(taxi, step, pick)
  }
  expect(step).toBe('passed')
  expect(choices(taxi, 'meaning', new Set()).map(o => o.label)).toContain('It takes about twenty minutes.')
  const korean = choices(taxi, 'korean', new Set())
  expect(korean).toHaveLength(4)
  expect(korean.map(o => o.id)).toContain('to-this-address')
  expect(korean.some(o => o.term?.heard)).toBe(false)
})

it('ships normal and slow Clips in both Voices for every unit, Conversation, distractor and Repair line', () => {
  const ids = new Set([...termsOf(taxi).map(t => t.id), ...expressionsOf(ride), 'pardon', 'slowly-please', 'speak-english',
    ...replies.flatMap(([, t]) => t.distractors ?? []), 'taxi'])
  for (const id of ids) for (const path of clipPaths(id)) expect(readFileSync('public/' + path).length, path).toBeGreaterThan(1000)
})

it('greets, shows the address, confirms, hears the ETA or goes straight to the stop, and thanks', () => {
  expect(validateConversation(ride, expressionById)).toEqual([])
  const script = (random: number) => walkIntended(ride, () => random).map(id => {
    const t = ride.turns[id]
    return t.kind === 'reply' ? t.accepted[0].expressionId : t.kind === 'catch' ? t.answer : t.kind === 'line' ? t.expressionId : id
  })
  const start = ['hello', 'where-to-heard', 'to-this-address', 'certainly-heard', 'Certainly.']
  const end = ['drop-off-heard', 'stop-here', 'certainly-heard', 'thank-you']
  expect(script(0)).toEqual([...start, 'how-long', 'twenty-minutes-heard', 'About 20 minutes', ...end])
  expect(script(0.99)).toEqual([...start, ...end])
  const count = (random: number) => walkIntended(ride, () => random).filter(id => ride.turns[id].kind === 'reply').length
  expect([count(0), count(0.99)]).toEqual([5, 4])
  // Naming the place leads on like showing the address.
  expect(checkReply(reply('destination'), 'to-seoul-station')).toEqual({ correct: true, next: 'certainly' })
})

it('accepts only the intent in Guided play, approved alternatives in Free play, and never a Heard line', () => {
  expect(checkReply(forMode(reply('destination'), 'guided'), 'to-seoul-station')).toMatchObject({ correct: false, expected: 'to-this-address' })
  expect(checkReply(forMode(reply('destination'), 'free'), 'to-seoul-station').correct).toBe(true)
  expect(checkReply(forMode(reply('stop'), 'guided'), 'over-there').correct).toBe(false)
  expect(checkReply(forMode(reply('stop'), 'free'), 'over-there').correct).toBe(true)
  // The opposite of stopping, the price for the time, and an apology for thanks are always wrong.
  expect(checkReply(forMode(reply('stop'), 'free'), 'go-straight').correct).toBe(false)
  expect(checkReply(forMode(reply('ask-eta'), 'free'), 'how-much').correct).toBe(false)
  expect(checkReply(forMode(reply('thanks'), 'free'), 'sorry').correct).toBe(false)
  for (const [id, turn] of replies) {
    const approved = new Set([...turn.accepted.map(a => a.expressionId), ...(turn.distractors ?? [])])
    for (const mode of ['guided', 'free'] as const) {
      for (const seed of [0.1, 0.5, 0.9]) {
        const r = forMode(turn, mode)
        const options = replyOptions(r, ride.topic, [], new Set(), () => seed, 4, mode)
        expect(new Set(options).size, id).toBe(4)
        expect(options.every(o => approved.has(o) && !expressionById.get(o)!.heard), id).toBe(true)
        expect(options.filter(o => checkReply(r, o).correct), id).toHaveLength(mode === 'guided' || turn.accepted.length === 1 ? 1 : 2)
      }
    }
  }
})

it('plays with nothing learned and leaves Expression schedules alone; only Guided runs schedule the Conversation', () => {
  expect(canPlay(ride, new Set(), new Set())).toBe(true)
  expect(scheduleAfterRun(undefined, ride.id, { mode: 'free', missed: 0, textShown: false }, 0)).toBeUndefined()
  expect(scheduleAfterRun(undefined, ride.id, { mode: 'guided', missed: 0, textShown: false }, 0)?.conversationId).toBe(ride.id)
  const page = (openId: string | null) => renderToStaticMarkup(createElement(ConversationsPage, {
    progress: fresh(), openId, onOpen() {}, onPlay() {}, onPrepare() {}, onClose() {},
  }))
  const list = page(null)
  expect(list.indexOf('Order food or drinks')).toBeLessThan(list.indexOf('Take a taxi'))
  expect(list).not.toContain('More conversations')
  expect(list).toMatch(/Take a taxi.*?Ready/)
  const open = page(ride.id)
  for (const label of ['Play with hints', 'Play without hints', 'Watch']) expect(open).toContain('>' + label + '<')
  expect(open).not.toContain('Prepare')
  expect(open).not.toContain('disabled')
})

it('opens the unit with its Conversation, an address card and listen-only driver lines', () => {
  const html = renderToStaticMarkup(createElement(Foundations, { lesson: taxi, completed: new Set<string>(), open() {}, close() {}, practise() {} }))
  expect(html).toContain('Practise the conversation')
  expect(html).toContain('Greet the driver · from Say these first')
  expect(html).toContain('Show Please take me to this address full screen')
  for (const id of ['where-to-heard', 'drop-off-heard', 'twenty-minutes-heard']) {
    expect(html).toContain(expressionById.get(id)!.hangul)
    expect(html).not.toContain(`Show ${expressionById.get(id)!.english} full screen`)
  }
  expect(html).toContain('If you don’t catch it')
})

it('finds the taxi phrases with zero lessons done, and only the address card carries an address', () => {
  const ids = (q: string) => phraseIds(findPhrases(q))
  expect(ids('taxi')).toEqual(expect.arrayContaining(['to-this-address', 'stop-here', 'how-long', 'taxi']))
  expect(ids('taxi')[0]).toBe('to-this-address')
  for (const q of ['address', 'destination', 'take me to', 'drop me off', 'pull over', 'eta', '이 주소로', 'ju-so']) {
    expect(ids(q), q).toContain(q === 'drop me off' || q === 'pull over' ? 'stop-here' : q === 'eta' ? 'how-long' : 'to-this-address')
  }
  // Aliases only name existing say Expressions and never pull in a Heard one.
  for (const id of Object.keys(aliases)) expect(expressionById.get(id)?.heard, id).toBeUndefined()
  expect(ids('bill')).not.toContain('to-this-address')
  const card = (id: string) => renderToStaticMarkup(createElement(ShowCard, { expression: expressionById.get(id)!, onClose() {} }))
  expect(card('to-this-address')).toContain('>Add the address<')
  expect(card('to-this-address')).toContain('aria-label="Play slowly"')
  expect(card('stop-here')).not.toContain('Add the address')
})
