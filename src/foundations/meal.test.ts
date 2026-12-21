import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { essentials } from '../../catalog/conversations.ts'
import { clipPaths } from '../../scripts/foundation-review.ts'
import { catalog, expressionById } from '../catalog/index.ts'
import {
  canPlay, checkReply, expressionsOf, forMode, replyOptions, scheduleAfterRun, validateConversation, walkIntended,
  type Turn,
} from '../domain/conversation.ts'
import type { Progress } from '../progress/useProgress.ts'
import { ConversationsPage } from '../screens/Conversations.tsx'
import { Home } from '../screens/Home.tsx'
import { Phrasebook } from '../screens/Phrasebook.tsx'
import { clusterIds, findPhrases, phraseIds } from '../catalog/search.ts'
import type { TopicId } from '../catalog/index.ts'
import { advance, canCheck, choices, recommend, type Step } from './checks.ts'
import { course } from './course.ts'
import { Foundations, lessons } from './Foundations.tsx'
import { units } from './units.ts'

const meal = units.find(u => u.id === 'meal')!
const order = essentials.find(c => c.id === meal.conversation)!
const foundations = course(drafts)
const termsOf = (l: typeof meal) => [...l.examples.map(e => e.term), ...l.groups.flatMap(g => g.items)]
type Reply = Extract<Turn, { kind: 'reply' }>
const replies = Object.entries(order.turns).filter((e): e is [string, Reply] => e[1].kind === 'reply')

function fresh(): Progress {
  return {
    practiceCatalog: catalog, introduced: new Set(), learned: new Set(), ignored: new Set(), focus: new Set(),
    nextBatchSize: 15, dueCount: 0, stars: new Map(), foundations: new Set<string>(), conversationCards: new Map(),
    dueConversations: 0, now: 0,
  } as unknown as Progress
}

it('recommends greetings first and the meal unit only after all five foundations, without gating it', () => {
  const done = new Set<string>()
  expect(recommend(lessons, done)?.id).toBe('greetings')
  done.add('meal')
  expect(recommend(lessons, done)?.id).toBe('greetings')
  for (const l of foundations) done.add(l.id)
  done.delete('meal')
  expect(recommend(lessons, done)?.id).toBe('meal')
  const home = renderToStaticMarkup(createElement(Home, {
    progress: { ...fresh(), foundations: done }, phrasesLearned: 0, openLesson() {}, onReview() {}, onLearn() {}, onFocus() {}, onConversations() {},
  }))
  expect(home).toContain('Start Here · Order food or drinks')
})

it('reuses the foundations’ greeting, number and polite request by the same ids, so reuse adds no new card', () => {
  const taught = new Map(foundations.flatMap(termsOf).map(t => [t.hangul, t.id]))
  for (const id of ['hello', 'thank-you', 'two-people', 'one-of-this', 'water-please']) expect([...taught.values()]).toContain(id)
  // No Korean line in the unit or its Conversation duplicates a foundation line under another id.
  for (const id of [...termsOf(meal).map(t => t.id), ...expressionsOf(order)]) {
    const e = expressionById.get(id)!
    if (taught.has(e.hangul)) expect(taught.get(e.hangul), e.hangul).toBe(id)
  }
  expect(expressionsOf(order)).toEqual(expect.arrayContaining(['hello', 'two-people', 'one-of-this', 'thank-you']))
  // Every unit and Conversation line is a Catalog Expression; nothing is added to the lookup or the course.
  for (const t of termsOf(meal)) expect(expressionById.has(t.id), t.id).toBe(true)
})

it('passes the unit with a heard listen check and a spoken party size, offering only sayable Korean', () => {
  expect(canCheck(meal, new Set())).toBe(true)
  let step: Step = 'listen'
  for (const pick of ['played', 'two-people', 'how-many-heard', 'spoken', 'how-many-heard', 'two-people']) step = advance(meal, step, pick)
  expect(step).toBe('passed')
  expect(choices(meal, 'meaning', new Set()).map(o => o.label)).toContain('How many people?')
  const korean = choices(meal, 'korean', new Set())
  expect(korean).toHaveLength(4)
  expect(korean.some(o => o.term?.heard)).toBe(false)
})

