// R01B: SIMULATED arrivals, clears and oldest wait by Direction for the frozen app (v1.0.0, 0361806), using its own
// planning and grading functions. Invented learners, not observations: it shows how the old schedule accumulates work
// under stated assumptions, and nothing about what anyone remembers.
//
//   node scripts/baseline-sim.mjs        (run scripts/baseline-browser.mjs first: day one is checked against it)
//
// Writes .scratch/learning-loop-gamification/evidence/R01B/simulated.json and simulated.md.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { shellsDir } from './legacy-shells.mjs'

const root = resolve(import.meta.dirname, '..')
const evidence = join(root, '.scratch/learning-loop-gamification/evidence/R01B')
const frozen = (path) => import(pathToFileURL(join(shellsDir, 'v1.0.0', path)))
const { expressionById } = await frozen('src/catalog/index.ts')
const { learnCatalog } = await frozen('src/catalog/inventory.ts')
const { planLearnSession, afterAttemptGrade } = await frozen('src/domain/learnPlan.ts')
const { nextBatch, dueCards, REVIEW_SESSION_SIZE } = await frozen('src/domain/progress.ts')
const { scheduledCards, learnedDirection } = await frozen('src/domain/directions.ts')
const { cardKey, gradeCard, newDirectionCard } = await frozen('src/domain/scheduler.ts')

const HEARD = new Set(learnCatalog.filter((e) => e.heard).map((e) => e.id))
const DIRECTIONS = ['speak', 'listen', 'see']
const DAY = 86_400_000
const START = Date.parse('2027-01-04T09:00:00+09:00')
const DAYS = 56
const ANSWER_MS = 10_000
const SEED = 1

function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// What one daily sitting does, using only actions Home offers.
const POLICIES = {
  'continue-once': 'the primary button once: a review if anything is due, otherwise a Batch',
  'review-and-batch': 'one review if anything is due, then one new Batch',
  'clear-then-batch': 'reviews until nothing is due, then one new Batch',
}
const SCENARIOS = [
  ...Object.keys(POLICIES).flatMap((policy) => [0, 0.2].map((miss) => ({ policy, miss, every: 1 }))),
  { policy: 'continue-once', miss: 0.2, every: 2 },
]

function simulate({ policy, miss, every }, days = DAYS) {
  const random = mulberry32(SEED)
  const answers = mulberry32(SEED + 1)
  const cards = new Map()
  const introduced = new Set()
  const queued = new Set()
  const zero = () => ({ speak: 0, listen: 0, see: 0 })
  const weeks = []
  let week = { arrivals: zero(), clears: zero() }
  let t = START
  const sweep = () => {
    for (const c of scheduledCards([...cards.values()], HEARD)) {
      if (c.due <= t && !queued.has(c.key)) {
        queued.add(c.key)
        week.arrivals[c.direction]++
      }
    }
  }
  // introduce() and grade() of the frozen src/progress/store.ts, over a Map in place of IndexedDB.
  const introduce = (id) => {
    if (introduced.has(id)) return
    introduced.add(id)
    const card = newDirectionCard(id, learnedDirection(expressionById.get(id)), t)
    cards.set(card.key, card)
  }
  const grade = (id, direction) => {
    const correct = answers() >= miss
    const key = cardKey(id, direction)
    const card = cards.get(key) ?? newDirectionCard(id, direction, t)
    const next = gradeCard(card, correct ? 'good' : 'missed', t, false, learnedDirection(expressionById.get(id)))
    cards.set(key, next)
    if (direction === 'speak' && correct) {
      for (const d of ['listen', 'see']) if (!cards.has(cardKey(id, d))) cards.set(cardKey(id, d), newDirectionCard(id, d, t))
    }
    if (queued.has(key) && next.due > t) {
      queued.delete(key)
      week.clears[direction]++
    }
    return correct
  }
  const due = (limit) => dueCards(scheduledCards([...cards.values()], HEARD), t, limit)
  const review = () => {
    const queue = due(REVIEW_SESSION_SIZE).map((c) => ({ id: c.expressionId, direction: c.direction, retry: false }))
    for (let i = 0; i < queue.length; i++) {
      t += ANSWER_MS
      sweep()
      if (!grade(queue[i].id, queue[i].direction) && !queue[i].retry) queue.push({ ...queue[i], retry: true })
      sweep()
    }
    return queue.length > 0
  }
  const learn = () => {
    const batch = nextBatch(learnCatalog, introduced).map((e) => e.id)
    let steps = planLearnSession(batch, random, HEARD)
    for (let i = 0; i < steps.length; i++) {
      const step = steps[i]
      t += ANSWER_MS
      if (step.kind === 'expose') introduce(step.id)
      sweep()
      if (step.kind === 'speak' || step.kind === 'listen') steps = afterAttemptGrade(steps, step, !grade(step.id, step.kind))
      sweep()
    }
  }

  let worstWait = zero()
  for (let day = 0; day < days; day++) {
    t = START + day * DAY
    sweep()
    const wait = zero()
    for (const key of queued) {
      const c = cards.get(key)
      wait[c.direction] = Math.max(wait[c.direction], (t - c.due) / DAY)
    }
    for (const d of DIRECTIONS) worstWait[d] = Math.max(worstWait[d], wait[d])
    if (day % every === 0) {
      if (policy === 'continue-once') review() || learn()
      else if (policy === 'review-and-batch') {
        review()
        learn()
      } else {
        for (let n = 0; review(); n++) assert.ok(n < 200, 'reviews run out')
        learn()
      }
    }
    if (day % 7 === 6 || day === days - 1) {
      const backlog = zero()
      for (const c of due()) backlog[c.direction]++
      const round = (o) => Object.fromEntries(DIRECTIONS.map((d) => [d, +o[d].toFixed(1)]))
      weeks.push({ week: weeks.length + 1, introduced: introduced.size, ...week, backlog, oldestWaitDays: round(wait), worstWaitDaysSoFar: round(worstWait) })
      week = { arrivals: zero(), clears: zero() }
    }
  }
  return { policy, missRate: miss, practisesEveryNthDay: every, weeks }
}

