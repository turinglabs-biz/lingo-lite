import { choiceOptions, shuffle } from '../domain/choices.ts'
import { LEARNED_STABILITY_DAYS } from '../domain/scheduler.ts'
import type { Direction, DirectionCard, Grade } from '../domain/types.ts'
import { asQuestion, drawn, expression, phrasesIn, siblings, type LessonMap, type Mode, type Question } from './lesson.ts'
import { buildQueue, MIN_RECALL, pick, type Phrase, type RecallOffer } from './queue.ts'

// The rules of one lesson attempt, with no screen or storage: what is asked, how it is scored and what may grade a
// review (spec: "Starting, answering and finishing"). A plan is made once and saved. During its run only an unanswered
// question whose content is no longer allowed can change (settle).

export const MIN_SCORED = 6
export const MAX_CHALLENGES = 10
export const MAX_REVIEWS = 3
export const MAX_NEW = 3

/**
 * `skipped`: a review whose content is no longer allowed. It is outside the score, so the lesson goes on without it.
 * `extra`: practice of a phrase that isn't due. It never counts as due work done.
 */
export type Challenge = Question & { skipped?: true; extra?: true }

/** `recall` is a full lesson of reviews, `short` one with too few for the daily credit. Neither passes a lesson. */
export type RecallKind = 'recall' | 'short'

/** What an attempt at reviews has in place of a lesson. No lesson may use it (check.ts). */
export const RECALL = 'recall'

/** What the learner may say about a self-rated review. */
export const RATINGS = { recalled: 'recalled', helped: 'helped' } as const

export interface Plan {
  /** Missing for a path lesson. */
  kind?: RecallKind
  lessonId: string
  formId: string
  /** The published commit the lesson was checked against. */
  revision: string
  teach: string[]
  /** Opening due reviews first (outside the score), then the scored checks. */
  challenges: Challenge[]
}

export interface Response {
  picked: string
  correct: boolean
  /** Help was open before answering, so the app can't rule out that the answer was seen. */
  assisted: boolean
  mode: Mode
}

/** What already happened on an unanswered question. Each is only ever added, so a restart can't undo one. */
export interface Marks {
  /** Help or other phrases were opened, so the answer may have been seen. */
  assisted?: true
  /** The learner thought or said it, and the options were shown. */
  thought?: true
  /** The recording reached its end. */
  heard?: true
  /** A listening question's Korean was shown. It can never be a listening result again. */
  written?: true
}

export const isScored = (c: Challenge) => c.kind !== 'review'

export type Step = { teach: string } | { challenge: number }

/** An attempt in order: due reviews, the new Expressions, the scored checks. A run saves its place as an index here. */
export function stepsOf({ teach, challenges }: Plan): Step[] {
  const numbered = challenges.map((c, challenge) => ({ c, challenge }))
  return [
    ...numbered.filter(({ c }) => !isScored(c)).map(({ challenge }) => ({ challenge })),
    ...teach.map((id) => ({ teach: id })),
    ...numbered.filter(({ c }) => isScored(c)).map(({ challenge }) => ({ challenge })),
  ]
}

const allowedIn = (c: Challenge, allowed: ReadonlySet<string>) => c.options.includes(c.target) && phrasesIn(c).every((id) => allowed.has(id))

/**
 * Checks the saved step against what is published now, before it is shown. An unanswered check is replaced by the same
 * skill's check from another approved form: it has the same answer in the same place, so nothing around it gives it away.
 * `blocked`: there is none. `hidden`: it was answered, but may not be shown again.
 */
export function settle(plan: Plan, at: number, answered: { has(index: number): boolean }, map: LessonMap | undefined, allowed: ReadonlySet<string>): { plan: Plan; at: number; content: 'ok' | 'blocked' | 'hidden' } {
  const steps = stepsOf(plan)
  const step = steps[at]
  // A lesson that is no longer published can't be explained or checked, so nothing more of it is shown.
  const gone = !map && !plan.kind
  if ('teach' in step) return { plan, at, content: allowed.has(step.teach) && !gone ? 'ok' : 'blocked' }
  const c = plan.challenges[step.challenge]
  if (c.skipped) return { plan, at, content: 'hidden' }
  if (allowedIn(c, allowed) && (!gone || !isScored(c))) return { plan, at, content: 'ok' }
  if (answered.has(step.challenge)) return { plan, at, content: 'hidden' }
  const replaced = (by: Challenge): Plan => ({ ...plan, challenges: plan.challenges.map((old, i) => (i === step.challenge ? by : old)) })
  if (!isScored(c)) {
    const without = replaced({ ...c, skipped: true })
    // In a lesson the checks still follow. The last of a set of reviews has nothing after it but the result.
    return at + 1 < steps.length ? settle(without, at + 1, answered, map, allowed) : { plan: without, at, content: 'hidden' }
  }
  const spare = (map?.forms ?? [])
    .filter((f) => f.id !== plan.formId)
    .flatMap((f) => f.checks.filter((check) => check.slot === c.slot))
    .map((check) => asQuestion(map!, check))
    .find((q) => allowedIn(q, allowed))
  return spare ? { plan: replaced(spare), at, content: 'ok' } : { plan, at, content: 'blocked' }
}

