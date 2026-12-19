import { expect, it } from 'vitest'
import { expressionById } from '../catalog/index.ts'
import { checkReply, validateConversation, walkIntended } from '../domain/conversation.ts'
import { checkout, forMode } from './checkout.ts'
import { shopSearch } from './content.ts'

it('hears the same total, then either inserts a card or switches to cash before thanking the clerk', () => {
  expect(validateConversation(checkout, expressionById)).toEqual([])
  const script = (random: number) => walkIntended(checkout, () => random).map((id) => {
    const turn = checkout.turns[id]
    if (turn.kind === 'line') return turn.expressionId
    if (turn.kind === 'catch') return turn.answer
    if (turn.kind === 'reply') return turn.accepted[0].expressionId
  })
  const start = ['price-4500-heard', '4,500 won', 'card-ok']
  expect(script(0)).toEqual([...start, 'insert-card-heard', 'thank-you'])
  expect(script(0.99)).toEqual([...start, 'cash-only-heard', 'pay-cash', 'thank-you'])
})

it('requires the requested payment in Guided and skips card instructions for a Free cash reply', () => {
  const turn = checkout.turns.pay
  if (turn.kind !== 'reply') throw new Error('Expected payment Reply')
  expect(checkReply(forMode(turn, 'guided'), 'pay-cash')).toMatchObject({ correct: false, expected: 'card-ok' })
  expect(checkReply(forMode(turn, 'guided'), 'card-ok').correct).toBe(true)
  expect(checkReply(forMode(turn, 'free'), 'pay-cash')).toEqual({ correct: true, next: 'thanks' })
  expect(checkReply(forMode(turn, 'free'), 'card-ok').correct).toBe(true)
})

it('offers only four approved speaking choices at every checkout Reply, including after a cash-only refusal', () => {
  const allowed = new Set([...shopSearch('').filter((e) => !e.heard).map((e) => e.id), 'thank-you'])
  for (const turn of Object.values(checkout.turns)) {
    if (turn.kind !== 'reply') continue
    for (const mode of ['guided', 'free'] as const) {
      const reply = forMode(turn, mode)
      const choices = [...reply.accepted.map((a) => a.expressionId), ...(reply.distractors ?? [])]
      expect(new Set(choices).size).toBe(4)
      expect(choices.every((id) => allowed.has(id))).toBe(true)
      if (mode === 'guided') expect(choices.filter((id) => checkReply(reply, id).correct)).toHaveLength(1)
    }
  }
  const cash = checkout.turns.cash
  if (cash.kind !== 'reply') throw new Error('Expected cash Reply')
  expect(checkReply(forMode(cash, 'free'), 'card-ok').correct).toBe(false)
})
