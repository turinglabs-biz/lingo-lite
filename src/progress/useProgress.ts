import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useState } from 'react'
import { learnCatalog } from '../catalog/inventory.ts'
import { offeredConversations } from '../catalog/publicConversations.ts'
import { db } from '../db.ts'
import { cardsWithoutIgnored, dueCards, nextBatch, streaks, totalXp, withoutIgnored } from '../domain/progress.ts'
import { learnedDirection, scheduledCards } from '../domain/directions.ts'
import { isLearned } from '../domain/scheduler.ts'
import type { Answer, ConversationCard, DirectionCard, Session } from '../domain/types.ts'

export interface Progress {
  foundations: Set<string>
  introduced: Set<string>
  /** Focus Expressions, in the order they were put in Focus. */
  focus: Set<string>
  /** Ignored Expressions: never introduced, reviewed or practised, and left out of counts and Stars. */
  ignored: Set<string>
  /** The course (src/catalog/inventory.ts) without Ignored Expressions — what Batches and counts are built from. */
  practiceCatalog: typeof learnCatalog
  /** Direction cards without those of Ignored Expressions — what sessions are built from. */
  practiceCards: DirectionCard[]
  cards: DirectionCard[]
  /** Every stored card, as kept (for XP and the shared Stats). */
  storedCards: DirectionCard[]
  /** Each Expression's card that decides Learned: Speak, or Listen for a Heard Expression. */
  learnedCards: Map<string, DirectionCard>
  learned: Set<string>
  answers: Answer[]
  sessions: Session[]
  stars: Map<string, number>
  dueCount: number
  nextBatchSize: number
  xp: number
  streak: { current: number; longest: number }
  /** Each Conversation's own schedule, once it has one. */
  conversationCards: Map<string, ConversationCard>
  /** How many Conversations are due. */
  dueConversations: number
  now: number
}

/** Re-evaluates "now" every minute so due counts and Streak stay fresh while the app is open. */
export function useNow(intervalMs = 60_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), intervalMs)
    const onVisible = () => document.visibilityState === 'visible' && setNow(Date.now())
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(t)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [intervalMs])
  return now
}

/** Live summary of Progress. Undefined while loading. */
export function useProgress(): Progress | undefined {
  const now = useNow()
  const raw = useLiveQuery(async () => {
    const [introductions, cards, answers, sessions, stars, focus, ignored, conversationCards, foundations] = await Promise.all([
      db.introductions.toArray(),
      db.cards.toArray(),
      db.answers.toArray(),
      db.sessions.toArray(),
      db.stars.toArray(),
      db.focus.orderBy('at').toArray(),
      db.ignored.toArray(),
      db.conversationCards.toArray(),
      db.foundations.toArray(),
    ])
    return { introductions, cards, answers, sessions, stars, focus, ignored, conversationCards, foundations }
  }, [])
  return raw ? summarizeProgress(raw, now) : undefined
}

/** The stored rows Progress is summarised from, exactly as read from this pack's database. */
export interface StoredProgress {
  introductions: { expressionId: string }[]
  cards: DirectionCard[]
  answers: Answer[]
  sessions: Session[]
  stars: { topic: string; stars: number }[]
  focus: { expressionId: string }[]
  ignored: { expressionId: string }[]
  conversationCards: ConversationCard[]
  foundations: { id: string }[]
}

/** Summarises stored Progress for the app. Reads only: every stored row is left as it is. */
export function summarizeProgress(raw: StoredProgress, now: number): Progress {
  // Ignore Progress for Expressions outside the course (src/catalog/inventory.ts): omitted ones, those no longer in the
  // Catalog and those withheld pending native review. Their stored rows are kept untouched, so putting one back in the
  // course, or a recorded approval, brings it back as it was.
  const known = new Set(learnCatalog.map((e) => e.id))
  const heard = new Set(learnCatalog.filter((e) => e.heard).map((e) => e.id))
  // Likewise the schedule of a Conversation the product doesn't offer (a retired original script, or a withheld one):
  // kept, but never listed, counted or due.
  const conversationCards = raw.conversationCards.filter((c) => offeredConversations.has(c.conversationId))
  // A Heard Expression's Speak and See cards (from before it became Heard) are kept but never scheduled or counted.
  const cards = scheduledCards(
    raw.cards.filter((c) => known.has(c.expressionId)),
    heard,
  )
  const introduced = new Set(raw.introductions.map((i) => i.expressionId).filter((id) => known.has(id)))
  const focus = new Set(raw.focus.map((f) => f.expressionId).filter((id) => known.has(id)))
  const ignored = new Set(raw.ignored.map((m) => m.expressionId).filter((id) => known.has(id)))
  const practiceCatalog = withoutIgnored(learnCatalog, ignored)
  const practiceCards = cardsWithoutIgnored(cards, ignored)
  // Each Expression's deciding card for Learned: Speak, or Listen for a Heard Expression.
  const learnedCards = new Map(
    cards.filter((c) => c.direction === learnedDirection({ heard: heard.has(c.expressionId) })).map((c) => [c.expressionId, c]),
  )
  return {
    foundations: new Set(raw.foundations.map(l => l.id)),
    introduced,
    focus,
    ignored,
    practiceCatalog,
    practiceCards,
    cards,
    storedCards: raw.cards,
    learnedCards,
    learned: new Set([...learnedCards.values()].filter((c) => isLearned(c, c.direction)).map((c) => c.expressionId)),
    answers: raw.answers,
    sessions: raw.sessions,
    stars: new Map(raw.stars.map((s) => [s.topic, s.stars])),
    dueCount: dueCards(practiceCards, now).length,
    nextBatchSize: nextBatch(practiceCatalog, introduced, focus).length,
    // XP counts every card ever Learned, including those a Heard Expression no longer schedules.
    xp: totalXp(raw.answers, raw.cards, raw.sessions),
    streak: streaks(raw.sessions, now),
    conversationCards: new Map(conversationCards.map((c) => [c.conversationId, c])),
    dueConversations: conversationCards.filter((c) => c.due <= now).length,
    now,
  }
}
