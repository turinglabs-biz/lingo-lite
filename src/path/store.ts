import Dexie, { type EntityTable } from 'dexie'
import { practiceFinished, practiceStarted } from '../analytics/analytics.ts'
import { assertCurrentStudy, guardProgressWrites, studyGeneration } from '../cutover/reset.ts'
import { db as current } from '../db.ts'
import { learnedDirection } from '../domain/directions.ts'
import { cardKey, gradeCard, newDirectionCard } from '../domain/scheduler.ts'
import type { DirectionCard, Introduction } from '../domain/types.ts'
import { activePackId } from '../packs/active.ts'
import { packName } from '../packs/registry.ts'
import { stored } from '../preview.ts'
import { isQuiet } from '../quiet.ts'
import { referenceOpen } from '../reference.ts'
import { completesPath, newAwards, type Award, type Completion } from './awards.ts'
import type { DayStatus, StreakSummary } from './calendar.ts'
import { drawn, EDITION, expression, lessonMap, PATH, reviewCatalog, showable, siblings, type LessonMap, type Mode } from './lesson.ts'
import { finishedAs, gradeFrom, isReady, localDate, missesOf, nextForm, pathStates, planLesson, planRecall, RATINGS, scoreOf, settle, stepsOf, type LessonState, type Marks, type Miss, type Plan, type RecallKind, type Response } from './plan.ts'
import { buildQueue, isEligible, recallOffer, recommend, UNLOCK_MS, type Queue, type RecallOffer, type Recommendation } from './queue.ts'
import { calendarDays, DAYS_PER_FREEZE, settleDays, streakSummary, type JournalEntry, type Practice, type SettledDay, type StreakState } from './streak.ts'

// New-epoch storage (names proved in R01A; the preview uses its own, src/preview.ts). The learning loop writes only here.
// From the current Progress database it only reads Focus. R12 owns the launch transition, so nothing here deletes, fences
// or marks an epoch Ready.

export const EPOCH = 'learning-loop-v1'
/** Each language keeps its own attempts, so one can be paused in each. */
const PACK = activePackId()

export interface Run {
  id: string
  epoch: string
  startedAt: number
  plan: Plan
  /** Where the learner is (stepsOf). Attempts saved before R05 have none and can't be resumed. */
  at?: number
  /** What already happened on each question, by its index. Only ever added to. */
  marks?: Record<number, Marks>
  /** Ended by the learner: no score or credit. Its answers still count for review scheduling. */
  discarded?: true
  /** The new path lesson this recommended recall comes before. Voluntary reviews have none. */
  recallBefore?: string
}

interface StoredResponse extends Response {
  /** `${runId}:${index}`: one first answer per challenge, whoever saves it first. */
  key: string
  runId: string
  index: number
  at: number
}

export interface Finish {
  runId: string
  epoch: string
  resetGeneration?: number
  pack: string
  lessonId: string
  /** The date on this device when the lesson was finished. Never recalculated. */
  date: string
  at: number
  timeZone?: string
  /** Local time minus UTC, in minutes. */
  offset: number
  correct: number
  total: number
  passed: boolean
  /** Missing for a path lesson. A `short` review earns no daily credit. */
  kind?: RecallKind
  recallBefore?: string
  /** This pass left none of a whole published path unpassed. Kept here, so no crash or later lesson can lose it. */
  completes?: Completion
}

/** One settled date, shared by every pack: practised, or protected by a freeze or a skipped date (streak.ts). */
export interface Day extends Omit<SettledDay, 'status'> {
  /** `${epoch}:${date}` */
  key: string
  epoch: string
  /** Missing on a day credited before R08, until it is settled again below. */
  status?: SettledDay['status']
  /** The first finish credited for this date. */
  finish?: string
  celebrated: boolean
}

/** An achievement, kept for good. `celebrated` once a result has shown it. */
type StoredAward = Award & { key: string; epoch: string; celebrated: boolean }

/** An attempt as it is saved now. Everything the lesson screen shows comes from this. */
export interface Attempt {
  run: Run
  /** The saved place. */
  at: number
  responses: ReadonlyMap<number, Response>
  finish?: Finish
  /** Whether the current step may be shown (settle). */
  content: 'ok' | 'blocked' | 'hidden'
  /** The current question's marks. */
  marks: Marks
}

