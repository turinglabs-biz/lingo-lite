// R09: SIMULATED workload of the real Korean path under the app's own rules: its lessons and forms, planning, review
// queue, detours (R07A) and grading. Invented learners, not observations. It counts work. It says nothing about what
// anyone learns or remembers. Pure: src/path/path-sim.test.ts runs it and keeps the written results in step.
import { illustrationSiblings } from '../catalog/illustrations.ts'
import { cardKey, gradeCard, newDirectionCard } from '../src/domain/scheduler.ts'
import type { DirectionCard } from '../src/domain/types.ts'
import { drawn, expression, isListening, PATH, reviewCatalog } from '../src/path/lesson.ts'
import { gradeFrom, isScored, nextForm, passes, planLesson, planRecall, type Plan } from '../src/path/plan.ts'
import { buildQueue, isEligible, recallOffer, recommend, UNLOCK_MS } from '../src/path/queue.ts'

const DAY = 86_400_000
const START = Date.parse('2027-01-04T09:00:00+09:00')
/** As in the R07 simulation. A new phrase takes as long to read as an answer. */
const STEP_MS = 15_000
const SEED = 1
const MAX_DAYS = 365

export interface Learner {
  name: string
  miss: number
  /** Attempts of any kind on a day of practice. */
  startsPerDay: number
  quiet?: boolean
}
export const LEARNERS: readonly Learner[] = [
  { name: 'one start a day, no misses', miss: 0, startsPerDay: 1 },
  { name: 'one start a day, 10% missed', miss: 0.1, startsPerDay: 1 },
  { name: 'one start a day, 20% missed', miss: 0.2, startsPerDay: 1 },
  { name: 'two starts a day, 10% missed', miss: 0.1, startsPerDay: 2 },
  { name: 'three starts a day, 10% missed', miss: 0.1, startsPerDay: 3 },
  { name: 'two starts a day, 10% missed, always Quiet', miss: 0.1, startsPerDay: 2, quiet: true },
]

export interface Outcome {
  learner: Learner
  days: number
  lessons: number
  retests: number
  detours: number
  minutes: number
  reviewsAnswered: number
  mostDue: number
  dueAtEnd: number
  finished: boolean
}

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function walkPath(learner: Learner): Outcome {
  const { miss, startsPerDay, quiet = false } = learner
  const random = mulberry32(SEED)
  const cards = new Map<string, DirectionCard>()
  const out: Outcome = { learner, days: 0, lessons: 0, retests: 0, detours: 0, minutes: 0, reviewsAnswered: 0, mostDue: 0, dueAtEnd: 0, finished: false }
  let at = 0
  let failed: string | undefined
  let detoured = false
  let t = START
  const all = () => [...cards.values()]
  const queue = () => buildQueue({ cards: all(), phrases: reviewCatalog, now: t, sound: !quiet, drawn })
  const spend = () => { t += STEP_MS; out.minutes += STEP_MS / 60_000 }

  /** Answers a plan and saves what the app would save. Returns whether the lesson is passed. */
  const attempt = (plan: Plan) => {
    let correct = 0
    let total = 0
    const teach = () => {
      for (const id of plan.teach) {
        spend()
        const key = cardKey(id, expression(id).heard ? 'listen' : 'speak')
        if (!cards.has(key)) cards.set(key, newDirectionCard(id, expression(id).heard ? 'listen' : 'speak', t))
      }
    }
    let taught = false
    for (const c of plan.challenges) {
      if (isScored(c) && !taught) { teach(); taught = true }
      spend()
      const right = random() >= miss
      if (isScored(c)) { total++; if (right) correct++ } else out.reviewsAnswered++
      const heard = expression(c.target).heard
      const open = (d: 'listen' | 'see') => isEligible(cards.get(cardKey(c.target, d)), t)
      const g = gradeFrom(c, { correct: right, assisted: false, mode: quiet && isListening(c) ? 'silent' : 'sound' }, { heard, listenUnlocked: open('listen'), seeUnlocked: open('see') })
      if (!g) continue
      const key = cardKey(c.target, g.direction)
      cards.set(key, gradeCard(cards.get(key) ?? newDirectionCard(c.target, g.direction, t), g.grade, t, false, heard ? 'listen' : 'speak'))
      if (g.direction !== 'speak' || g.grade !== 'good') continue
      for (const d of ['listen', 'see'] as const) {
        const k = cardKey(c.target, d)
        if (!cards.has(k)) cards.set(k, newDirectionCard(c.target, d, t + UNLOCK_MS[d]))
      }
    }
    return passes(correct, total)
  }

  for (let day = 0; day < MAX_DAYS && at < PATH.length; day++) {
    t = START + day * DAY
    out.days = day + 1
    out.mostDue = Math.max(out.mostDue, queue().due.length)
    for (let n = 0; n < startsPerDay && at < PATH.length; n++) {
      const map = PATH[at]
      const offer = recallOffer(queue(), illustrationSiblings)
      const { next } = recommend({
        open: false, offer, recalledFor: detoured ? new Set([map.id]) : undefined,
        path: [{ id: map.id, state: failed ? 'retry' : 'available', ready: true }],
      })
      if (next.kind === 'detour') {
        attempt(planRecall(offer!, { cards: all(), phrases: reviewCatalog, random }))
        out.detours++
        detoured = true
        continue
      }
      const formId = failed ? nextForm(map.forms.map((f) => f.id), failed, failed) : 'primary'
      if (failed) out.retests++
      else out.lessons++
      if (attempt(planLesson({ map, formId, cards: all(), learnable: reviewCatalog, sound: !quiet, now: t, random, teaching: !failed }))) {
        at++
        failed = undefined
        detoured = false
      } else failed = formId
    }
  }
  out.finished = at === PATH.length
  out.dueAtEnd = queue().due.length
  out.minutes = Math.round(out.minutes)
  return out
}

export const renderPathSim = (outcomes: readonly Outcome[]) => `# R09: simulated workload of the Korean path

SIMULATED, Korean path of ${PATH.length} lessons. Invented learners with a fixed miss rate, ${STEP_MS / 1000} seconds for each answer and new phrase, practice every day, random seed ${SEED}. This counts work. It does not show what anyone learns or remembers, and a real learner's misses are not random.

| Learner | Days | Lessons | Retests | Review detours | Minutes in all | Minutes a day | Reviews answered | Most due at the start of a day | Due at the end |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
${outcomes.map((o) => `| ${o.learner.name} | ${o.finished ? o.days : `not in ${MAX_DAYS}`} | ${o.lessons} | ${o.retests} | ${o.detours} | ${o.minutes} | ${(o.minutes / o.days).toFixed(1)} | ${o.reviewsAnswered} | ${o.mostDue} | ${o.dueAtEnd} |`).join('\n')}

The simulation uses the preview’s review inventory, including the 21 taught phrases outside the old course. The due counts exclude audio deferred by Quiet.
`
