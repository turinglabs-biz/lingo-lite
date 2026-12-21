import type { Expression, Topic } from '../../catalog/catalog.ts'
import type { PackContent, PackExpression } from './types.ts'

// The pack the app runs in, fixed for the life of the page. Korean is the default and needs nothing here: the landing
// page, every script and every test run Korean. The app's entry (src/main.tsx) activates a downloaded pack before any
// module that reads the Catalog is evaluated; switching pack reloads the app.

export interface ActivePack {
  content: PackContent
  topics: Topic[]
  /** The pack's Expressions in the app's shape: its text where Korean has Hangul, its pronunciation aid as Romanization. */
  expressions: Expression[]
}

let active: ActivePack | undefined

/** A pack Expression in the app's shape. */
export const packExpression = (e: PackExpression): Expression => ({
  id: e.id,
  topic: e.topic,
  tier: e.tier,
  // With no pronunciation aid, the target text is the one line shown (src/components/ExpressionView.tsx).
  romanization: e.pronunciation || e.text,
  hangul: e.text,
  english: e.english,
  ...(e.usageNote ? { usageNote: e.usageNote } : {}),
  ...(e.heard ? { heard: true as const } : {}),
})

export function activatePack(content: PackContent) {
  active = { content, topics: content.topics, expressions: content.expressions.map(packExpression) }
}

/** The downloaded pack in use, or undefined while the app runs Korean (built in). */
export const activePack = (): ActivePack | undefined => active

export const KOREAN = 'ko'

export const activePackId = () => active?.content.id ?? KOREAN

/** The target text's language, for lang attributes. */
export const targetLang = () => active?.content.lang ?? 'ko'