/** The attempt was discarded, here or in another tab. */
export class AttemptGone extends Error {
  override name = 'AttemptGone'
}
export const isGone = (err: unknown) => (err as Error | undefined)?.name === 'AttemptGone'

type LoopDb = Dexie & {
  runs: EntityTable<Run, 'id'>
  responses: EntityTable<StoredResponse, 'key'>
  finishes: EntityTable<Finish, 'runId'>
  introductions: EntityTable<Introduction, 'expressionId'>
  cards: EntityTable<DirectionCard, 'key'>
}
type SharedDb = Dexie & {
  days: EntityTable<Day, 'key'>
  /** Finishes already counted, so recovery can run any number of times. */
  counted: EntityTable<{ key: string; date: string }, 'key'>
  /** Streak, freezes and how far dates are settled. One row per epoch. */
  state: EntityTable<StreakState & { epoch: string }, 'epoch'>
  /** What was applied, in the order it was: practice, grants, spends, returns. Only ever added to. */
  journal: EntityTable<JournalEntry & { seq: number; epoch: string; at: number }, 'seq'>
  /** Achievements (awards.ts). Only ever added to. The reset in R12 has to clear this table too. */
  awards: EntityTable<StoredAward, 'key'>
}

// Strict: a save is on the disk before the screen moves on, so a phone that dies can't take back what was shown.
const DURABLE = { chromeTransactionDurability: 'strict' } as const

/** Every language's own database is called this and its id. */
const LOOPS = stored('lingo-lite-loop.')
function openLoop(name: string): LoopDb {
  const db = new Dexie(name, DURABLE) as LoopDb
  db.version(1).stores({ runs: 'id', responses: 'key, runId', finishes: 'runId, lessonId', introductions: 'expressionId', cards: 'key, due' })
  if (typeof __R12_ENABLED__ !== 'undefined' && __R12_ENABLED__) guardProgressWrites(db)
  return db
}
export const loopDb = openLoop(LOOPS + PACK)

export const sharedDb = new Dexie(stored('lingo-lite-loop'), DURABLE) as SharedDb
sharedDb.version(1).stores({ days: 'key', counted: 'key' })
sharedDb.version(2).stores({ state: 'epoch', journal: '++seq' })
sharedDb.version(3).stores({ awards: 'key' })
if (typeof __R12_ENABLED__ !== 'undefined' && __R12_ENABLED__) guardProgressWrites(sharedDb)

const finishKey = (f: Pick<Finish, 'epoch' | 'pack' | 'runId'>) => `${f.epoch}:${f.pack}:${f.runId}`
const dayKey = (date: string) => `${EPOCH}:${date}`
const responseKey = (runId: string, index: number) => `${runId}:${index}`

// ---------- Marks ----------

const withMarks = (run: Run, index: number, marks: Marks): Run => ({ ...run, marks: { ...run.marks, [index]: { ...run.marks?.[index], ...marks } } })

/**
 * Saves what is about to happen on an unanswered question. The caller shows it only once this has succeeded, so closing
 * the app right after can't make the question look untouched. If it fails, nothing may be shown.
 */
export async function mark(runId: string, index: number, marks: Marks) {
  await loopDb.transaction('rw', [loopDb.runs, loopDb.responses], async () => {
    const run = await loopDb.runs.get(runId)
    if (!run || run.discarded) throw new AttemptGone()
    if (!(await loopDb.responses.get(responseKey(runId, index)))) await loopDb.runs.put(withMarks(run, index, marks))
  })
}

/**
 * Help or other phrases are about to appear. The open attempt's current question, if unanswered, can't be independent
 * now. Fails if that can't be saved or the attempt can't be read, and then they must not appear (src/reference.ts).
 */
export async function markReference() {
  const open = await findOpen()
  if (!open) return
  const step = stepsOf(open.run.plan)[open.run.at!]
  if (!('challenge' in step) || open.responses.has(step.challenge) || open.run.marks?.[step.challenge]?.assisted) return
  try {
    await mark(open.run.id, step.challenge, { assisted: true })
  } catch (err) {
    // Discarded meanwhile: nothing is waiting any more.
    if (!isGone(err)) throw err
  }
}

// ---------- Attempts ----------

