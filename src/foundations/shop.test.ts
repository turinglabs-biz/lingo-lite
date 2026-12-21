import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { essentials } from '../../catalog/conversations.ts'
import { clipPaths } from '../../scripts/foundation-review.ts'
import { expressionById } from '../catalog/index.ts'
import { learnable, learnCatalog } from '../catalog/inventory.ts'
import { findPhrases, phraseIds, clusterIds } from '../catalog/search.ts'
import {
  canPlay, checkReply, expressionsOf, forMode, replyOptions, scheduleAfterRun, validateConversation, walkIntended,
  type Turn,
} from '../domain/conversation.ts'
import type { Progress } from '../progress/useProgress.ts'
import { ConversationsPage } from '../screens/Conversations.tsx'
import { Home } from '../screens/Home.tsx'
import { checkout } from '../train/checkout.ts'
import { advance, canCheck, choices, recommend, type Step } from './checks.ts'
import { course } from './course.ts'
import { Foundations, lessons } from './Foundations.tsx'
import { units } from './units.ts'

// Ticket 10 blocker: the accepted private-preview Shop and pay slice (Ticket 03), ported into the app as the second
// travel unit and its Essentials Conversation `ko-shop-pay`.

const shop = units.find(u => u.id === 'shop')!
const pay = essentials.find(c => c.id === shop.conversation)!
const foundations = course(drafts)
const termsOf = (l: typeof shop) => [...l.examples.map(e => e.term), ...l.groups.flatMap(g => g.items)]
type Reply = Extract<Turn, { kind: 'reply' }>
const replies = Object.entries(pay.turns).filter((e): e is [string, Reply] => e[1].kind === 'reply')
const reply = (id: string) => pay.turns[id] as Reply

function fresh(): Progress {
  return {
    practiceCatalog: learnCatalog, introduced: new Set(), learned: new Set(), ignored: new Set(), focus: new Set(),
    nextBatchSize: 15, dueCount: 0, stars: new Map(), foundations: new Set<string>(), conversationCards: new Map(),
    dueConversations: 0, now: 0,
  } as unknown as Progress
}

it('ports the accepted preview checkout Turn for Turn, under a new stable Essentials identity', () => {
  expect(pay.id).toBe('ko-shop-pay')
  expect(pay.id).not.toBe(checkout.id)
  expect(pay.essentials).toBe(true)
  expect(pay.start).toBe(checkout.start)
  expect(pay.turns).toEqual(checkout.turns)
  expect(validateConversation(pay, expressionById)).toEqual([])
})

it('recommends the shop unit right after the meal unit, without gating it or completing anything earlier', () => {
  const done = new Set<string>(['shop'])
  expect(recommend(lessons, done)?.id).toBe('greetings')
  for (const l of foundations) done.add(l.id)
  done.delete('shop')
  done.add('meal')
  expect(recommend(lessons, done)?.id).toBe('shop')
  expect(lessons.map(l => l.id).indexOf('shop')).toBe(lessons.map(l => l.id).indexOf('meal') + 1)
  const home = renderToStaticMarkup(createElement(Home, {
    progress: { ...fresh(), foundations: done }, phrasesLearned: 0, openLesson() {}, onReview() {}, onLearn() {}, onFocus() {}, onConversations() {},
  }))
  expect(home).toContain('Start Here · Buy and pay at a shop')
})

it('recalls thanks and the polite request by the same ids, so reuse adds no new card, and uses only existing lines', () => {
  const taught = new Map(foundations.flatMap(termsOf).map(t => [t.hangul, t.id]))
  for (const id of ['thank-you', 'this-one-please']) {
    expect([...taught.values()]).toContain(id)
    expect(termsOf(shop).map(t => t.id)).toContain(id)
  }
  for (const id of [...termsOf(shop).map(t => t.id), ...expressionsOf(pay)]) {
    const e = expressionById.get(id)!
    expect(e, id).toBeDefined()
    if (taught.has(e.hangul)) expect(taught.get(e.hangul), e.hangul).toBe(id)
  }
  expect(new Set(termsOf(shop).map(t => t.id)).size).toBe(termsOf(shop).length)
  expect(shop.examples.filter(e => e.label.endsWith('· new')).map(e => e.term.id)).toEqual(['how-much', 'card-ok', 'pay-cash'])
})

it('passes the unit by catching “cash only” and asking about the card, offering only sayable Korean', () => {
  expect(canCheck(shop, new Set())).toBe(true)
  let step: Step = 'listen'
  for (const pick of ['played', 'card-ok', 'cash-only-heard', 'spoken', 'cash-only-heard', 'card-ok']) step = advance(shop, step, pick)
  expect(step).toBe('passed')
  expect(choices(shop, 'meaning', new Set()).map(o => o.label)).toContain('Sorry, cash only.')
  const korean = choices(shop, 'korean', new Set())
  expect(korean).toHaveLength(4)
  expect(korean.map(o => o.id)).toContain('card-ok')
  expect(korean.some(o => o.term?.heard)).toBe(false)
})

it('ships normal and slow Clips in both Voices for every unit, Conversation, distractor and Repair line', () => {
  const ids = new Set([...termsOf(shop).map(t => t.id), ...expressionsOf(pay), 'pardon', 'slowly-please', 'speak-english',
    ...replies.flatMap(([, t]) => t.distractors ?? [])])
  for (const id of ids) for (const path of clipPaths(id)) expect(readFileSync('public/' + path).length, path).toBeGreaterThan(1000)
})

