import type { Expression, Topic } from '../../catalog/catalog.ts'
import type { PackContent } from './types.ts'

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

export function activatePack(content: PackContent) {
  active = {
    content,
    topics: content.topics,
    expressions: content.expressions.map((e) => ({
      id: e.id,
      topic: e.topic,
      tier: e.tier,
      romanization: e.pronunciation,
      hangul: e.text,
      english: e.english,
      ...(e.usageNote ? { usageNote: e.usageNote } : {}),
      ...(e.heard ? { heard: true as const } : {}),
    })),
  }
}

/** The downloaded pack in use, or undefined while the app runs Korean (built in). */
export const activePack = (): ActivePack | undefined => active

export const KOREAN = 'ko'

export const activePackId = () => active?.content.id ?? KOREAN

/** Whether this language has lessons. Korean's are built in. */
export const hasPath = () => !active || !!active.content.path?.length

/** Whether this language has recordings. */
export const hasSound = () => active?.content.sound !== false

/** The target text's language, for lang attributes. */
export const targetLang = () => active?.content.lang ?? 'ko'