const attemptTables = [loopDb.runs, loopDb.responses, loopDb.finishes]
const planningTables = [...attemptTables, loopDb.cards]

const responsesOf = async (runId: string): Promise<Map<number, Response>> =>
  new Map((await loopDb.responses.where('runId').equals(runId).toArray()).map((r) => [r.index, r]))

/** The attempt to resume, if any: started, not finished and not discarded. */
export async function findOpen(): Promise<{ run: Run; responses: Map<number, Response> } | undefined> {
  return loopDb.transaction('r', attemptTables, async () => {
    const runs = (await loopDb.runs.toArray()).filter((r) => r.at !== undefined && !r.discarded).sort((a, b) => b.startedAt - a.startedAt)
    for (const run of runs) if (!(await loopDb.finishes.get(run.id))) return { run, responses: await responsesOf(run.id) }
    return undefined
  })
}

/** Reads an attempt inside a transaction, first saving any change its content needs before it may be shown. */
async function read(runId: string): Promise<Attempt> {
  const run = await loopDb.runs.get(runId)
  if (!run || run.discarded || run.at === undefined) throw new AttemptGone()
  const responses = await responsesOf(runId)
  const finish = await loopDb.finishes.get(runId)
  if (finish) return { run, at: run.at, responses, finish, content: 'ok', marks: {} }
  const { plan, at, content } = settle(run.plan, run.at, responses, lessonMap(run.plan.lessonId), showable)
  const step = stepsOf(plan)[at]
  const index = 'challenge' in step ? step.challenge : undefined
  let settled: Run = { ...run, plan, at }
  // Phrases already on screen, here or in another tab, cover a question that only arrives now.
  const assisted = index !== undefined && !responses.has(index) && !run.marks?.[index]?.assisted && referenceOpen()
  if (assisted) settled = withMarks(settled, index, { assisted })
  if (plan !== run.plan || at !== run.at || assisted) await loopDb.runs.put(settled)
  return { run: settled, at, responses, content, marks: (index !== undefined && settled.marks?.[index]) || {} }
}

/** An attempt exactly as it was left. */
export const openAttempt = async (runId: string): Promise<Attempt> => loopDb.transaction('rw', attemptTables, () => read(runId))

/**
 * Before another language opens (src/packs/switch.ts): waits for saves still running, then writes the open attempt's
 * place once more. If that fails, nothing here can be trusted to be paused, and the language must not change.
 */
export async function holdPlace() {
  await loopDb.transaction('rw', attemptTables, async () => {
    const open = await findOpen()
    if (open) await loopDb.runs.put(open.run)
  })
}

// ---------- What is due ----------

/** Focus is a setting of the app's own Progress, so it is read before a transaction here and never inside one. */
const focusNow = async () => new Set((await current.focus.toArray()).map((f) => f.expressionId))

const queueOf = (cards: DirectionCard[], focus: ReadonlySet<string>, now: number, only?: 'focus') =>
  buildQueue({ cards: only ? cards.filter((c) => focus.has(c.expressionId)) : cards, phrases: reviewCatalog, focus, now, sound: !isQuiet(), drawn })

/** What there is to review and what comes next, from what is saved. Home and the result both show exactly this. */
export interface Outlook {
  open: Awaited<ReturnType<typeof findOpen>>
  finishes: Finish[]
  queue: Queue
  offer?: RecallOffer
  /** The same for Focus phrases alone. */
  focus?: RecallOffer
  states: LessonState[]
  next: Recommendation
  /** The next lesson, when it can't be shown now. */
  blocked?: string
}

export async function outlook(now = Date.now()): Promise<Outlook> {
  const focus = await focusNow()
  return loopDb.transaction('r', planningTables, async () => {
    const [cards, finishes, open] = await Promise.all([loopDb.cards.toArray(), allFinishes(), findOpen()])
    return { ...recommendation(cards, focus, now, finishes, open), open, finishes, focus: recallOffer(queueOf(cards, focus, now, 'focus'), siblings) }
  })
}

