import { manualName } from './cutover/manifest.ts'
import { openManual } from './cutover/manual.ts'
import { guardProgressWrites } from './cutover/reset.ts'
import Dexie, { type EntityTable } from 'dexie'
import { expressions as koreanExpressions } from '../catalog/catalog.ts'
import { cardKey, newDirectionCard } from './domain/scheduler.ts'
import type { Answer, ConversationCard, ConversationRun, DirectionCard, FocusMark, Introduction, Session, TopicStars } from './domain/types.ts'
import { activePackId, KOREAN } from './packs/active.ts'
import { stored } from './preview.ts'

const fixture = typeof __R12_ENABLED__ !== 'undefined' && __R12_ENABLED__

/** Learner settings, part of Progress. */
export interface Settings {
  id: 'settings'
  hangulFirst: boolean
  /** Echo in the main flow (turned on in Settings, after downloading the model and allowing the mic). */
  echo?: boolean
}

export const defaultSettings: Settings = { id: 'settings', hangulFirst: false, echo: false }

export type ProgressDb = Dexie & {
  foundations: EntityTable<{ id: string }, 'id'>
  settings: EntityTable<Settings, 'id'>
  introductions: EntityTable<Introduction, 'expressionId'>
  cards: EntityTable<DirectionCard, 'key'>
  answers: EntityTable<Answer, 'id'>
  sessions: EntityTable<Session, 'id'>
  stars: EntityTable<TopicStars, 'topic'>
  focus: EntityTable<FocusMark, 'expressionId'>
  conversationCards: EntityTable<ConversationCard, 'conversationId'>
  conversationRuns: EntityTable<ConversationRun, 'id'>
}

/**
 * Each pack keeps its Progress in its own database, so the same local Expression or Conversation id in two packs
 * never shares mastery, a review schedule or a Conversation's state. Korean keeps the database it always had.
 */
export const progressDbName = (pack: string) => fixture ? manualName(pack) : stored(pack === KOREAN ? 'lingo-lite' : `lingo-lite.pack.${pack}`)

/** A pack's Progress database, with every schema version. */
export function openProgress(name: string): ProgressDb {
  if (fixture) return guardProgressWrites(openManual(name)) as ProgressDb

  const db = new Dexie(name) as ProgressDb

  db.version(1).stores({
    settings: 'id',
  })

  db.version(2).stores({
    settings: 'id',
    introductions: 'expressionId, at',
    cards: 'key, expressionId, due',
    answers: '++id, at, sessionId, expressionId',
    sessions: 'id, startedAt',
    stars: 'topic',
  })

  // v3: the See Direction. Expressions that already unlocked Listen get See too.
  db.version(3)
    .stores({})
    .upgrade(async (tx) => {
      const cards = tx.table<DirectionCard, string>('cards')
      const now = Date.now()
      const listen = await cards.filter((c) => c.direction === 'listen').toArray()
      for (const c of listen) {
        const key = cardKey(c.expressionId, 'see')
        if (!(await cards.get(key))) await cards.put(newDirectionCard(c.expressionId, 'see', now))
      }
    })

  // v4: Focus. A new table; nothing else changes.
  db.version(4).stores({
    focus: 'expressionId, at',
  })

  // v5: a table for the removed Ignore feature. The schema history stays as shipped.
  db.version(5).stores({
    ignored: 'expressionId, at',
  })

  // v6: Heard Expressions. One the learner only hears is practised by Listen alone, which used to unlock only after a
  // correct Speak answer: an introduced Heard Expression without a Listen card gets one, due now. Its Speak and See cards
  // are kept (just no longer scheduled), so making it ordinary again restores them. Only the Korean database predates
  // v6, so this reads the Korean Catalog; a newer pack database is created at the latest version and never upgrades.
  db.version(6)
    .stores({})
    .upgrade(async (tx) => {
      const cards = tx.table<DirectionCard, string>('cards')
      const now = Date.now()
      const heard = koreanExpressions.filter((e) => e.heard).map((e) => e.id)
      const introduced = await tx.table<Introduction, string>('introductions').where('expressionId').anyOf(heard).toArray()
      for (const { expressionId } of introduced) {
        const key = cardKey(expressionId, 'listen')
        if (!(await cards.get(key))) await cards.put(newDirectionCard(expressionId, 'listen', now))
      }
    })

  // v7: Conversations' own schedules and their finished runs. New tables; nothing else changes.
  db.version(7).stores({
    conversationCards: 'conversationId, due',
    conversationRuns: '++id, conversationId, endedAt',
  })

  // Independent lesson completions. No session, Expression card or Stats writes.
  db.version(8).stores({ foundations: 'id' })
  return db
}

/** Everything the app remembers about the learner in the active pack (Progress). Device-only; losing it is accepted. */
export const db = openProgress(progressDbName(activePackId()))

const others = new Map<string, ProgressDb>()

/** Another pack's Progress, read for the shared Stats and cleared by Reset. */
export function progressOf(pack: string): ProgressDb {
  if (pack === activePackId()) return db
  if (!others.has(pack)) others.set(pack, openProgress(progressDbName(pack)))
  return others.get(pack)!
}
