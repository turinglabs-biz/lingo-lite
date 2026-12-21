import type { Tier, TopicId } from '../../catalog/catalog.ts'
import type { Conversation } from '../domain/conversation.ts'

// The language-pack boundary (spec: Language-pack boundary). Korean is built into the app and installed with it, as it
// always was. Any other pack is downloaded on request into its own versioned cache, keeps its Progress in its own
// database, and is only selectable once its download and checks have passed.

/** A pack the app can offer. Korean is built in; others are listed only in private builds today. */
export interface PackDescriptor {
  id: string
  name: string
  /** Where the pack's manifest is, relative to the app. */
  manifest: string
}

/** One file of a pack download, checked byte for byte before the pack counts as ready. */
export interface PackFile {
  /** Relative to packs/<id>/<version>/. */
  path: string
  bytes: number
  sha256: string
}

export interface PackManifest {
  id: string
  version: string
  /** Every file of this version, content.json included. */
  files: PackFile[]
}

/** An Expression as a pack ships it. */
export interface PackExpression {
  id: string
  topic: TopicId
  tier: Tier
  /** The target-language text. */
  text: string
  /**
   * The optional pronunciation aid, shown first like Korean Romanization. A pack written in Latin script (French) may
   * leave it out: its text is then the one line shown.
   */
  pronunciation?: string
  english: string
  usageNote?: string
  heard?: true
  /** Extra English search words. */
  aliases?: string[]
}

/**
 * A Start Here lesson a pack brings for itself, by Expression id (src/foundations/Foundations.tsx). It works like
 * Korean's "Say these first": examples to study and show, optional groups, then one listen check and one say check.
 * Passing it schedules nothing.
 */
export interface PackLesson {
  id: string
  title: string
  goal: string
  examples: { label: string; id: string }[]
  groups: { title: string; hint: string; ids: string[] }[]
  /** The listen check: hear it, pick its meaning. */
  listen: string
  /** The say check: say it, then pick it. Never a Heard Expression. */
  say: string
  prompt: string
  /** The pack Conversation this lesson leads into, if any. */
  conversation?: string
}

/** Everything a pack owns: text, glosses, roles, Topics, lookup, scripts and voice assets. */
export interface PackContent {
  id: string
  version: string
  name: string
  /** BCP 47 tag of the target text. */
  lang: string
  /** The Clip format: every Expression has audio/<voice>/<id>.<ext> and audio/<voice>/<id>.slow.<ext>. */
  clipExtension: 'mp3' | 'wav'
  /** The Expression greeting the learner on Home. */
  greeting: string
  searchPlaceholder: string
  topics: { id: TopicId; name: string }[]
  expressions: PackExpression[]
  situations: { id: string; label: string; items: string[]; heard: string[] }[]
  quickPhrases: string[]
  help: { title: string; ids: string[] }[]
  conversations: Conversation[]
  /** Its own Start Here lessons. None: the pack has no Start Here. */
  lessons?: PackLesson[]
}

/** Where an installed pack stands. Ready is written only after every file passed its check. */
export type InstallState =
  | { state: 'downloading'; version?: string; done: number; total: number }
  | { state: 'ready'; version: string; bytes: number }
  | { state: 'failed'; error: string }