function recommendation(cards: DirectionCard[], focus: ReadonlySet<string>, now: number, finishes: Finish[], open: Outlook['open']) {
  const queue = queueOf(cards, focus, now)
  const offer = recallOffer(queue, siblings)
  const states = pathStates(PATH.map((l) => l.id), finishes)
  const path = PATH.map((l, i) => ({ id: l.id, state: states[i], ready: isReady(l, showable) }))
  const recalledFor = new Set(finishes.flatMap((f) => f.recallBefore ? [f.recallBefore] : []))
  return { queue, offer, states, ...recommend({ open: !!open, path, offer, recalledFor }) }
}

async function saveRun(plan: Plan, now: number, recallBefore?: string): Promise<Run> {
  const run: Run = { id: crypto.randomUUID(), epoch: EPOCH, startedAt: now, plan, at: 0, ...(recallBefore ? { recallBefore } : {}) }
  await loopDb.runs.add(run)
  // Only once it is really saved (ADR 0012). Every caller saves inside a transaction.
  Dexie.currentTransaction?.on('complete', () => practiceStarted(plan.kind ? 'review' : 'lesson'))
  return run
}

export type ContinueStart = Attempt | { retry: Finish } | undefined

/** Recheck the recommendation and claim its attempt in the same pack transaction. */
export async function startContinue(reviewedRunId?: string): Promise<ContinueStart> {
  const focus = await focusNow()
  return loopDb.transaction('rw', planningTables, async () => {
    const open = await findOpen()
    if (open) return read(open.run.id)
    const [cards, finishes] = await Promise.all([loopDb.cards.toArray(), allFinishes()])
    const now = Date.now()
    const { next, offer } = recommendation(cards, focus, now, finishes, open)
    if (next.kind === 'retest') {
      const last = finishes.filter((f) => f.lessonId === next.lessonId).at(-1)!
      if (last.runId !== reviewedRunId) return { retry: last }
    }
    if ((next.kind === 'recall' || next.kind === 'detour') && offer) {
      const run = await saveRun(planRecall(offer, { cards, phrases: reviewCatalog }), now, next.kind === 'detour' ? next.lessonId : undefined)
      return read(run.id)
    }
    if (next.kind === 'lesson' || next.kind === 'retest') {
      const run = await saveLesson(lessonMap(next.lessonId)!, finishes, cards, focus, now)
      return read(run.id)
    }
    return undefined
  })
}

/** Starts a set of reviews from what is due now, or resumes the open attempt. The plan is saved before it is shown. */
export async function startRecall(only?: 'focus', now = Date.now()): Promise<Attempt> {
  const focus = await focusNow()
  const { id } = await loopDb.transaction('rw', planningTables, async () => {
    const open = await findOpen()
    if (open) return open.run
    const cards = await loopDb.cards.toArray()
    const offer = recallOffer(queueOf(cards, focus, now, only), siblings)
    if (!offer) throw new Error('There is nothing to review')
    return saveRun(planRecall(offer, { cards, phrases: reviewCatalog }), now)
  })
  return openAttempt(id)
}

/** What an attempt's reviews came to. What the app checked and what the learner rated are counted apart. */
export interface Cleared {
  checked: number
  correct: number
  rated: number
  recalled: number
  /** Asked because they were due, and of those, no longer due. Extra practice is never counted as due work done. */
  due: number
  cleared: number
  extra: number
}

export async function clearedIn(runId: string, now = Date.now()): Promise<Cleared> {
  const run = await loopDb.runs.get(runId)
  if (!run) throw new Error('Unknown run')
  const responses = await responsesOf(runId)
  const reviews = run.plan.challenges
    .map((c, i) => ({ ...c, right: !!responses.get(i)?.correct && !responses.get(i)?.assisted }))
    .filter((c) => c.kind === 'review' && !c.skipped)
  const rated = reviews.filter((c) => c.selfRated)
  const due = reviews.filter((c) => !c.extra)
  const cards = await loopDb.cards.bulkGet(due.map((c) => cardKey(c.target, c.direction ?? 'speak')))
  return {
    checked: reviews.length - rated.length,
    correct: reviews.filter((c) => c.right && !c.selfRated).length,
    rated: rated.length,
    recalled: rated.filter((c) => c.right).length,
    due: due.length,
    cleared: cards.filter((c) => c && c.due > now).length,
    extra: reviews.length - due.length,
  }
}

/**
 * Plans an attempt at an unlocked lesson and saves the plan before anything is shown. A locked lesson is refused here.
 * Only one attempt is open at a time: while one is, two taps or two tabs all get that one.
 */