export const reviewRoom = (scored: number) => Math.max(0, Math.min(MAX_REVIEWS, MAX_CHALLENGES - scored))

export type LessonState = 'locked' | 'available' | 'retry' | 'passed'

/**
 * The path's lessons in order. A pass is never lost. Of the rest only the first is open: the others are locked until
 * every lesson before them is passed.
 */
export function pathStates(ids: readonly string[], finishes: readonly { lessonId: string; passed: boolean }[]): LessonState[] {
  let open = true
  return ids.map((id) => {
    const mine = finishes.filter((f) => f.lessonId === id)
    if (mine.some((f) => f.passed)) return 'passed'
    if (!open) return 'locked'
    open = false
    return mine.length ? 'retry' : 'available'
  })
}

/**
 * The form for a new attempt: the one after the form last answered, never the form last finished. So forms rotate without
 * running out, and leaving an attempt half done doesn't bring back the questions just seen.
 */
export function nextForm(formIds: readonly string[], lastAnswered?: string, lastFinished?: string): string {
  if (!lastAnswered) return formIds[0]
  const from = formIds.indexOf(lastAnswered)
  const rotated = formIds.map((_, i) => formIds[(from + 1 + i) % formIds.length])
  return rotated.find((id) => id !== lastFinished) ?? formIds[0]
}

export interface Miss {
  target: string
  checks: { kind: Challenge['kind']; mode: Mode; assisted: boolean }[]
}

/** The Expressions behind the scored checks that earned nothing, to explain before a retry. */
export function missesOf(plan: Plan, responses: ReadonlyMap<number, Response>): Miss[] {
  const misses = new Map<string, Miss>()
  plan.challenges.forEach((c, i) => {
    const r = responses.get(i)
    if (!isScored(c) || !r || (r.correct && !r.assisted)) return
    const miss = misses.get(c.target) ?? { target: c.target, checks: [] }
    miss.checks.push({ kind: c.kind, mode: r.mode, assisted: r.assisted })
    misses.set(c.target, miss)
  })
  return [...misses.values()]
}

const ASK: Record<Direction, { scene: (id: string) => string; ask: string }> = {
  speak: { scene: (id) => expression(id).english, ask: 'How do you say this?' },
  listen: { scene: () => 'A phrase you’ve learned.', ask: 'What does it mean?' },
  see: { scene: () => 'Look at the picture.', ask: 'What do you say?' },
}

/**
 * A due card as a question. `avoid` are phrases this attempt teaches or tests, which its options must not show first.
 * `selfRate`: a phrase remembered for a week or more may be rated by the learner instead of picked from options.
 */
export function reviewOf(card: DirectionCard, { phrases, known, avoid = new Set(), random = Math.random, selfRate = false }: {
  phrases: readonly Phrase[]
  /** Phrases already introduced. They make better wrong options than ones never seen. */
  known: Set<string>
  avoid?: ReadonlySet<string>
  random?: () => number
  selfRate?: boolean
}): Challenge {
  const { expressionId: target, direction } = card
  const { scene, ask } = ASK[direction]
  const english = (id: string) => expression(id).english
  const rated = selfRate && direction === 'speak' && card.stability >= LEARNED_STABILITY_DAYS
  const options = () => {
    const candidates = phrases.filter((p) => !avoid.has(p.id) && (direction === 'listen' || !p.heard))
    const alsoRight = candidates.filter((p) => p.id !== target && english(p.id) === english(target)).map((p) => p.id)
    return choiceOptions(phrases.find((p) => p.id === target)!, candidates, new Set([...siblings(target), ...alsoRight]), known, random)
  }
  return {
    kind: 'review', direction, target, scene: scene(target), ask,
    optionsAs: direction === 'listen' ? 'english' : 'korean',
    options: rated ? [target] : options(),
    ...(rated ? { selfRated: true as const } : {}),
  }
}

const knownOf = (cards: readonly DirectionCard[]) => new Set(cards.map((c) => c.expressionId))

/** An attempt at the reviews on offer: due ones first, then the extra practice that makes up a full lesson. */
export function planRecall({ due, extra, kind }: RecallOffer, { cards, phrases, random }: { cards: readonly DirectionCard[]; phrases: readonly Phrase[]; random?: () => number }): Plan {
  const ask = (card: DirectionCard) => reviewOf(card, { phrases, known: knownOf(cards), random, selfRate: kind === 'recall' })
  return {
    kind, lessonId: RECALL, formId: '', revision: '', teach: [],
    challenges: [...due.map(ask), ...extra.map((card): Challenge => ({ ...ask(card), extra: true }))],
  }
}

