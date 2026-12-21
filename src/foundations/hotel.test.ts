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

const hotel = units.find(u => u.id === 'hotel')!
const desk = essentials.find(c => c.id === hotel.conversation)!
const foundations = course(drafts)
const termsOf = (l: typeof hotel) => [...l.examples.map(e => e.term), ...l.groups.flatMap(g => g.items)]
type Reply = Extract<Turn, { kind: 'reply' }>
const replies = Object.entries(desk.turns).filter((e): e is [string, Reply] => e[1].kind === 'reply')
const reply = (id: string) => desk.turns[id] as Reply
const staff = ['hello-formal-heard', 'reservation-heard', 'passport-heard', 'room-heard', 'checkin-from-three-heard',
  'luggage-tag-heard', 'checkout-heard']

function fresh(): Progress {
  return {
    practiceCatalog: catalog, introduced: new Set(), learned: new Set(), ignored: new Set(), focus: new Set(),
    nextBatchSize: 15, dueCount: 0, stars: new Map(), foundations: new Set<string>(), conversationCards: new Map(),
    dueConversations: 0, now: 0,
  } as unknown as Progress
}

it('recommends the hotel unit after the foundations and the meal, shop, train and taxi units, without gating it', () => {
  const done = new Set<string>()
  expect(recommend(lessons, done)?.id).toBe('greetings')
  // Finishing the hotel unit first completes nothing earlier.
  done.add('hotel')
  expect(recommend(lessons, done)?.id).toBe('greetings')
  for (const l of foundations) done.add(l.id)
  expect(recommend(lessons, done)?.id).toBe('meal')
  done.add('meal').add('shop').add('train').add('taxi')
  done.delete('hotel')
  expect(recommend(lessons, done)?.id).toBe('hotel')
  expect(lessons.map(l => l.id).slice(5, 10)).toEqual(['meal', 'shop', 'train', 'taxi', 'hotel'])
  const home = renderToStaticMarkup(createElement(Home, {
    progress: { ...fresh(), foundations: done }, phrasesLearned: 0, openLesson() {}, onReview() {}, onLearn() {}, onFocus() {}, onConversations() {},
  }))
  expect(home).toContain('Start Here · Check in at a hotel')
})

it('reuses the Start Here greeting, thanks, repair and numbers by the same ids, so reuse adds no new card', () => {
  const taught = new Map(foundations.flatMap(termsOf).map(t => [t.hangul, t.id]))
  for (const id of ['hello', 'thank-you', 'once-more', 'slowly-please', 'sino-7', 'three-oclock']) {
    expect([...taught.values()]).toContain(id)
    expect(termsOf(hotel).map(t => t.id)).toContain(id)
  }
  // No Korean line in the unit or its Conversation duplicates a foundation line under another id. The one homograph:
  // 네 is "yes" here and four before a counter in Numbers, two different Expressions.
  const homographs = new Map([['yes', 'counter-four']])
  for (const id of [...termsOf(hotel).map(t => t.id), ...expressionsOf(desk)]) {
    const e = expressionById.get(id)!
    if (taught.has(e.hangul)) expect(taught.get(e.hangul), e.hangul).toBe(homographs.get(id) ?? id)
  }
  expect(expressionById.get('counter-four')!.english).not.toBe(expressionById.get('yes')!.english)
  expect(expressionsOf(desk)).toEqual(expect.arrayContaining(['hello', 'thank-you']))
  // Every unit and Conversation line is an existing Catalog Expression.
  for (const t of termsOf(hotel)) expect(expressionById.get(t.id), t.id).toBe(t)
  expect(new Set(termsOf(hotel).map(t => t.id)).size).toBe(termsOf(hotel).length)
})

it('passes the unit by catching the room and saying the reservation, offering only sayable Korean', () => {
  expect(canCheck(hotel, new Set())).toBe(true)
  let step: Step = 'listen'
  for (const pick of ['played', 'have-reservation', 'room-heard', 'spoken', 'room-heard', 'have-reservation']) {
    step = advance(hotel, step, pick)
  }
  expect(step).toBe('passed')
  expect(choices(hotel, 'meaning', new Set()).map(o => o.label)).toContain('Your room is 703, on the 7th floor.')
  const korean = choices(hotel, 'korean', new Set())
  expect(korean).toHaveLength(4)
  expect(korean.map(o => o.id)).toContain('have-reservation')
  expect(korean.some(o => o.term?.heard)).toBe(false)
})

