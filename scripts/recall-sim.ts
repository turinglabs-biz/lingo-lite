// R07: SIMULATED review debt under the learning loop's own queue rules (src/path/queue.ts) and grading. Invented
// learners, not observations: it shows how work accumulates under stated assumptions, and nothing about what anyone
// remembers. Pure, with no file access: src/path/recall-sim.test.ts runs it and keeps the written results in step.
import { illustrationSiblings, illustrationSvg } from '../catalog/illustrations.ts'
import { learnCatalog } from '../src/catalog/inventory.ts'
import { cardKey, gradeCard, newDirectionCard } from '../src/domain/scheduler.ts'
import type { Direction, DirectionCard, Grade } from '../src/domain/types.ts'
import { reviewRoom } from '../src/path/plan.ts'
import { buildQueue, MAX_RECALL, pick, recallOffer, recommend, UNLOCK_MS } from '../src/path/queue.ts'

const DIRECTIONS = ['speak', 'listen', 'see'] as const
const DAY = 86_400_000
const START = Date.parse('2027-01-04T09:00:00+09:00')
const DAYS = 56
const ANSWER_MS = 15_000
const SEED = 1
const CHECKS = 8
const NEW_PER_LESSON = 3

const HEARD = new Set(learnCatalog.filter((e) => e.heard).map((e) => e.id))
const drawn = (id: string) => illustrationSvg(id) !== undefined
/** Ten phrases spread over the first sixty, so Focus covers early and later lessons. */
export const FOCUS_IDS: readonly string[] = Array.from({ length: 10 }, (_, i) => learnCatalog[4 + i * 6].id)

export type Policy = 'lesson' | 'lesson-and-recall' | 'recall-first' | 'adaptive'
export type Practice = 'daily' | 'every-2nd-day' | 'weekly' | 'gap'
export type Quiet = 'never' | 'always' | 'alternate'

export interface Scenario {
  name: string
  policy: Policy
  miss: number
  practice: Practice
  quiet: Quiet
  focus: boolean
  /** A daily time budget. Without one a sitting is what the policy says. */
  minutes?: number
}

const BASE: Scenario = { name: 'base', policy: 'lesson-and-recall', miss: 0.2, practice: 'daily', quiet: 'never', focus: false }
const vary = (name: string, change: Partial<Scenario>): Scenario => ({ ...BASE, ...change, name })

export const SCENARIOS: readonly Scenario[] = [
  BASE,
  vary('lesson only', { policy: 'lesson' }),
  vary('recall first', { policy: 'recall-first' }),
  vary('adaptive', { policy: 'adaptive' }),
  vary('adaptive, 14-day gap', { policy: 'adaptive', practice: 'gap' }),
  vary('adaptive, always Quiet', { policy: 'adaptive', quiet: 'always' }),
  vary('lesson only, 14-day gap', { policy: 'lesson', practice: 'gap' }),
  vary('no misses', { miss: 0 }),
  vary('40% missed', { miss: 0.4 }),
  vary('every 2nd day', { practice: 'every-2nd-day' }),
  vary('once a week', { practice: 'weekly' }),
  vary('14-day gap', { practice: 'gap' }),
  vary('always Quiet', { quiet: 'always' }),
  vary('Quiet every other sitting', { quiet: 'alternate' }),
  vary('10 in Focus', { focus: true }),
  ...[4, 8].flatMap((minutes) =>
    (['lesson', 'lesson-and-recall', 'recall-first', 'adaptive'] as const).map((policy) => vary(`${minutes} min, ${policy}`, { policy, minutes })),
  ),
  vary('overloaded', { policy: 'lesson', miss: 0.4, focus: true }),
]

type Tally = Record<Direction, number>
const zero = (): Tally => ({ speak: 0, listen: 0, see: 0 })

export interface Figures {
  arrivals: Tally
  clears: Tally
  /** Due at the end of the week and possible to ask. */
  backlog: Tally
  /** Due Listen reviews the last sitting could not ask. Not part of backlog. */
  deferred: number
  oldestWaitDays: Tally
  worstWaitDaysSoFar: Tally
}