it('hears the total, asks about the card, then either inserts it or pays cash, and thanks the clerk', () => {
  const script = (random: number) => walkIntended(pay, () => random).map(id => {
    const t = pay.turns[id]
    return t.kind === 'reply' ? t.accepted[0].expressionId : t.kind === 'catch' ? t.answer : t.kind === 'line' ? t.expressionId : id
  })
  const start = ['price-4500-heard', '4,500 won', 'card-ok']
  expect(script(0)).toEqual([...start, 'insert-card-heard', 'thank-you'])
  expect(script(0.99)).toEqual([...start, 'cash-only-heard', 'pay-cash', 'thank-you'])
  // Paying cash straight away skips the card question's answer.
  expect(checkReply(reply('pay'), 'pay-cash')).toEqual({ correct: true, next: 'thanks' })
})

it('accepts only the intent in Guided play, cash as the approved alternative in Free play, and never a Heard line', () => {
  expect(checkReply(forMode(reply('pay'), 'guided'), 'pay-cash')).toMatchObject({ correct: false, expected: 'card-ok' })
  expect(checkReply(forMode(reply('pay'), 'free'), 'pay-cash').correct).toBe(true)
  // Asking the price or for a receipt never pays; after "cash only" the card is wrong.
  for (const mode of ['guided', 'free'] as const) {
    expect(checkReply(forMode(reply('pay'), mode), 'how-much').correct).toBe(false)
    expect(checkReply(forMode(reply('cash'), mode), 'card-ok').correct).toBe(false)
  }
  for (const [id, turn] of replies) {
    const approved = new Set([...turn.accepted.map(a => a.expressionId), ...(turn.distractors ?? [])])
    for (const mode of ['guided', 'free'] as const) {
      for (const seed of [0.1, 0.5, 0.9]) {
        const r = forMode(turn, mode)
        const options = replyOptions(r, pay.topic, [], new Set(), () => seed, 4, mode)
        expect(new Set(options).size, id).toBe(4)
        expect(options.every(o => approved.has(o) && !expressionById.get(o)!.heard), id).toBe(true)
        expect(options.filter(o => checkReply(r, o).correct), id).toHaveLength(mode === 'guided' || turn.accepted.length === 1 ? 1 : 2)
      }
    }
  }
  for (const t of Object.values(pay.turns)) if (t.kind === 'line' || t.kind === 'catch') expect(expressionById.get(t.expressionId)!.heard).toBe(true)
})

it('plays with nothing learned, is listed and opens directly; only Guided runs schedule the Conversation', () => {
  expect(canPlay(pay, new Set(), new Set())).toBe(true)
  expect(scheduleAfterRun(undefined, pay.id, { mode: 'free', missed: 0, textShown: false }, 0)).toBeUndefined()
  expect(scheduleAfterRun(undefined, pay.id, { mode: 'guided', missed: 0, textShown: false }, 0)?.conversationId).toBe(pay.id)
  const page = (openId: string | null) => renderToStaticMarkup(createElement(ConversationsPage, {
    progress: fresh(), openId, onOpen() {}, onPlay() {}, onPrepare() {}, onClose() {},
  }))
  const list = page(null)
  expect(list.indexOf('Order food or drinks')).toBeLessThan(list.indexOf('Buy and pay at a shop'))
  expect(list).toMatch(/Buy and pay at a shop.*?Ready/)
  const open = page(pay.id)
  for (const label of ['Play with hints', 'Play without hints', 'Watch']) expect(open).toContain('>' + label + '<')
  expect(open).not.toContain('Prepare')
  expect(open).not.toContain('disabled')
  // Clerk lines that only this Conversation uses are never marked as new phrases to learn.
  expect(learnable.has('price-4500-heard')).toBe(false)
  expect(open.match(/>New</g)?.length).toBe(expressionsOf(pay).filter(id => learnable.has(id)).length)
})

it('opens the unit with its Conversation and listen-only clerk lines', () => {
  const html = renderToStaticMarkup(createElement(Foundations, { lesson: shop, completed: new Set<string>(), open() {}, close() {}, practise() {} }))
  expect(html).toContain('Practise the conversation')
  expect(html).toContain('Close with thanks · from Say these first')
  expect(html).toContain('Show Can I pay by card? full screen')
  for (const id of ['cash-only-heard', 'price-4500-heard', 'insert-card-heard']) {
    expect(html).toContain(expressionById.get(id)!.hangul)
    expect(html).not.toContain(`Show ${expressionById.get(id)!.english} full screen`)
  }
  expect(html).toContain('If you don’t catch it')
})

it('finds the payment phrases with zero lessons done, with “This one, please” as one grouped result', () => {
  const ids = (q: string) => phraseIds(findPhrases(q))
  expect(ids('pay')).toEqual(expect.arrayContaining(['card-ok', 'pay-cash']))
  expect(ids('price')).toContain('how-much')
  expect(ids('card')).toContain('card-ok')
  expect(ids('cash')).toContain('pay-cash')
  expect(clusterIds(findPhrases('this one'))).toEqual(['pay:this-one-please-group'])
  expect(findPhrases('cash only').heard.map(e => e.id)).toContain('cash-only-heard')
  // The Conversation's own total and card instruction stay inside it.
  for (const q of ['4,500', 'insert']) expect([...phraseIds(findPhrases(q)), ...findPhrases(q).heard.map(e => e.id)], q).not.toContain(q === 'insert' ? 'insert-card-heard' : 'price-4500-heard')
})