export async function startRun(lessonId = PATH[0].id, now = Date.now()): Promise<Run> {
  const focus = await focusNow()
  return loopDb.transaction('rw', planningTables, async () => {
    const open = await findOpen()
    if (open) return open.run
    const finishes = await loopDb.finishes.toArray()
    const ids = PATH.map((l) => l.id)
    const map = PATH[ids.indexOf(lessonId)]
    if (!map || pathStates(ids, finishes)[ids.indexOf(lessonId)] === 'locked') throw new Error('This lesson is locked')
    return saveLesson(map, finishes, await loopDb.cards.toArray(), focus, now)
  })
}

async function saveLesson(map: LessonMap, finishes: Finish[], cards: DirectionCard[], focus: ReadonlySet<string>, now: number) {
  const runs = new Map((await loopDb.runs.toArray()).filter((r) => r.plan.lessonId === map.id).map((r) => [r.id, r]))
  const answered = (await loopDb.responses.toArray()).filter((r) => runs.has(r.runId)).sort((a, b) => a.at - b.at)
  const finished = finishes.filter((f) => f.lessonId === map.id).sort((a, b) => a.at - b.at)
  const formOf = (runId?: string) => (runId ? runs.get(runId)?.plan.formId : undefined)
  const formId = nextForm(map.forms.map((f) => f.id), formOf(answered.at(-1)?.runId), formOf(finished.at(-1)?.runId))
  return saveRun(planLesson({
    map,
    formId,
    teaching: !finished.length,
    reshuffle: answered.some((r) => formOf(r.runId) === formId),
    cards,
    learnable: reviewCatalog,
    focus,
    sound: !isQuiet(),
    now,
  }), now)
}

/** Starts a lesson, or resumes the open attempt. */
export const startLesson = async (lessonId: string) => openAttempt((await startRun(lessonId)).id)

/**
 * A new Expression was shown. It can be reviewed from now on (by Speak, or Listen when it is only ever heard), but showing
 * it earns no pass, score or credit.
 */
async function introduce(expressionId: string, now: number) {
  if (await loopDb.introductions.get(expressionId)) return
  await loopDb.introductions.add({ expressionId, at: now })
  await loopDb.cards.put(newDirectionCard(expressionId, learnedDirection(expression(expressionId)), now))
}

/**
 * Moves on from the step this tab shows, saving a new Expression as introduced with it. A tab that is behind moves
 * nothing and gets the saved place instead.
 */
export async function next(runId: string, from: number, now = Date.now()): Promise<Attempt> {
  return loopDb.transaction('rw', [...attemptTables, loopDb.introductions, loopDb.cards], async () => {
    const saved = await read(runId)
    if (saved.finish || saved.at !== from) return saved
    const steps = stepsOf(saved.run.plan)
    const step = steps[from]
    if ('teach' in step) await introduce(step.teach, now)
    else if (!saved.responses.has(step.challenge)) throw new Error('This question is not answered')
    if (from === steps.length - 1) return saved
    await loopDb.runs.put({ ...saved.run, at: from + 1 })
    return read(runId)
  })
}

/** Ends an unfinished attempt with no score or credit. Every answer already given stays. */
export async function discardRun(runId: string) {
  await loopDb.transaction('rw', [loopDb.runs, loopDb.finishes], async () => {
    const run = await loopDb.runs.get(runId)
    if (run && !(await loopDb.finishes.get(runId))) await loopDb.runs.put({ ...run, discarded: true })
  })
}

/**
 * Saves the first answer to a challenge with any Grade it gives, together or not at all. A repeat, a retry or another
 * tab gets the answer that was saved first. The saved marks count whatever this tab says, so Help still counts after a
 * restart, and a question whose Korean was shown is never a listening result.
 */