it('ships normal and slow Clips in both Voices for every unit, Conversation, distractor and Repair line', () => {
  const ids = new Set([...termsOf(hotel).map(t => t.id), ...expressionsOf(desk), 'pardon', 'slowly-please', 'speak-english',
    ...replies.flatMap(([, t]) => t.distractors ?? [])])
  for (const id of ids) for (const path of clipPaths(id)) expect(readFileSync('public/' + path).length, path).toBeGreaterThan(1000)
})

it('greets, checks in, shows the passport, catches the room or leaves the luggage, asks the check-out time and thanks', () => {
  expect(validateConversation(desk, expressionById)).toEqual([])
  const script = (random: number) => walkIntended(desk, () => random).map(id => {
    const t = desk.turns[id]
    return t.kind === 'reply' ? t.accepted[0].expressionId : t.kind === 'catch' ? t.answer : t.kind === 'line' ? t.expressionId : id
  })
  const start = ['hello-formal-heard', 'hello', 'check-in', 'reservation-heard', 'have-reservation', 'passport-heard',
    'Your passport', 'here-you-are']
  const end = ['checkout-time', 'checkout-heard', '11 o’clock', 'thank-you']
  expect(script(0)).toEqual([...start, 'room-heard', 'Room 703, 7th floor', ...end])
  expect(script(0.99)).toEqual([...start, 'checkin-from-three-heard', 'From 3 o’clock', 'keep-luggage', 'luggage-tag-heard', ...end])
  const count = (random: number) => walkIntended(desk, () => random).filter(id => desk.turns[id].kind === 'reply').length
  expect([count(0), count(0.99)]).toEqual([6, 7])
  // Leading with the booking skips the reservation question.
  expect(checkReply(reply('check-in'), 'have-reservation')).toEqual({ correct: true, next: 'passport' })
  // Every staff turn is a Heard Expression, and the learner never says one.
  const lines = Object.values(desk.turns).flatMap(t => t.kind === 'line' || t.kind === 'catch' ? [t.expressionId] : [])
  expect(new Set(lines)).toEqual(new Set(staff))
  for (const id of staff) expect(expressionById.get(id)?.heard, id).toBe(true)
})

it('accepts only the intent in Guided play, approved alternatives in Free play, and never a Heard line', () => {
  expect(checkReply(forMode(reply('check-in'), 'guided'), 'have-reservation')).toMatchObject({ correct: false, expected: 'check-in' })
  expect(checkReply(forMode(reply('check-in'), 'free'), 'have-reservation').correct).toBe(true)
  expect(checkReply(forMode(reply('booked'), 'guided'), 'yes').correct).toBe(false)
  expect(checkReply(forMode(reply('booked'), 'free'), 'yes').correct).toBe(true)
  expect(checkReply(forMode(reply('hand-over'), 'free'), 'yes').correct).toBe(true)
  // Checking out, saying no, asking instead of handing over and an apology for thanks are always wrong.
  expect(checkReply(forMode(reply('check-in'), 'free'), 'check-out').correct).toBe(false)
  expect(checkReply(forMode(reply('booked'), 'free'), 'no').correct).toBe(false)
  expect(checkReply(forMode(reply('hand-over'), 'free'), 'give-me-please').correct).toBe(false)
  expect(checkReply(forMode(reply('checkout'), 'free'), 'check-out').correct).toBe(false)
  expect(checkReply(forMode(reply('thanks'), 'free'), 'sorry').correct).toBe(false)
  for (const [id, turn] of replies) {
    const approved = new Set([...turn.accepted.map(a => a.expressionId), ...(turn.distractors ?? [])])
    for (const mode of ['guided', 'free'] as const) {
      for (const seed of [0.1, 0.5, 0.9]) {
        const r = forMode(turn, mode)
        const options = replyOptions(r, desk.topic, [], new Set(), () => seed, 4, mode)
        expect(new Set(options).size, id).toBe(4)
        expect(options.every(o => approved.has(o) && !expressionById.get(o)!.heard), id).toBe(true)
        expect(options.filter(o => checkReply(r, o).correct), id).toHaveLength(mode === 'guided' || turn.accepted.length === 1 ? 1 : 2)
      }
    }
  }
})