export interface Week extends Figures {
  week: number
  introduced: number
  modeledMinutes: number
  recalls: { full: number; short: number }
  /** Review answers, opening reviews included. Extra practice is never a clear. */
  answers: { due: number; extra: number }
  /** The same figures for phrases outside Focus, when Focus is used. */
  nonFocus?: Figures
}

export interface Result {
  scenario: Scenario
  weeks: Week[]
}

/** One lesson or recall as it was chosen, before any of it is answered. For the tests. */
export interface Start {
  week: number
  kind: 'lesson' | 'recall'
  now: number
  sound: boolean
  focus: ReadonlySet<string>
  cards: DirectionCard[]
  taught: string[]
  due: DirectionCard[]
  extra: DirectionCard[]
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const practisesOn: Record<Practice, (day: number) => boolean> = {
  daily: () => true,
  'every-2nd-day': (day) => day % 2 === 0,
  weekly: (day) => day % 7 === 0,
  gap: (day) => day < 21 || day >= 35,
}

export function simulate(scenario: Scenario, observe?: (start: Start) => void): Result {
  const { policy, miss, practice, quiet, minutes } = scenario
  const random = mulberry32(SEED + 1)
  const focus: ReadonlySet<string> = new Set(scenario.focus ? FOCUS_IDS : [])
  const cards = new Map<string, DirectionCard>()
  const queued = new Set<string>()
  const fresh = () => ({ arrivals: zero(), clears: zero(), recalls: { full: 0, short: 0 }, answers: { due: 0, extra: 0 } })
  let tally = fresh()
  let outside = { arrivals: zero(), clears: zero() }
  const weeks: Week[] = []
  const worst = zero()
  const worstOutside = zero()
  let introduced = 0
  let sittings = 0
  let sound = true
  let t = START

  const sweep = () => {
    for (const c of cards.values()) {
      if (c.due > t || queued.has(c.key)) continue
      queued.add(c.key)
      tally.arrivals[c.direction]++
      if (!focus.has(c.expressionId)) outside.arrivals[c.direction]++
    }
  }
  const add = (id: string, direction: Direction, due: number) => cards.set(cardKey(id, direction), newDirectionCard(id, direction, due))
  const answer = (): Grade => (random() >= miss ? 'good' : 'missed')
  const grade = (key: string, practice: boolean) => {
    const card = cards.get(key)!
    const g = answer()
    const id = card.expressionId
    const next = gradeCard(card, g, t, focus.has(id), HEARD.has(id) ? 'listen' : 'speak')
    cards.set(key, next)
    if (card.direction === 'speak' && g === 'good') {
      if (!cards.has(cardKey(id, 'listen'))) add(id, 'listen', t + UNLOCK_MS.listen)
      if (drawn(id) && !cards.has(cardKey(id, 'see'))) add(id, 'see', t + UNLOCK_MS.see)
    }
    if (queued.has(key) && next.due > t) {
      queued.delete(key)
      // Extra practice is never a clear, even if its card fell due while the recall was running.
      if (practice) return
      tally.clears[card.direction]++
      if (!focus.has(id)) outside.clears[card.direction]++
    }
  }
  /** Each answer takes its time, whether or not it grades anything. */
  const spend = (key?: string, practice = false) => {
    t += ANSWER_MS
    sweep()
    if (key) grade(key, practice)
    sweep()
  }
  const queueNow = () => buildQueue({ cards: [...cards.values()], phrases: learnCatalog, focus, now: t, sound, drawn })
  const offerNow = () => recallOffer(queueNow(), illustrationSiblings)
  const seen = (kind: Start['kind'], taught: string[], due: DirectionCard[], extra: DirectionCard[]) =>
    observe?.({ week: weeks.length + 1, kind, now: t, sound, focus, cards: [...cards.values()], taught, due, extra })

  const pathLeft = () => introduced < learnCatalog.length
  let recalledBeforeLesson = false
  let modeledMinutes = 0
  const lesson = () => {
    const taught = learnCatalog.slice(introduced, introduced + NEW_PER_LESSON).map((e) => e.id)
    // A review never gives away what the lesson teaches.
    const used = new Set(taught.flatMap((id) => [id, ...illustrationSiblings(id)]))
    const due = pick(queueNow().due, reviewRoom(CHECKS), illustrationSiblings, used)
    seen('lesson', taught, due, [])
    for (const card of due) {
      tally.answers.due++
      spend(card.key)
    }
    for (const id of taught) add(id, HEARD.has(id) ? 'listen' : 'speak', t)
    introduced += taught.length
    sweep()
    for (let i = 0; i < CHECKS; i++) {
      const id = taught[i]
      // One graded check per taught phrase. A Heard phrase needs its recording, so in Quiet it grades nothing.
      if (id === undefined || (HEARD.has(id) && !sound)) spend()
      else spend(cardKey(id, HEARD.has(id) ? 'listen' : 'speak'))
    }
  }
  const recall = () => {
    const offer = offerNow()!
    seen('recall', [], offer.due, offer.extra)
    tally.recalls[offer.kind === 'recall' ? 'full' : 'short']++
    for (const card of offer.due) {
      tally.answers.due++
      spend(card.key)
    }
    for (const card of offer.extra) {
      tally.answers.extra++
      spend(card.key, true)
    }
  }

  const anythingDue = () => !!offerNow()?.due.length
  const fullRecallDue = () => {
    const offer = offerNow()
    return offer?.kind === 'recall' && offer.due.length > 0
  }
  /** The next activity under this policy. `last` lets a time budget alternate. Nothing to do: undefined. */
  const choose = (last?: 'lesson' | 'recall') => {
    if (!pathLeft()) return anythingDue() ? 'recall' : undefined
    if (policy === 'recall-first') return fullRecallDue() ? 'recall' : 'lesson'
    if (policy === 'adaptive') {
      const id = 'next'
      const { next } = recommend({ open: false, path: [{ id, state: 'available', ready: true }], offer: offerNow(), recalledFor: recalledBeforeLesson ? new Set([id]) : undefined })
      return next.kind === 'detour' ? 'recall' : 'lesson'
    }
    if (policy === 'lesson-and-recall' && last === 'lesson' && anythingDue()) return 'recall'
    return 'lesson'
  }
  const run = (kind: 'lesson' | 'recall') => {
    const before = t
    recalledBeforeLesson = kind === 'recall' && pathLeft()
    if (kind === 'lesson') lesson()
    else recall()
    modeledMinutes += (t - before) / 60_000
  }
  const sit = () => {
    if (minutes) {
      const end = t + minutes * 60_000
      let last: 'lesson' | 'recall' | undefined
      while (t < end) {
        last = choose(last)
        if (!last) break
        run(last)
      }
      return
    }
    const first = choose()
    if (!first) return
    run(first)
    if (policy === 'lesson-and-recall' && first === 'lesson' && anythingDue()) run('recall')
  }

  /** Longest overdue by Direction, in days, deferred reviews included: they are still waiting. */
  const waiting = (include: (c: DirectionCard) => boolean) => {
    const wait = zero()
    for (const c of cards.values()) if (c.due <= t && include(c)) wait[c.direction] = Math.max(wait[c.direction], (t - c.due) / DAY)
    return wait
  }
  const round = (o: Tally): Tally => ({ speak: +o.speak.toFixed(1), listen: +o.listen.toFixed(1), see: +o.see.toFixed(1) })
  const figures = (counted: { arrivals: Tally; clears: Tally }, include: (c: DirectionCard) => boolean, wait: Tally, max: Tally): Figures => {
    const backlog = zero()
    let deferred = 0
    for (const c of cards.values()) {
      if (c.due > t || !include(c)) continue
      if (!sound && c.direction === 'listen') deferred++
      else backlog[c.direction]++
    }
    return { arrivals: counted.arrivals, clears: counted.clears, backlog, deferred, oldestWaitDays: round(wait), worstWaitDaysSoFar: round(max) }
  }
  const notFocus = (c: DirectionCard) => !focus.has(c.expressionId)

  for (let day = 0; day < DAYS; day++) {
    t = START + day * DAY
    sweep()
    const wait = waiting(() => true)
    const waitOutside = waiting(notFocus)
    for (const d of DIRECTIONS) {
      worst[d] = Math.max(worst[d], wait[d])
      worstOutside[d] = Math.max(worstOutside[d], waitOutside[d])
    }
    if (practisesOn[practice](day)) {
      sound = quiet === 'never' || (quiet === 'alternate' && sittings % 2 === 0)
      sittings++
      sit()
    }
    if (day % 7 === 6) {
      weeks.push({
        week: weeks.length + 1,
        introduced,
        modeledMinutes,
        ...figures(tally, () => true, wait, worst),
        recalls: tally.recalls,
        answers: tally.answers,
        ...(focus.size ? { nonFocus: figures(outside, notFocus, waitOutside, worstOutside) } : {}),
      })
      tally = fresh()
      modeledMinutes = 0
      outside = { arrivals: zero(), clears: zero() }
    }
  }
  return { scenario, weeks }
}

export const ASSUMPTIONS = {
  label: 'SIMULATED',
  days: DAYS,
  catalog: `${learnCatalog.length} course phrases, ${HEARD.size} Heard; nothing Ignored`,
  sitting: 'at most one sitting a day, at 09:00; every answer takes 15 s; teaching, feedback and menus take no time',
  lesson: `${CHECKS} scored checks, teaching the next ${NEW_PER_LESSON} course phrases, after up to ${reviewRoom(CHECKS)} due reviews picked by the queue rules (assumed: this is how lessons will open)`,
  grading: 'one graded check per taught phrase (Speak; Listen for a Heard phrase, only with sound); the other checks take time and grade nothing; every review answer, extra practice included, is graded; no retries',
  unlocking: 'the first correct Speak answer creates Listen due 24 hours later and See (for a drawn phrase) due 72 hours later',
  path: 'every lesson passes, so the next one is always open; after the last phrase is taught there are recalls only',
  policies: {
    lesson: 'one lesson',
    'lesson-and-recall': 'one lesson, then one recall if anything is due',
    'recall-first': 'one full recall if it is offered and something is due, otherwise one lesson',
    adaptive: 'at least six selectable due questions and at most one recall before the next new lesson, otherwise one lesson (R07A)',
  },
  budget: 'with a minute budget, activities are started until it is used (the last may run over). Modeled minutes are the actual answer time consumed by the simulation',
  answers: `independent random misses at the stated rate, seed ${SEED}; the same rate for every Direction, however long the wait`,
  variations: `practice every day, every 2nd day, once a week (day 1 of each week), or daily with no sittings in weeks 4 and 5; Quiet defers Listen; Focus is ${FOCUS_IDS.length} phrases, fixed from the start: ${FOCUS_IDS.join(', ')}`,
  definitions: {
    arrival: 'a Direction card becomes due (including a card due the moment it is created), each time it does',
    clear: 'a due card is answered and is no longer due, right or wrong; extra practice is never a clear, so a card that falls due while its own extra practice is running counts as an arrival only',
    backlog: 'cards due and possible at 09:00 on the week’s last day, after any sitting that day',
    deferred: 'due Listen cards the latest sitting could not ask because it was Quiet',
    oldestWaitDays: 'the longest-overdue card at 09:00 on the week’s last day, before any sitting, deferred included',
    worstWaitDaysSoFar: 'the longest wait seen at the start of any day so far',
    recalls: 'recalls started: full (six or more questions) or short',
    answers: 'review answers: due, or extra practice',
  },
}

const triple = (o: Tally) => DIRECTIONS.map((d) => o[d]).join(' / ')
const sum = (o: Tally) => o.speak + o.listen + o.see
const table = (head: string[], rows: (string | number)[][]) => [head, head.map(() => '---'), ...rows].map((r) => `| ${r.join(' | ')} |`)

/** Plain sentences worked out from the results, so they can't drift from the tables. */
function shows(results: readonly Result[]): string[] {
  const end = (r: Result) => r.weeks[r.weeks.length - 1]
  const names = (rs: readonly Result[]) => (rs.length ? rs.map((r) => `${r.scenario.name} (${sum(r.weeks[3].backlog)} to ${sum(end(r).backlog)})`).join('; ') : 'none')
  // Under one full recall's worth of cards, a change from week to week is noise.
  const small = results.filter((r) => r.weeks.every((w) => sum(w.backlog) < MAX_RECALL))
  const large = results.filter((r) => !small.includes(r))
  const higher = large.filter((r) => sum(end(r).backlog) > sum(r.weeks[3].backlog))
  const fell = large.filter((r) => !higher.includes(r))
  const peaks = fell.map((r) => `${r.scenario.name} ${Math.max(...r.weeks.map((w) => sum(w.backlog)))}`)
  const worst = DIRECTIONS.map((d) => {
    const most = results.reduce((a, b) => (end(b).worstWaitDaysSoFar[d] > end(a).worstWaitDaysSoFar[d] ? b : a))
    return `${d[0].toUpperCase()}${d.slice(1)} ${end(most).worstWaitDaysSoFar[d]} days (${most.scenario.name})`
  })
  const finished = results.filter((r) => end(r).introduced === learnCatalog.length)
  const extra = results.map((r) => {
    const all = r.weeks.reduce((n, w) => n + w.answers.due + w.answers.extra, 0)
    return { name: r.scenario.name, share: Math.round((100 * r.weeks.reduce((n, w) => n + w.answers.extra, 0)) / all) }
  })
  const mostExtra = extra.reduce((a, b) => (b.share > a.share ? b : a))
  return [
    `- Due backlog, all Directions, higher at the end of week 8 than of week 4: ${names(higher)}.`,
    `- Lower at week 8 than at week 4: ${names(fell)}. Their highest week-end backlog: ${peaks.join('; ') || 'none'}.`,
    `- Under ${MAX_RECALL} at every week end: ${small.map((r) => `${r.scenario.name} (${end(r).introduced} of ${learnCatalog.length} phrases taught)`).join('; ') || 'none'}. Little backlog there goes with few new phrases being taught.`,
    `- The longest waits in any scenario: ${worst.join(', ')}.`,
    `- ${finished.length} of ${results.length} scenarios taught the whole course within ${DAYS} days. After that no new phrases arrive, so a late fall in backlog does not mean the same pace of lessons could be kept up.`,
    `- Extra practice was at most ${mostExtra.share}% of review answers (${mostExtra.name}).`,
    '- It does not show what anyone remembers, how long real sittings take, how often real learners miss, or what they would choose to do. Misses here do not depend on the wait, so a long wait costs nothing in this model.',
  ]
}

export function render(results: readonly Result[]): string {
  const summary = results.map(({ scenario, weeks }) => {
    const last = weeks[weeks.length - 1]
    const total = (f: (w: Week) => number) => weeks.reduce((n, w) => n + f(w), 0)
    return [
      scenario.name, total((w) => w.modeledMinutes), last.introduced, triple(last.backlog), last.deferred, triple(last.worstWaitDaysSoFar),
      `${total((w) => w.recalls.full)} / ${total((w) => w.recalls.short)}`,
      `${total((w) => w.answers.due)} / ${total((w) => w.answers.extra)}`,
    ]
  })
  const describe = (s: Scenario) =>
    `${s.policy}, ${s.miss * 100}% missed, practice ${s.practice}, Quiet ${s.quiet}, Focus ${s.focus ? FOCUS_IDS.length : 'none'}${s.minutes ? `, ${s.minutes} minutes a day` : ''}.`
  const head = ['Week', 'Introduced', 'Arrivals', 'Clears', 'Backlog', 'Deferred', 'Oldest wait (days)', 'Worst so far (days)']
  const cells = (f: Figures) => [triple(f.arrivals), triple(f.clears), triple(f.backlog), f.deferred, triple(f.oldestWaitDays), triple(f.worstWaitDaysSoFar)]
  return [
    '# SIMULATED review debt in the learning loop (R07)',
    '',
    '**Every number here is simulated.** No learner produced it. The script is `scripts/recall-sim.ts`; the same data is in `simulated.json`.',
    '',
    '## Assumptions and definitions',
    '',
    ...Object.entries(ASSUMPTIONS).flatMap(([key, value]) =>
      typeof value === 'object' ? Object.entries(value).map(([k, v]) => `- ${key}, ${k}: ${v}`) : [`- ${key}: ${value}`],
    ),
    '',
    '## Summary after eight weeks',
    '',
    'Cells with three numbers are Speak / Listen / See.',
    '',
    ...table(['Scenario', 'Modeled minutes', 'Introduced', 'Backlog', 'Deferred', 'Worst wait (days)', 'Recalls full / short', 'Review answers due / extra'], summary),
    '',
    ...results.flatMap(({ scenario, weeks }) => [
      `## ${scenario.name}`,
      '',
      describe(scenario),
      '',
      ...table(
        [...head, 'Recalls full / short', 'Answers due / extra', 'Modeled minutes'],
        weeks.map((w) => [w.week, w.introduced, ...cells(w), `${w.recalls.full} / ${w.recalls.short}`, `${w.answers.due} / ${w.answers.extra}`, w.modeledMinutes]),
      ),
      '',
      ...(scenario.focus
        ? ['Phrases not in Focus:', '', ...table(head.filter((h) => h !== 'Introduced'), weeks.map((w) => [w.week, ...cells(w.nonFocus!)])), '']
        : []),
    ]),
    renderSizes(startingSizes()),
    '## What this shows and doesn’t',
    '',
    ...shows(results),
    '',
  ].join('\n')
}

export interface StartingSize {
  due: number
  spare: boolean
  recall: { kind: 'recall' | 'short' | 'none'; due: number; extra: number }
  /** Opening reviews taken by a lesson with 6, 8 and 10 scored checks. */
  opening: [number, number, number]
}

/** What can be started with exactly this many due phrases, with or without ten spare learned ones. */
export function startingSizes(): StartingSize[] {
  // Phrases that never block each other, so the sizes are the rules' own.
  const used = new Set<string>()
  const ids = learnCatalog
    .filter((e) => {
      if (e.heard || used.has(e.id)) return false
      for (const id of [e.id, ...illustrationSiblings(e.id)]) used.add(id)
      return true
    })
    .map((e) => e.id)
  const now = START
  return [0, 1, 3, 5, 6, 10, 31, 60].flatMap((n) =>
    [false, true].map((spare): StartingSize => {
      if (ids.length < n + 10) throw new Error('Not enough unrelated phrases')
      const cards = ids.slice(0, n).map((id) => newDirectionCard(id, 'speak', now - DAY))
      for (const id of spare ? ids.slice(n, n + 10) : []) {
        cards.push({ ...newDirectionCard(id, 'speak', now + DAY), reps: 1, lastReview: now - DAY }, newDirectionCard(id, 'listen', now + DAY))
      }
      const queue = buildQueue({ cards, phrases: learnCatalog, now, sound: true, drawn })
      const offer = recallOffer(queue, illustrationSiblings)
      const opening = (checks: number) => pick(queue.due, reviewRoom(checks), illustrationSiblings).length
      return {
        due: n,
        spare,
        recall: { kind: offer?.kind ?? 'none', due: offer?.due.length ?? 0, extra: offer?.extra.length ?? 0 },
        opening: [opening(6), opening(8), opening(10)],
      }
    }),
  )
}

export function renderSizes(sizes: readonly StartingSize[]): string {
  return [
    '## Exact starting sizes',
    '',
    'Computed from the queue rules, not simulated over time. Phrases here never block each other; spare means ten learned phrases that are not due.',
    '',
    ...table(
      ['Due phrases', 'Spare learned', 'Recall offered', 'Due', 'Extra', 'Opening, 6 checks', 'Opening, 8 checks', 'Opening, 10 checks'],
      sizes.map((s) => [s.due, s.spare ? 'yes' : 'no', s.recall.kind, s.recall.due, s.recall.extra, ...s.opening]),
    ),
    '',
  ].join('\n')
}