// Day one against what the app itself did (all correct): the same cards, and the same number left due.
const app = JSON.parse(readFileSync(join(evidence, 'counts.json'), 'utf8')).flows.find((f) => f.name === 'Batch')
const [one] = simulate({ policy: 'continue-once', miss: 0, every: 1 }, 1).weeks
assert.equal(one.introduced, app.plan.expressions)
for (const d of DIRECTIONS) assert.equal(one.arrivals[d], app.cardsAfter[d], `${d} arrivals`)
assert.equal(one.backlog.speak + one.backlog.listen + one.backlog.see, app.cardsAfter.dueNow, 'due after the first Batch')

const results = SCENARIOS.map((s) => simulate(s))
assert.deepEqual(SCENARIOS.map((s) => simulate(s)), results, 'the simulation is repeatable')

const assumptions = {
  label: 'SIMULATED',
  build: 'v1.0.0 (0361806) planning and grading functions',
  days: DAYS,
  sitting: 'one a day at 09:00; every answer or exposure 10 s; no time limit on a sitting',
  policies: POLICIES,
  answers: `independent random misses at the stated rate, seed ${SEED}; same rate for every Direction and every time`,
  catalog: `${learnCatalog.length} course Expressions, ${HEARD.size} Heard; nothing in Focus or Ignored`,
  leftOut: 'Start Here, Conversations (their own schedule), Focus sessions, Topic Batches, forgetting that depends on delay',
  definitions: {
    arrival: 'a Direction card becomes due (including a card due the moment it is created), counted in the week a sitting or day start first finds it due',
    clear: 'a due card is answered and is no longer due',
    backlog: 'cards due at the end of the week’s last sitting',
    oldestWaitDays: 'the longest-overdue card at the start of the week’s last day',
  },
}
const file = join(evidence, 'simulated.json')
const written = JSON.stringify({ assumptions, results }, null, 2) + '\n'
if (existsSync(file)) console.error(readFileSync(file, 'utf8') === written ? 'Same as the previous simulated.json, byte for byte.' : 'DIFFERS from the previous simulated.json.')
writeFileSync(file, written)

const triple = (o) => DIRECTIONS.map((d) => o[d]).join(' / ')
const md = [
  '# SIMULATED workload of the frozen app (v1.0.0)',
  '',
  '**Every number here is simulated.** No learner produced it, and it says nothing about what anyone would remember. Assumptions and definitions are in `simulated.json`; the script is `scripts/baseline-sim.mjs`.',
  '',
  `${DAYS} days, one sitting a day, ${assumptions.answers}. Cells are Speak / Listen / See.`,
  '',
  ...results.flatMap((r) => [
    `## ${r.policy}, ${r.missRate * 100}% missed${r.practisesEveryNthDay > 1 ? `, every ${r.practisesEveryNthDay}nd day` : ''}`,
    '',
    `Sitting: ${POLICIES[r.policy]}.`,
    '',
    '| Week | Introduced | Arrivals | Clears | Backlog | Oldest wait (days) | Worst wait so far (days) |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...r.weeks.map((w) => `| ${w.week} | ${w.introduced} | ${triple(w.arrivals)} | ${triple(w.clears)} | ${triple(w.backlog)} | ${triple(w.oldestWaitDays)} | ${triple(w.worstWaitDaysSoFar)} |`),
    '',
  ]),
]
writeFileSync(join(evidence, 'simulated.md'), md.join('\n'))
console.log(md.join('\n'))
