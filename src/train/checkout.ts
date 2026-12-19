import type { Conversation, Turn } from '../domain/conversation.ts'
import type { PlayMode } from '../domain/types.ts'

export type ShopMode = 'guide' | 'watch' | PlayMode
export const modes: Record<ShopMode, string> = {
  guide: 'Quick guide',
  watch: 'Watch',
  guided: 'Guided play',
  free: 'Free play',
}

// The convenience-store total and card instruction, with market-stall's cash-only response.
export const checkout: Conversation = {
  id: 'ko-shop-and-pay',
  topic: 'shopping',
  title: 'At the checkout',
  setting: 'Your items are on the counter. Listen for the total, pay and thank the clerk.',
  role: 'Clerk',
  start: 'total',
  turns: {
    total: { kind: 'line', expressionId: 'price-4500-heard', next: 'amount' },
    amount: {
      kind: 'catch',
      expressionId: 'price-4500-heard',
      question: 'How much is the total?',
      answer: '4,500 won',
      wrong: ['5,400 won', '4,050 won', '45,000 won'],
      next: 'pay',
    },
    pay: {
      kind: 'reply',
      intent: 'Ask if you can pay by card.',
      accepted: [
        { expressionId: 'card-ok', next: 'policy' },
        { expressionId: 'pay-cash', next: 'thanks' },
      ],
      distractors: ['how-much', 'receipt'],
    },
    policy: {
      kind: 'variant',
      options: [
        { weight: 1, next: 'insert' },
        { weight: 1, next: 'cashOnly' },
      ],
    },
    insert: { kind: 'line', expressionId: 'insert-card-heard', next: 'thanks' },
    cashOnly: { kind: 'line', expressionId: 'cash-only-heard', next: 'cash' },
    cash: {
      kind: 'reply',
      intent: "Say you'll pay in cash.",
      accepted: [{ expressionId: 'pay-cash', next: 'thanks' }],
      distractors: ['card-ok', 'receipt', 'how-much'],
    },
    thanks: {
      kind: 'reply',
      intent: 'Thank the clerk after paying.',
      accepted: [{ expressionId: 'thank-you', next: 'end' }],
      distractors: ['card-ok', 'pay-cash', 'how-much'],
    },
    end: { kind: 'end' },
  },
}

type Reply = Extract<Turn, { kind: 'reply' }>

// Narrow acceptance before building choices AND grading. Cash is a useful contrast to the card prompt.
export function forMode(turn: Reply, mode: PlayMode): Reply {
  if (mode === 'free') return turn
  const [intended, ...alternatives] = turn.accepted
  return {
    ...turn,
    accepted: [intended],
    distractors: [...alternatives.map((a) => a.expressionId), ...(turn.distractors ?? [])],
  }
}