export async function answer(runId: string, index: number, picked: string, { assisted, mode }: { assisted: boolean; mode: Mode }, now = Date.now()): Promise<Response> {
  const focus = await focusNow()
  return loopDb.transaction('rw', [loopDb.runs, loopDb.responses, loopDb.cards], async () => {
    const key = responseKey(runId, index)
    const saved = await loopDb.responses.get(key)
    if (saved) return saved
    const run = await loopDb.runs.get(runId)
    if (!run || run.discarded) throw new AttemptGone()
    const challenge = run.plan.challenges[index]
    const answers: readonly string[] = challenge?.selfRated ? Object.values(RATINGS) : (challenge?.options ?? [])
    if (!challenge || challenge.skipped || !answers.includes(picked)) throw new Error('Not an answer to this question')
    const marks = run.marks?.[index] ?? {}
    const response: StoredResponse = {
      key, runId, index, at: now, picked, correct: picked === (challenge.selfRated ? RATINGS.recalled : challenge.target),
      assisted: assisted || !!marks.assisted || referenceOpen(),
      mode: marks.written ? 'silent' : mode,
    }
    await loopDb.responses.add(response)
    const { target } = challenge
    const unlocked = async (direction: 'listen' | 'see') => isEligible(await loopDb.cards.get(cardKey(target, direction)), now)
    const { heard } = expression(target)
    const graded = gradeFrom(challenge, response, { heard, listenUnlocked: await unlocked('listen'), seeUnlocked: await unlocked('see') })
    if (graded) {
      const card = (await loopDb.cards.get(cardKey(target, graded.direction))) ?? newDirectionCard(target, graded.direction, now)
      await loopDb.cards.put(gradeCard(card, graded.grade, now, focus.has(target), learnedDirection({ heard })))
      // The first time it is said correctly, Listen and See join the schedule, each only after its delay.
      if (graded.direction === 'speak' && graded.grade === 'good') {
        for (const direction of ['listen', 'see'] as const) {
          if (!(await loopDb.cards.get(cardKey(target, direction)))) await loopDb.cards.add(newDirectionCard(target, direction, now + UNLOCK_MS[direction]))
        }
      }
    }
    return response
  })
}

/** Saves the finish of a fully answered run once, with the date it was finished on. */
export async function finishRun(runId: string, now = new Date()): Promise<Finish> {
  return loopDb.transaction('rw', attemptTables, async () => {
    const saved = await loopDb.finishes.get(runId)
    if (saved) return saved
    const run = await loopDb.runs.get(runId)
    if (!run || run.discarded) throw new AttemptGone()
    const { correct, total, passed, complete } = scoreOf(run.plan, await responsesOf(runId))
    if (!complete) throw new Error('The lesson is not finished')
    const kind = finishedAs(run.plan, total)
    const before = new Set((await loopDb.finishes.toArray()).filter((f) => f.passed).map((f) => f.lessonId))
    const completes = EDITION && !kind && passed && completesPath(PATH.map((l) => l.id), before, run.plan.lessonId) ? { edition: EDITION, packName: packName(PACK) } : undefined
    const made: Finish = {
      runId, epoch: run.epoch, pack: PACK, lessonId: run.plan.lessonId, correct, total, passed, ...(kind ? { kind } : {}),
      ...(run.recallBefore ? { recallBefore: run.recallBefore } : {}),
      ...(completes ? { completes } : {}),
      date: localDate(now), at: now.getTime(), offset: -now.getTimezoneOffset(),
      timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    }
    if (typeof __R12_ENABLED__ !== 'undefined' && __R12_ENABLED__) made.resetGeneration = studyGeneration()
    await loopDb.finishes.add(made)
    Dexie.currentTransaction?.on('complete', () => void practiceFinished(kind ? 'review' : 'lesson', now))
    return made
  })
}

// ---------- Practice dates, shared by every language ----------

/** Full lessons finished in any language, one that is no longer installed included. */
async function everyFinish(): Promise<Finish[]> {
  const names = (await Dexie.getDatabaseNames()).filter((name) => name.startsWith(LOOPS) && name !== loopDb.name)
  const others = await Promise.all(names.map(async (name) => {
    const db = openLoop(name)
    try {
      return await db.finishes.toArray()
    } catch (err) {
      // Its finishes are counted next time, on their own dates. They mustn't hold up this language's.
      console.warn(`${name}: couldn’t read its finishes`, err)
      return []
    } finally {
      db.close()
    }
  }))
  return [...(await loopDb.finishes.toArray()), ...others.flat()].filter((f) => f.epoch === EPOCH && f.kind !== 'short')
}