it('ships normal and slow Clips in both Voices for every unit, Conversation and Repair line', () => {
  const ids = new Set([...termsOf(meal).map(t => t.id), ...expressionsOf(order), 'pardon', 'slowly-please', 'speak-english',
    ...replies.flatMap(([, t]) => t.distractors ?? [])])
  for (const id of ids) for (const path of clipPaths(id)) expect(readFileSync('public/' + path).length, path).toBeGreaterThan(1000)
})

it('greets, orders for two or for here, pays and thanks in at most five Replies on either Variant', () => {
  expect(validateConversation(order, expressionById)).toEqual([])
  const script = (random: number) => walkIntended(order, () => random).map(id => {
    const t = order.turns[id]
    return t.kind === 'reply' ? t.accepted[0].expressionId : t.kind === 'catch' ? t.answer : t.kind === 'line' ? t.expressionId : id
  })
  const pay = ['price-12000-heard', '12,000 won', 'card-ok', 'insert-card-heard', 'enjoy-heard', 'thank-you']
  expect(script(0)).toEqual(['welcome-heard', 'hello', 'how-many-heard', 'two-people', 'order-heard', 'one-of-this', ...pay])
  expect(script(0.99)).toEqual(['welcome-heard', 'hello', 'order-heard', 'one-of-this', 'for-here-heard', 'eat-here', ...pay])
  for (const random of [0, 0.99]) {
    expect(walkIntended(order, () => random).filter(id => order.turns[id].kind === 'reply')).toHaveLength(5)
  }
  // Paying in cash skips the card instruction.
  expect(checkReply(order.turns.pay as Reply, 'pay-cash')).toEqual({ correct: true, next: 'enjoy' })
})

it('accepts only the intent in Guided play, approved alternatives in Free play, and never a Heard line', () => {
  expect(checkReply(forMode(order.turns.pay as Reply, 'guided'), 'pay-cash')).toMatchObject({ correct: false, expected: 'card-ok' })
  expect(checkReply(forMode(order.turns['for-here-reply'] as Reply, 'guided'), 'to-go').correct).toBe(false)
  expect(checkReply(forMode(order.turns['for-here-reply'] as Reply, 'free'), 'to-go').correct).toBe(true)
  expect(checkReply(forMode(order.turns.party as Reply, 'free'), 'one-person').correct).toBe(true)
  expect(checkReply(forMode(order.turns.party as Reply, 'free'), 'two-of-them').correct).toBe(false)
  for (const [id, turn] of replies) {
    const approved = new Set([...turn.accepted.map(a => a.expressionId), ...(turn.distractors ?? [])])
    for (const mode of ['guided', 'free'] as const) {
      for (const seed of [0.1, 0.5, 0.9]) {
        const reply = forMode(turn, mode)
        const options = replyOptions(reply, order.topic, [], new Set(), () => seed, 4, mode)
        expect(new Set(options).size, id).toBe(4)
        expect(options.every(o => approved.has(o) && !expressionById.get(o)!.heard), id).toBe(true)
        if (mode === 'guided') expect(options.filter(o => checkReply(reply, o).correct), id).toHaveLength(1)
      }
    }
  }
})

