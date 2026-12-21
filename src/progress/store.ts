import { expressionById, topics } from '../catalog/index.ts'
import { learnable, learnCatalog } from '../catalog/inventory.ts'
import { db, progressOf } from '../db.ts'
import { KOREAN } from '../packs/active.ts'
import { downloadablePacks } from '../packs/registry.ts'
import { computeStars, earnedStars, withInput, withoutIgnored } from '../domain/progress.ts'
import { scheduleAfterRun } from '../domain/conversation.ts'
import { learnedDirection } from '../domain/directions.ts'
import { cardKey, gradeCard, isCorrect, newDirectionCard, refocusCard } from '../domain/scheduler.ts'
import type { ConversationRun, Direction, Grade, Session, SessionType } from '../domain/types.ts'

// Writes to Progress. Everything is keyed by Expression id, so Catalog edits keep Progress.

export async function startSession(type: SessionType): Promise<Session> {
  const now = Date.now()
  const session: Session = { id: crypto.randomUUID(), type, startedAt: now, practiceMs: 0, lastInputAt: now }
  await db.sessions.put(session)
  return session
}

/** Records learner input for Practice time. */
export async function touchSession(sessionId: string) {
  const session = await db.sessions.get(sessionId)
  if (session) await db.sessions.put(withInput(session, Date.now()))
}

export async function finishSession(sessionId: string) {
  const session = await db.sessions.get(sessionId)
  if (!session || session.endedAt) return
  const now = Date.now()
  await db.sessions.put({ ...withInput(session, now), endedAt: now })
}

/**
 * First exposure: the Expression now counts as introduced and its deciding Direction enters the schedule (Speak, or
 * Listen for a Heard Expression).
 */
export async function introduce(expressionId: string) {
  // Only the course is ever introduced (src/catalog/inventory.ts): an omitted or withheld Expression gets no card.
  if (!learnable.has(expressionId)) return
  const now = Date.now()
  const expression = expressionById.get(expressionId)
  await db.transaction('rw', [db.introductions, db.cards, db.stars, db.ignored], async () => {
    if (await db.introductions.get(expressionId)) return
    await db.introductions.put({ expressionId, at: now })
    await db.cards.put(newDirectionCard(expressionId, expression ? learnedDirection(expression) : 'speak', now))
    await updateStars(expressionById.get(expressionId)?.topic)
  })
}

/** The listen-and-pick check in a Learn session. It is recorded as an answer but does not touch the schedule. */
export async function recordCheck(sessionId: string, expressionId: string, correct: boolean) {
  await db.answers.add({ at: Date.now(), sessionId, expressionId, kind: 'check', correct })
  await touchSession(sessionId)
}

/**
 * A Reply in a Conversation: recorded for XP, Practice time and Stats only. Playing a Conversation never changes an
 * Expression's schedule.
 */
export async function recordReply(sessionId: string, conversationId: string, turnId: string, expressionId: string, correct: boolean) {
  await db.answers.add({ at: Date.now(), sessionId, expressionId, kind: 'reply', correct, conversationId, turnId })
  await touchSession(sessionId)
}

/** A Catch in a Conversation: like a Reply, recorded for XP, Practice time and Stats only. */
export async function recordCatch(sessionId: string, conversationId: string, turnId: string, expressionId: string, correct: boolean) {
  await db.answers.add({ at: Date.now(), sessionId, expressionId, kind: 'catch', correct, conversationId, turnId })
  await touchSession(sessionId)
}

/**
 * A finished Conversation run: stored, and applied to the Conversation's own schedule (the first finished Guided run
 * puts it there; after that, Free runs grade it). Never touches an Expression's card.
 */
export async function finishConversationRun(run: Omit<ConversationRun, 'id' | 'endedAt'>) {
  const now = Date.now()
  await db.transaction('rw', [db.conversationRuns, db.conversationCards], async () => {
    await db.conversationRuns.add({ ...run, endedAt: now })
    const card = await db.conversationCards.get(run.conversationId)
    const next = scheduleAfterRun(card, run.conversationId, run, now)
    if (next) await db.conversationCards.put(next)
  })
}

export interface GradeResult {
  /** The Expression became Learned for the first time with this answer. */
  becameLearned: boolean
}