const readShared = async () => {
  const rows = await sharedDb.days.toArray()
  return { saved: await sharedDb.state.get(EPOCH), rows, days: new Map(rows.flatMap(({ date, status, freeze }) => (status ? [[date, { date, status, ...(freeze ? { freeze } : {}) }] as const] : []))) }
}

/**
 * Counts every saved finish not counted yet and settles the dates that are over (streak.ts). Safe to repeat, and from
 * several tabs: they take turns, and each starts from what the one before saved. Runs before Home or a result shows
 * anything about today, so a finish saved just before a crash is credited then. Achievements are added with it.
 */
export async function creditFinishes(clock = () => new Date()) {
  let finishes = await everyFinish()
  if (typeof __R12_ENABLED__ !== 'undefined' && __R12_ENABLED__) {
    finishes = finishes.filter((finish) => (finish.resetGeneration ?? 0) === studyGeneration())
  }
  await sharedDb.transaction('rw', [sharedDb.days, sharedDb.counted, sharedDb.state, sharedDb.journal, sharedDb.awards], async () => {
    const { saved, rows, days } = await readShared()
    const known = new Set(await sharedDb.counted.toCollection().primaryKeys())
    const waiting: Practice[] = finishes.map((f) => ({ key: finishKey(f), date: f.date, at: f.at })).filter((p) => !known.has(p.key))
    // Days credited before there were streaks are settled as practice, once.
    if (!saved) waiting.push(...rows.map((d) => ({ key: d.finish ?? '', date: d.date, at: 0 })))
    // The clock is read here and not before, so tabs that waited for each other read it in the order they settle.
    const at = clock()
    const { state, changed, reopened, counted, journal } = settleDays(saved, days, waiting, { date: localDate(at), at: at.getTime(), offset: -at.getTimezoneOffset() })

    const finishOf = new Map(journal.flatMap((e) => (e.type === 'practised' ? [[e.date, e.finish] as const] : [])))
    const celebrated = new Set(rows.filter((d) => d.celebrated).map((d) => d.date))
    await sharedDb.counted.bulkPut(counted.map(({ key, date }) => ({ key, date })))
    await sharedDb.days.bulkDelete(reopened.map(dayKey))
    await sharedDb.days.bulkPut(changed.map((day) => {
      const finish = finishOf.get(day.date)
      return { ...day, key: dayKey(day.date), epoch: EPOCH, celebrated: celebrated.has(day.date), ...(finish ? { finish } : {}) }
    }))
    await sharedDb.journal.bulkAdd(journal.map((entry) => ({ ...entry, epoch: EPOCH, at: at.getTime() })))
    await sharedDb.state.put({ ...state, epoch: EPOCH })

    const have = new Set((await sharedDb.awards.toArray()).map((a) => a.id))
    const earned = newAwards({
      days: await sharedDb.days.toArray(),
      journal: have.has('first-freeze') ? [] : await sharedDb.journal.toArray(),
      finishes: finishes.map((f) => ({ ...f, key: finishKey(f) })),
    }, have)
    await sharedDb.awards.bulkAdd(earned.map((a) => ({ ...a, key: `${EPOCH}:${a.id}`, epoch: EPOCH, celebrated: false })))
  })
}

/**
 * True for exactly one caller per credited date: that tab celebrates, every other shows the same result quietly.
 * `waiting`: the clock went backward, so this date can't be counted yet. The lesson and its result are saved all the same.
 */
export async function claimCelebration(date: string): Promise<{ celebrate: boolean; firstEver: boolean; waiting: boolean }> {
  return sharedDb.transaction('rw', sharedDb.days, sharedDb.state, async () => {
    const day = await sharedDb.days.get(dayKey(date))
    if (day?.status !== 'practised') {
      if ((await sharedDb.state.get(EPOCH))?.doubt) return { celebrate: false, firstEver: false, waiting: true }
      throw new Error('The day is not credited yet')
    }
    const firstEver = (await sharedDb.days.filter((d) => d.status === 'practised').count()) === 1
    if (day.celebrated) return { celebrate: false, firstEver, waiting: false }
    await sharedDb.days.put({ ...day, celebrated: true })
    return { celebrate: true, firstEver, waiting: false }
  })
}

/**
 * The achievements this finish earned. `fresh` for exactly one caller, which celebrates them; every other says the same
 * quietly. It is apart from the date's celebration, because a second lesson on a date can still complete a path.
 */