export function planLesson({ map, formId = 'primary', cards = [], learnable = [], focus, sound = false, now, random = Math.random, teaching = true, reshuffle = false }: {
  map: LessonMap
  formId?: string
  /** Only until the lesson has been finished once. After that, misses are explained before the attempt instead. */
  teaching?: boolean
  /** For a form met before: the same choices in a new order. */
  reshuffle?: boolean
  cards?: DirectionCard[]
  /** Expressions that may be reviewed: published, not withheld. */
  learnable?: readonly Phrase[]
  focus?: ReadonlySet<string>
  /** Whether Listen reviews can be asked now (QueueInput). */
  sound?: boolean
  now: number
  random?: () => number
}): Plan {
  const form = map.forms.find((f) => f.id === formId)
  if (!form) throw new Error(`Unknown form ${formId}`)
  const scored = form.checks.length
  if (scored < MIN_SCORED || scored > MAX_CHALLENGES) throw new Error(`A lesson needs ${MIN_SCORED}–${MAX_CHALLENGES} scored checks, not ${scored}`)
  const lessons = map.teach.map((t) => t.expressionId)
  if (lessons.length > MAX_NEW) throw new Error(`A lesson teaches at most ${MAX_NEW} new Expressions`)

  // A review never gives away what the lesson teaches or tests.
  const avoid = new Set(needs(map).flatMap((id) => [id, ...siblings(id)]))
  const { due } = buildQueue({ cards, phrases: learnable, focus, now, sound, drawn })
  const reviews = pick(due, reviewRoom(scored), siblings, new Set(avoid)).map((c) => reviewOf(c, { phrases: learnable, known: knownOf(cards), avoid, random }))

  const checks = form.checks.map((check) => asQuestion(map, check)).map((q) => (reshuffle ? { ...q, options: shuffle(q.options, random) } : q))
  return { lessonId: map.id, formId, revision: map.publishedCommit, teach: teaching ? lessons : [], challenges: [...reviews, ...checks] }
}

/** 80%, compared in whole numbers so rounding can never pass a lesson. */
export const passes = (correct: number, total: number) => total > 0 && correct * 5 >= total * 4
export const neededToPass = (total: number) => Math.ceil((total * 4) / 5)

/** Every phrase the lesson teaches, tests or has answered. */
const needs = (map: LessonMap) => [...map.teach.map((t) => t.expressionId), ...Object.values(map.slots).flatMap((s) => (s.cue ? [s.target, s.cue] : [s.target]))]

/** Whether all of them may be shown. If not, the lesson waits and reviews are offered instead. */
export const isReady = (map: LessonMap, allowed: ReadonlySet<string>) => needs(map).every((id) => allowed.has(id))

/**
 * First answers to the scored checks only. An assisted one stays in the total and earns nothing. A set of reviews has no
 * checks: its total is every review asked, a self-rated one is never among the correct, and it never passes anything.
 */
export function scoreOf(plan: Plan, responses: ReadonlyMap<number, Response>) {
  let correct = 0
  let total = 0
  let answered = 0
  plan.challenges.forEach((c, i) => {
    const r = responses.get(i)
    if (r || c.skipped) answered++
    if (plan.kind ? c.skipped : !isScored(c)) return
    total++
    if (r?.correct && !r.assisted && !c.selfRated) correct++
  })
  return { correct, total, complete: answered === plan.challenges.length, passed: !plan.kind && passes(correct, total) }
}

/** What a finished attempt counts as. A recall lesson that lost questions on the way is no longer a full one. */
export const finishedAs = (plan: Plan, total: number): RecallKind | undefined => (plan.kind === 'recall' && total < MIN_RECALL ? 'short' : plan.kind)

/**
 * The one Grade an answer may give (spec evidence table). Speak needs thinking or saying it first. Listen needs the
 * recording, See the Illustration, and both need the Direction to be unlocked when it is answered: a Heard Expression's
 * Listen is from introduction. Everything else, and anything assisted, grades nothing, then or later.
 */
export function gradeFrom(
  c: Pick<Challenge, 'kind' | 'direction'>,
  r: Pick<Response, 'correct' | 'assisted' | 'mode'>,
  { heard = false, listenUnlocked = false, seeUnlocked = false } = {},
): { direction: Direction; grade: Grade } | undefined {
  if (r.assisted) return undefined
  const grade: Grade = r.correct ? 'good' : 'missed'
  const direction = c.kind === 'recall' ? 'speak' : c.kind === 'listening' ? 'listen' : c.kind === 'review' ? (c.direction ?? 'speak') : undefined
  if (direction === 'speak' && !heard) return { direction, grade }
  if (direction === 'listen' && r.mode === 'sound' && (heard || listenUnlocked)) return { direction, grade }
  if (direction === 'see' && !heard && seeUnlocked) return { direction, grade }
  return undefined
}

/** The civil date on this device, YYYY-MM-DD. */
export function localDate(at: Date): string {
  const two = (n: number) => String(n).padStart(2, '0')
  return `${at.getFullYear()}-${two(at.getMonth() + 1)}-${two(at.getDate())}`
}
