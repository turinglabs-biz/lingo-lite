export const EPOCH = 'learning-loop-v1'
export const FENCE_VERSION = 1_000_000
export const JOURNAL = 'lingo-lite-r12-transition'
export const LEGACY_PACKS = 'lingo-lite.pack.'

// Include names that old shells and the current fixture catalogue could create even if absent.
export const KNOWN_LEGACY = [
  'korean-made-easy', 'lingo-lite', 'lingo-lite.pack.lab', 'lingo-lite.pack.fr',
  'lingo-lite.pack.fr-test', 'lingo-lite.pack.mock',
]

export const isLegacy = (name: string) => KNOWN_LEGACY.includes(name) || name.startsWith(LEGACY_PACKS)

export const PROTECTED = ['settings', 'focus'] as const
const DELETE = ['introductions', 'cards', 'answers', 'sessions', 'stars', 'foundations', 'conversationCards', 'conversationRuns', 'ignored']
export const LEGACY_STORES = /* @__PURE__ */ new Set<string>([...DELETE, ...PROTECTED])

export const manualName = (pack: string) => pack === 'ko' ? 'lingo-lite-manual' : `lingo-lite-manual.pack.${pack}`
export function protectedDestination(source: string) {
  if (source === 'korean-made-easy') return 'lingo-lite-manual-pre-rename'
  if (source === 'lingo-lite') return manualName('ko')
  return `lingo-lite-manual.pack.${source.slice(LEGACY_PACKS.length)}`
}

export const MANUAL_SCHEMA = {
  settings: 'id',
  focus: 'expressionId, at',
  introductions: 'expressionId, at',
  cards: 'key, expressionId, due',
  answers: '++id, at, sessionId, expressionId',
  sessions: 'id, startedAt',
  stars: 'topic',
  foundations: 'id',
  conversationCards: 'conversationId, due',
  conversationRuns: '++id, conversationId, endedAt',
}