/** Grades one Direction. The first correct Speak answer unlocks Listen and See (a Heard Expression has only Listen). */
export async function grade(sessionId: string, expressionId: string, direction: Direction, g: Grade): Promise<GradeResult> {
  const now = Date.now()
  const learnedBy = learnedDirection(expressionById.get(expressionId) ?? {})
  let becameLearned = false
  await db.transaction('rw', [db.cards, db.answers, db.stars, db.sessions, db.focus, db.ignored, db.introductions], async () => {
    const key = cardKey(expressionId, direction)
    const card = (await db.cards.get(key)) ?? newDirectionCard(expressionId, direction, now)
    const next = gradeCard(card, g, now, !!(await db.focus.get(expressionId)), learnedBy)
    becameLearned = !card.learnedAt && !!next.learnedAt
    await db.cards.put(next)
    await db.answers.add({ at: now, sessionId, expressionId, kind: direction, correct: isCorrect(g), grade: g })
    if (direction === 'speak' && isCorrect(g)) {
      for (const unlocked of ['listen', 'see'] as const) {
        if (!(await db.cards.get(cardKey(expressionId, unlocked)))) await db.cards.put(newDirectionCard(expressionId, unlocked, now))
      }
    }
    if (becameLearned) await updateStars(expressionById.get(expressionId)?.topic)
    const session = await db.sessions.get(sessionId)
    if (session) await db.sessions.put(withInput(session, now))
  })
  return { becameLearned }
}

/** A Topic's Stars are earned over its course Expressions (src/catalog/inventory.ts) that aren't Ignored. Stars never drop. */
async function updateStars(topic: string | undefined) {
  if (!topic) return
  const ignored = new Set((await db.ignored.toArray()).map((m) => m.expressionId))
  const ids = withoutIgnored(
    learnCatalog.filter((e) => e.topic === topic),
    ignored,
  ).map((e) => e.id)
  const introduced = new Set((await db.introductions.where('expressionId').anyOf(ids).toArray()).map((i) => i.expressionId))
  const deciding = await db.cards.bulkGet(ids.map((id) => cardKey(id, learnedDirection(expressionById.get(id)!))))
  const learnedCards = new Map(deciding.filter((c) => !!c).map((c) => [c.expressionId, c]))
  const previous = (await db.stars.get(topic))?.stars ?? 0
  const stars = earnedStars(previous, computeStars(ids, introduced, learnedCards))
  if (stars !== previous) await db.stars.put({ topic, stars })
}

/**
 * Puts an Expression in Focus or takes it out, re-dating its Directions for the new recall target right away.
 * Putting an Ignored Expression in Focus stops ignoring it: the learner wants it after all.
 */
export async function setFocus(expressionId: string, on: boolean) {
  await db.transaction('rw', [db.focus, db.cards, db.ignored, db.introductions, db.stars], async () => {
    if (on) {
      await db.focus.put({ expressionId, at: Date.now() })
      if (await db.ignored.get(expressionId)) {
        await db.ignored.delete(expressionId)
        await updateStars(expressionById.get(expressionId)?.topic)
      }
    } else await db.focus.delete(expressionId)
    const cards = await db.cards.where('expressionId').equals(expressionId).toArray()
    await db.cards.bulkPut(cards.map((c) => refocusCard(c, on)))
  })
}

/**
 * Marks an Expression Ignored, or stops ignoring it. Ignoring takes it out of Focus (re-dating its Directions to the
 * normal target, ready for if it comes back) and keeps all its other Progress. Its Topic's Stars are re-earned over
 * what's left.
 */
export async function setIgnored(expressionId: string, on: boolean) {
  await db.transaction('rw', [db.ignored, db.focus, db.cards, db.introductions, db.stars], async () => {
    if (on) {
      await db.ignored.put({ expressionId, at: Date.now() })
      if (await db.focus.get(expressionId)) {
        await db.focus.delete(expressionId)
        const cards = await db.cards.where('expressionId').equals(expressionId).toArray()
        await db.cards.bulkPut(cards.map((c) => refocusCard(c, false)))
      }
    } else await db.ignored.delete(expressionId)
    await updateStars(expressionById.get(expressionId)?.topic)
  })
}

/** Deletes Progress on this device: every pack's, since Stats are shared across them. Installed packs stay installed. */
export async function resetProgress() {
  for (const pack of [KOREAN, ...downloadablePacks.map((p) => p.id)]) {
    const db = progressOf(pack)
    await db.transaction('rw', [db.introductions, db.cards, db.answers, db.sessions, db.stars, db.focus, db.ignored, db.conversationCards, db.conversationRuns, db.foundations], async () => {
      await Promise.all([
        db.foundations.clear(),
        db.conversationCards.clear(),
        db.conversationRuns.clear(),
        db.introductions.clear(),
        db.cards.clear(),
        db.answers.clear(),
        db.sessions.clear(),
        db.stars.clear(),
        db.focus.clear(),
        db.ignored.clear(),
      ])
    })
  }
}

export const allTopicIds = topics.map((t) => t.id)