it('plays with nothing learned and leaves Expression schedules alone; only Guided runs schedule the Conversation', () => {
  expect(canPlay(order, new Set(), new Set())).toBe(true)
  expect(scheduleAfterRun(undefined, order.id, { mode: 'free', missed: 0, textShown: false }, 0)).toBeUndefined()
  expect(scheduleAfterRun(undefined, order.id, { mode: 'guided', missed: 1, textShown: true }, 0)?.conversationId).toBe(order.id)
  const page = (openId: string | null) => renderToStaticMarkup(createElement(ConversationsPage, {
    progress: fresh(), openId, onOpen() {}, onPlay() {}, onPrepare() {}, onClose() {},
  }))
  const list = page(null)
  expect(list.indexOf('Essentials')).toBeLessThan(list.indexOf('Order food or drinks'))
  // The original scripts are retired: no More conversations list, and the original restaurant script isn't listed.
  expect(list).not.toContain('More conversations')
  expect(list).not.toContain('Restaurant: ordering')
  expect(page('restaurant-ordering')).toBe(list)
  expect(list).toMatch(/Order food or drinks.*?Ready/)
  const open = page(order.id)
  for (const label of ['Play with hints', 'Play without hints', 'Watch']) expect(open).toContain('>' + label + '<')
  expect(open).not.toContain('Prepare')
  expect(open).not.toContain('disabled')
})

it('opens the unit with its Conversation and the grouped For here / To go forms, notes and audio', () => {
  const html = renderToStaticMarkup(createElement(Foundations, { lesson: meal, completed: new Set<string>(), open() {}, close() {}, practise() {} }))
  expect(html).toContain('Practise the conversation')
  expect(html).toContain('Show Hello full screen')
  expect(html).not.toContain('Show How many people?')
  expect(html).toContain('For here / To go')
  expect(html).toContain('The usual short answer to 드시고 가세요?')
  expect(html).not.toContain('Show For here? full screen')
})

it('finds For here / To go as one grouped result whose forms never appear on their own', () => {
  const ids = (q: string, topic: TopicId | null = null) => phraseIds(findPhrases(q, { topic }))
  const grouped = (q: string, topic: TopicId | null = null) => clusterIds(findPhrases(q, { topic }))
  for (const q of ['to go', 'for here', 'takeaway', 'take out', '가져갈게요', 'meokkko', 'po-jang', '']) {
    // Browsing also shows the other grouped result, This one, please (Pay and buy).
    expect(grouped(q), q).toEqual(q ? ['food:for-here-to-go'] : ['pay:this-one-please-group', 'food:for-here-to-go'])
    for (const id of ['to-go', 'eat-here', 'for-here', 'take-away', 'for-here-heard']) expect(ids(q), q).not.toContain(id)
  }
  // Grouped results sit under their situation; a Topic opened from Topics narrows them to the forms in that Topic.
  expect(grouped('', 'cafe')).toEqual(['food:for-here-to-go'])
  expect(grouped('', 'shopping')).toEqual(['pay:this-one-please-group'])
  expect(grouped('', 'transport')).toEqual([])
  expect(grouped('bill')).toEqual([])
  expect(ids('bill')).toContain('bill-please')
  // Restaurant phrases stay reachable with no lesson done.
  expect(ids('menu')).toEqual(expect.arrayContaining(['menu-please', 'english-menu']))
  // As renderToStaticMarkup escapes attribute text.
  const forms = ['to-go', 'eat-here', 'for-here', 'take-away'].map(id => expressionById.get(id)!.english.replace(/'/g, '&#x27;'))
  for (const topic of ['food', null] as const) {
    const page = renderToStaticMarkup(createElement(Phrasebook, { topic, onTopicChange() {} }))
    // One grouped result, named by its one visible heading (not a second copy of the title in an attribute).
    const groups = [...page.matchAll(/role="group" aria-labelledby="(cluster-for-here-to-go)"/g)]
    expect(groups, String(topic)).toHaveLength(1)
    expect(page).toContain(`<h3 id="${groups[0][1]}">For here / To go</h3>`)
    expect(page.match(/>For here \/ To go</g), String(topic)).toHaveLength(1)
    // Each form is one row, inside the group: none is a lookup hit of its own, and the Heard line is listen only.
    for (const english of forms) expect(page.split(`Show ${english} full screen`), english).toHaveLength(2)
    expect(page.indexOf('Show To go (I will take it) full screen')).toBeGreaterThan(groups[0].index!)
    expect(page).toContain('A natural answer at a café counter.')
    expect(page).toContain('You may hear')
    expect(page).not.toContain('Show For here? full screen')
  }
})