it('plays with nothing learned and leaves Expression schedules alone; only Guided runs schedule the Conversation', () => {
  expect(canPlay(desk, new Set(), new Set())).toBe(true)
  expect(scheduleAfterRun(undefined, desk.id, { mode: 'free', missed: 0, textShown: false }, 0)).toBeUndefined()
  expect(scheduleAfterRun(undefined, desk.id, { mode: 'guided', missed: 0, textShown: false }, 0)?.conversationId).toBe(desk.id)
  const page = (openId: string | null) => renderToStaticMarkup(createElement(ConversationsPage, {
    progress: fresh(), openId, onOpen() {}, onPlay() {}, onPrepare() {}, onClose() {},
  }))
  const list = page(null)
  expect(list.indexOf('Take a taxi')).toBeLessThan(list.indexOf('Check in at a hotel'))
  expect(list).toMatch(/Check in at a hotel.*?Ready/)
  // The original script is retired: kept in the source under its own identity, never listed or opened.
  expect(list).not.toContain('More conversations')
  expect(list).not.toContain('Hotel check-in')
  expect(page('hotel-check-in')).toBe(list)
  const open = page(desk.id)
  for (const label of ['Play with hints', 'Play without hints', 'Watch']) expect(open).toContain('>' + label + '<')
  expect(open).not.toContain('Prepare')
  expect(open).not.toContain('disabled')
})

it('opens the unit with its Conversation and listen-only receptionist lines', () => {
  const html = renderToStaticMarkup(createElement(Foundations, { lesson: hotel, completed: new Set<string>(), open() {}, close() {}, practise() {} }))
  expect(html).toContain('Practise the conversation')
  expect(html).toContain('Greet the receptionist · from Say these first')
  expect(html).toContain('Show I have a reservation full screen')
  expect(html).toContain('Show Could you keep my luggage? full screen')
  for (const id of staff) {
    expect(html).toContain(expressionById.get(id)!.hangul)
    expect(html).not.toContain(`Show ${expressionById.get(id)!.english} full screen`)
  }
  expect(html).toContain('If you don’t catch it')
  // A hotel card is an ordinary show card: no address field.
  expect(html).not.toContain('Add the address')
})

it('finds the hotel phrases with zero lessons done and shows them with both speeds', () => {
  const ids = (q: string) => phraseIds(findPhrases(q))
  expect(ids('hotel')).toEqual(['have-reservation', 'check-in', 'check-out', 'checkout-time', 'keep-luggage'])
  for (const [q, id] of [
    ['reservation', 'have-reservation'], ['booking', 'have-reservation'], ['예약', 'have-reservation'], ['yeyak', 'have-reservation'],
    ['check in', 'check-in'], ['check out', 'checkout-time'], ['checkout', 'checkout-time'], ['check out', 'check-out'],
    ['luggage', 'keep-luggage'], ['bags', 'keep-luggage'], ['luggage storage', 'keep-luggage'],
  ]) expect(ids(q), q).toContain(id)
  // Aliases only name existing say Expressions and never pull in a Heard one.
  for (const id of Object.keys(aliases)) expect(expressionById.get(id)?.heard, id).toBeUndefined()
  expect(ids('store')).not.toContain('keep-luggage')
  for (const id of ['have-reservation', 'checkout-time', 'keep-luggage']) {
    const card = renderToStaticMarkup(createElement(ShowCard, { expression: expressionById.get(id)!, onClose() {} }))
    expect(card, id).toContain(expressionById.get(id)!.hangul)
    expect(card, id).toContain('aria-label="Play slowly"')
    expect(card, id).not.toContain('Add the address')
  }
})
