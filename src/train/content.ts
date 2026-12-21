import { VOICES } from '../audio/voices.ts'
import { expressionsOf, type Conversation } from '../domain/conversation.ts'
import { expressionById } from '../catalog/index.ts'
import { lessons } from './foundations.ts'
import { checkout } from './checkout.ts'

export function phrase(id: string) {
  const expression = expressionById.get(id)
  if (!expression) throw new Error('Unknown preview Expression: ' + id)
  return expression
}

const lookup = {
  'which-exit': 'way out',
  'station-where': 'metro station',
  'which-line': 'train line',
  'train-station': 'railway',
  'where-transfer': 'change trains',
  exit: '',
  'thank-you': 'thanks',
  pardon: 'repeat',
  'slowly-please': 'slow down',
  'speak-english': '',
}

const compact = (value: string) => value.toLowerCase().replace(/[\s?!.,’'-]/gu, '')

export const requestParts = ['this-one', 'give-me-please']
const shopLookup = {
  'how-much': 'price cost',
  'card-ok': 'credit card debit card pay by card',
  'pay-cash': 'pay cash',
  'this-one-please': requestParts.map((id) => phrase(id).english).join(' '),
  receipt: '',
  'bag-please': 'shopping bag',
  'no-bag': 'no bag',
  'cash-only-heard': '',
}

function matches(rows: Record<string, string>, query: string) {
  const term = compact(query)
  return Object.entries(rows)
    .map(([id, alias]) => ({ e: phrase(id), alias }))
    .filter(({ e, alias }) => [e.english, e.romanization, e.hangul, alias].some((s) => compact(s).includes(term)))
    .map(({ e }) => e)
}

export const search = (query: string) => matches(lookup, query).filter((e) => !e.heard)
export const shopSearch = (query: string) => matches(shopLookup, query)

// Short path adapted from asking-the-way. The numbered Line from subway is outside the approved cut.
export const train: Conversation = {
  id: 'ko-train-preview',
  topic: 'directions',
  title: 'Find the subway station',
  setting: 'You stop a passer-by on your way to the train.',
  role: 'Passer-by',
  start: 'ask',
  turns: {
    ask: {
      kind: 'reply',
      intent: 'Ask where the subway station is.',
      accepted: [{ expressionId: 'station-where', next: 'directions' }],
      distractors: ['which-exit', 'which-line', 'where-transfer'],
    },
    directions: { kind: 'line', expressionId: 'go-straight-right-heard', next: 'catch' },
    catch: {
      kind: 'catch',
      expressionId: 'go-straight-right-heard',
      question: 'Which way?',
      answer: 'Straight, then right at the intersection',
      wrong: ['Right, then straight', 'Straight, then left', 'Back the way you came'],
      next: 'thanks',
    },
    thanks: {
      kind: 'reply',
      intent: 'Thank them for their help.',
      accepted: [{ expressionId: 'thank-you', next: 'end' }],
      distractors: ['pardon', 'slowly-please', 'speak-english'],
    },
    end: { kind: 'end' },
  },
}

export const board = ['which-line', 'which-exit', 'thank-you']
export const numbers = ['sino-1', 'sino-2', 'sino-3', 'sino-4', 'sino-5']
export const repairs = { Repeat: 'pardon', Slower: 'slowly-please', English: 'speak-english' }

const playable = new Set([
  ...Object.keys(lookup), ...Object.keys(shopLookup), ...requestParts,
  ...lessons.flatMap(l => [...l.examples.map(e => e.id), ...l.reference.flatMap(group => group.ids)]),
  ...board, ...Object.values(repairs), ...expressionsOf(train), ...expressionsOf(checkout),
])
export const audioFiles = [...playable].flatMap((id) =>
  VOICES.flatMap((voice) => ['.mp3', '.slow.mp3'].map((suffix) => 'audio/' + voice + '/' + phrase(id).id + suffix)),
)