async function claimAwards(finish: Finish): Promise<{ awards: Award[]; fresh: boolean }> {
  if (typeof __R12_ENABLED__ !== 'undefined' && __R12_ENABLED__) {
    if ((finish.resetGeneration ?? 0) !== studyGeneration()) throw new AttemptGone()
    await assertCurrentStudy()
  }
  const awards = (await sharedDb.awards.toArray()).filter((a) => a.finish === finishKey(finish))
  const fresh = awards.filter((a) => !a.celebrated)
  await sharedDb.awards.bulkPut(fresh.map((a) => ({ ...a, celebrated: true })))
  return { awards, fresh: fresh.length > 0 }
}

/** All a result may celebrate, claimed at once: a failure uses up nothing, and two tabs never celebrate half each. */
export const claimResult = (finish: Finish) =>
  sharedDb.transaction('rw', sharedDb.days, sharedDb.state, sharedDb.awards, async () => ({
    ...(finish.kind === 'short' ? { celebrate: false, firstEver: false, waiting: false } : await claimCelebration(finish.date)),
    ...(await claimAwards(finish)),
  }))

/** What one practice day brought, to show or to show again. It is read from what was saved and claims nothing. */
export interface DayReward {
  date: string
  /** As of now, this day included. */
  streak: number
  freezes: number
  /** Practice days since the last freeze was earned. */
  toward: number
  /** The day was a seventh one: its freeze was kept, or five were held already. */
  freeze?: 'kept' | 'full'
  days: Map<string, DayStatus>
  /** What was earned for good on that date. */
  awards: Award[]
  /** The day's first finish, unless it was in another language. */
  finish?: Finish
}

/** Undefined while the date isn't counted. */
export async function dayReward(date: string, today = localDate(new Date())): Promise<DayReward | undefined> {
  const { shared, day, journal } = await sharedDb.transaction('r', sharedDb.days, sharedDb.state, sharedDb.awards, sharedDb.journal, async () => ({
    shared: await practice(today), day: await sharedDb.days.get(dayKey(date)), journal: await sharedDb.journal.toArray(),
  }))
  if (day?.status !== 'practised') return undefined
  const grant = journal.find((e) => (e.type === 'grant' || e.type === 'grant-capped') && e.date === date)
  const finish = day.finish ? (await allFinishes()).find((f) => finishKey(f) === day.finish) : undefined
  return {
    date, streak: shared.summary.current, freezes: shared.summary.freezes, toward: shared.toward, days: shared.days,
    awards: shared.awards.filter((a) => a.date === date),
    ...(grant ? { freeze: grant.type === 'grant' ? 'kept' : 'full' } : {}), ...(finish ? { finish } : {}),
  }
}

/** The streak, the freezes, every date of the calendar and the achievements, as settled now. `toward`: see DayReward. */
export async function practice(today = localDate(new Date())): Promise<{ summary: StreakSummary; days: Map<string, DayStatus>; awards: Award[]; toward: number }> {
  const { saved, days, awards } = await sharedDb.transaction('r', sharedDb.days, sharedDb.state, sharedDb.awards, async () => ({ ...(await readShared()), awards: await sharedDb.awards.toArray() }))
  return {
    summary: streakSummary(saved, days, today),
    days: calendarDays(saved, days),
    toward: (saved?.practised ?? 0) % DAYS_PER_FREEZE,
    awards: awards.sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id)),
  }
}

/** Every saved finish, oldest first. Each lesson's state comes from these (pathStates). */
export const allFinishes = () => loopDb.finishes.toArray().then((all) => all.sort((a, b) => a.at - b.at))

/** Whether another attempt had already passed this lesson, so this result can't lose the pass. */
export const passedElsewhere = async (finish: Finish) =>
  (await loopDb.finishes.where('lessonId').equals(finish.lessonId).toArray()).some((f) => f.passed && f.runId !== finish.runId)

/** What the finished run got wrong, or needed Help for. A phrase withheld since then isn't shown. Reading it changes nothing. */
export async function missesIn(runId: string): Promise<Miss[]> {
  const run = await loopDb.runs.get(runId)
  if (!run) throw new Error('Unknown run')
  return missesOf(run.plan, await responsesOf(runId)).filter((m) => showable.has(m.target))
}
