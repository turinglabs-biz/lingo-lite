import type { Direction, DirectionCard } from '../domain/types.ts'
import type { LessonState } from './plan.ts'

// What is due, what may be asked next to it, and what to do next (R07). No storage and no screen: Home, the finish
// screen, planning and scripts/recall-sim.mjs all use these same rules, so a count is never a promise the queue breaks.

const HOUR_MS = 3_600_000
/** Candidate delays after the first correct Speak Grade. They only say how early a Direction can first be asked. */
export const UNLOCK_MS: Record<Exclude<Direction, 'speak'>, number> = { listen: 24 * HOUR_MS, see: 72 * HOUR_MS }
/** A standalone recall lesson. Fewer questions than this is a short review, which earns no daily credit. */
export const MIN_RECALL = 6
export const MAX_RECALL = 10
/**
 * The queue is oldest first, and Focus phrases are treated as this much older. So Focus comes sooner, but a phrase is only
 * ever overtaken by what falls due within this time after it: nothing can wait forever.
 */
export const FOCUS_HEAD_START_MS = 48 * HOUR_MS
/** A phrase answered less than this ago is still on the learner's mind, so it is no use as extra practice. */
export const EXTRA_REST_MS = HOUR_MS
/** ts-fsrs State.Review: the card has left its first learning steps, which takes a correct answer. */
const REVIEW_STATE = 2

export interface Phrase {
  id: string
  topic: string
  heard?: boolean
}

export interface QueueInput {
  cards: readonly DirectionCard[]
  /** Phrases that may be reviewed: published, not withheld. */
  phrases: readonly Phrase[]
  focus?: ReadonlySet<string>
  now: number
  /** Whether a recording can be played and heard now: not in Quiet, and only in a language with recordings. */
  sound: boolean
  /** Whether a phrase has an Illustration. Without one there is no See question. */
  drawn: (id: string) => boolean
}

export interface Queue {
  /** Due and possible now, in the order they are asked. */
  due: DirectionCard[]
  /** Due Listen reviews that need sound. They stay due. */
  deferred: DirectionCard[]
  /** Recalled before and not due yet, longest unseen first: extra practice. */
  extra: DirectionCard[]
}

/** A Direction may be graded once it has unlocked, and after that whenever it is asked, before its due date too. */
export const isEligible = (card: DirectionCard | undefined, now: number) => !!card && (card.reps > 0 || card.due <= now)

export function buildQueue({ cards, phrases, focus = new Set(), now, sound, drawn }: QueueInput): Queue {
  const byId = new Map(phrases.map((p) => [p.id, p]))
  const possible = cards.filter((c) => {
    const phrase = byId.get(c.expressionId)
    if (!phrase) return false
    if (phrase.heard) return c.direction === 'listen'
    return c.direction !== 'see' || drawn(c.expressionId)
  })
  // Listen is unlocked by the first correct Speak answer. A Heard phrase has only Listen, so its own card must say it.
  const recalled = new Set(possible.filter((c) => (byId.get(c.expressionId)!.heard ? c.state === REVIEW_STATE : c.direction !== 'speak')).map((c) => c.expressionId))
  // The rest is the phrase's: an answer in one Direction is just as fresh for the others.
  const rested = new Map<string, number>()
  for (const c of cards) rested.set(c.expressionId, Math.max(rested.get(c.expressionId) ?? 0, c.lastReview ?? 0))
  const audible = (c: DirectionCard) => sound || c.direction !== 'listen'
  const age = (c: DirectionCard) => c.due - (focus.has(c.expressionId) ? FOCUS_HEAD_START_MS : 0)
  const dueNow = possible.filter((c) => c.due <= now).sort((a, b) => age(a) - age(b) || a.key.localeCompare(b.key))
  return {
    due: dueNow.filter(audible),
    deferred: dueNow.filter((c) => !audible(c)),
    extra: possible
      .filter((c) => c.due > now && c.reps > 0 && recalled.has(c.expressionId) && audible(c) && rested.get(c.expressionId)! <= now - EXTRA_REST_MS)
      .sort((a, b) => (a.lastReview ?? 0) - (b.lastReview ?? 0) || a.key.localeCompare(b.key)),
  }
}

/**
 * The first `n` cards that don't give each other away: one question per phrase, and none on a phrase that shares its
 * Illustration. `used` collects what the attempt already asks or teaches.
 */
export function pick(cards: readonly DirectionCard[], n: number, siblings: (id: string) => readonly string[], used = new Set<string>()): DirectionCard[] {
  const out: DirectionCard[] = []
  for (const card of cards) {
    if (out.length >= n) break
    if (used.has(card.expressionId)) continue
    out.push(card)
    for (const id of [card.expressionId, ...siblings(card.expressionId)]) used.add(id)
  }
  return out
}

export interface RecallOffer {
  /** `recall` is a full lesson and can earn the daily credit, `short` can't. */
  kind: 'recall' | 'short'
  due: DirectionCard[]
  extra: DirectionCard[]
}

/**
 * The recall that can be started now. Due work first, topped up to six with extra practice. If that isn't possible, the
 * due questions alone: nothing is padded, repeated or taught to make up the number.
 */
export function recallOffer(queue: Queue, siblings: (id: string) => readonly string[]): RecallOffer | undefined {
  const used = new Set<string>()
  const due = pick(queue.due, MAX_RECALL, siblings, used)
  const extra = pick(queue.extra, MIN_RECALL - due.length, siblings, used)
  if (due.length + extra.length >= MIN_RECALL) return { kind: 'recall', due, extra }
  if (due.length) return { kind: 'short', due, extra: [] }
  return extra.length ? { kind: 'short', due, extra } : undefined
}

export type Recommendation =
  | { kind: 'resume' }
  | { kind: 'retest' | 'lesson' | 'detour'; lessonId: string }
  | { kind: 'recall' }
  /** Nothing is due. `optional`: learned phrases can still be practised. */
  | { kind: 'caught-up'; optional: boolean }

/**
 * The one thing to do next, the same on Home and after a lesson. `blocked` is a next lesson that can't be shown now: it
 * keeps its place, the lessons after it stay locked, and reviews are offered meanwhile.
 */
export function recommend({ open, path, offer, recalledFor }: {
  open: boolean
  path: readonly { id: string; state: LessonState; ready: boolean }[]
  offer?: RecallOffer
  recalledFor?: ReadonlySet<string>
}): { next: Recommendation; blocked?: string } {
  if (open) return { next: { kind: 'resume' } }
  const lesson = path.find((l) => l.state === 'retry' || l.state === 'available')
  if (lesson?.ready) {
    if (lesson.state === 'retry') return { next: { kind: 'retest', lessonId: lesson.id } }
    const detour = (offer?.due.length ?? 0) >= MIN_RECALL && !recalledFor?.has(lesson.id)
    return { next: { kind: detour ? 'detour' : 'lesson', lessonId: lesson.id } }
  }
  const next: Recommendation = offer?.due.length ? { kind: 'recall' } : { kind: 'caught-up', optional: !!offer }
  return { next, ...(lesson ? { blocked: lesson.id } : {}) }
}
