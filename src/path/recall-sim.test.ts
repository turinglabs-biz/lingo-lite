import { describe, expect, it } from 'vitest'
import { illustrationSiblings, illustrationSvg } from '../../catalog/illustrations.ts'
import { ASSUMPTIONS, render, SCENARIOS, simulate, startingSizes, type Result, type Start } from '../../scripts/recall-sim.ts'
import { learnCatalog } from '../catalog/inventory.ts'
import { MAX_REVIEWS, reviewRoom } from './plan.ts'
import { FOCUS_HEAD_START_MS, MAX_RECALL } from './queue.ts'

// R07. SIMULATED debt under the real queue rules. The written results are compared on every run.
const OUT = '../../.scratch/learning-loop-gamification/evidence/R07'
const HEARD = new Set(learnCatalog.filter((e) => e.heard).map((e) => e.id))
const runs: { result: Result; starts: Start[] }[] = SCENARIOS.map((s) => {
  const starts: Start[] = []
  return { result: simulate(s, (start) => starts.push(start)), starts }
})
const results = runs.map((r) => r.result)
const run = (name: string) => runs.find((r) => r.result.scenario.name === name)!
const add = (ns: number[]) => ns.reduce((a, b) => a + b, 0)

describe('the recall simulation', () => {
  it('is repeatable', () => {
    expect(SCENARIOS.map((s) => simulate(s))).toEqual(results)
  })

  it('keeps each start within its size', () => {
    for (const { starts } of runs) {
      for (const s of starts) {
        if (s.kind === 'recall') expect(s.due.length + s.extra.length).toBeLessThanOrEqual(MAX_RECALL)
        else expect(s.due.length).toBeLessThanOrEqual(MAX_REVIEWS)
      }
    }
  })

  it('never asks a phrase or an Illustration sibling twice in one start', () => {
    for (const { starts } of runs) {
      for (const s of starts) {
        // Phrases taught together may share a drawing; no review may share one with them or with another review.
        const used = new Set(s.taught.flatMap((id) => [id, ...illustrationSiblings(id)]))
        for (const { expressionId: id } of [...s.due, ...s.extra]) {
          expect(used.has(id), `${id} in week ${s.week}`).toBe(false)
          for (const x of [id, ...illustrationSiblings(id)]) used.add(x)
        }
      }
    }
  })

  // Worked out from the cards alone, not from the queue's own order.
  it('serves first in, first out within the Focus head start, when overloaded too', () => {
    for (const { starts } of runs) {
      for (const s of starts) {
        const served = new Set(s.due.map((c) => c.key))
        const blocked = new Set([...s.taught, ...s.due.map((c) => c.expressionId)].flatMap((id) => [id, ...illustrationSiblings(id)]))
        const left = s.cards.filter(
          (c) =>
            c.due <= s.now &&
            !served.has(c.key) &&
            !blocked.has(c.expressionId) &&
            (s.sound || c.direction !== 'listen') &&
            (c.direction !== 'see' || illustrationSvg(c.expressionId) !== undefined),
        )
        if (!left.length) continue
        const oldest = Math.min(...left.map((c) => c.due))
        for (const c of s.due) expect(c.due - oldest, `${c.key} before an older card in week ${s.week}`).toBeLessThanOrEqual(FOCUS_HEAD_START_MS)
        // Something is only left waiting when the start is full.
        expect(s.due.length).toBe(s.kind === 'recall' ? MAX_RECALL : reviewRoom(8))
      }
    }
  })

  it('keeps clearing See and phrases outside Focus every week when overloaded', () => {
    const { result } = run('overloaded')
    expect(add(Object.values(result.weeks.at(-1)!.backlog))).toBeGreaterThan(add(Object.values(result.weeks[3].backlog)))
    // See unlocks three days in and then queues behind everything older, so it may be first reached in the second week.
    for (const w of result.weeks.slice(1)) {
      expect(w.clears.see, `See in week ${w.week}`).toBeGreaterThan(0)
      expect(add(Object.values(w.nonFocus!.clears)), `outside Focus in week ${w.week}`).toBeGreaterThan(0)
    }
  })

  it('never grades Listen in Quiet, and keeps it deferred', () => {
    const { result, starts } = run('always Quiet')
    for (const w of result.weeks) expect(w.clears.listen).toBe(0)
    for (const s of starts) {
      expect([...s.due, ...s.extra].filter((c) => c.direction === 'listen')).toEqual([])
      expect(s.cards.filter((c) => c.direction === 'listen' && c.reps > 0)).toEqual([])
    }
    expect(result.weeks.at(-1)!.deferred).toBeGreaterThan(0)
  })

  it('never counts extra practice as a clear', () => {
    for (const { result, starts } of runs) {
      const due = add(starts.map((s) => s.due.length))
      // With sound, each taught phrase has one graded check; in Quiet a Heard one has none.
      const quietHeard = add(starts.filter((s) => !s.sound).map((s) => s.taught.filter((id) => HEARD.has(id)).length))
      const clears = add(result.weeks.map((w) => add(Object.values(w.clears))))
      expect(clears, result.scenario.name).toBe(due + result.weeks.at(-1)!.introduced - quietHeard)
      expect(add(result.weeks.map((w) => w.answers.extra))).toBe(add(starts.map((s) => s.extra.length)))
    }
    expect(add(runs.flatMap((r) => r.starts.map((s) => s.extra.length)))).toBeGreaterThan(0)
  })

  it('offers at most one recall detour with six or more due questions before each new lesson', () => {
    for (const { starts } of runs.filter((r) => r.result.scenario.policy === 'adaptive')) {
      const lastLesson = starts.findLastIndex((s) => s.kind === 'lesson')
      for (const [i, start] of starts.slice(0, lastLesson).entries()) {
        if (start.kind === 'lesson') continue
        expect(start.due.length).toBeGreaterThanOrEqual(6)
        expect(start.extra).toEqual([])
        expect(starts[i + 1].kind).toBe('lesson')
      }
    }
  })

  it('gives these exact starting sizes', () => {
    const rows = startingSizes().map((s) => [s.due, s.spare, s.recall.kind, s.recall.due, s.recall.extra, ...s.opening])
    expect(rows).toEqual([
      [0, false, 'none', 0, 0, 0, 0, 0],
      [0, true, 'recall', 0, 6, 0, 0, 0],
      [1, false, 'short', 1, 0, 1, 1, 0],
      [1, true, 'recall', 1, 5, 1, 1, 0],
      [3, false, 'short', 3, 0, 3, 2, 0],
      [3, true, 'recall', 3, 3, 3, 2, 0],
      [5, false, 'short', 5, 0, 3, 2, 0],
      [5, true, 'recall', 5, 1, 3, 2, 0],
      [6, false, 'recall', 6, 0, 3, 2, 0],
      [6, true, 'recall', 6, 0, 3, 2, 0],
      [10, false, 'recall', 10, 0, 3, 2, 0],
      [10, true, 'recall', 10, 0, 3, 2, 0],
      [31, false, 'recall', 10, 0, 3, 2, 0],
      [31, true, 'recall', 10, 0, 3, 2, 0],
      [60, false, 'recall', 10, 0, 3, 2, 0],
      [60, true, 'recall', 10, 0, 3, 2, 0],
    ])
  })

  it('matches the written results', async () => {
    await expect(render(results)).toMatchFileSnapshot(`${OUT}/simulated.md`)
    const data = { assumptions: ASSUMPTIONS, results, startingSizes: startingSizes() }
    await expect(JSON.stringify(data, null, 1) + '\n').toMatchFileSnapshot(`${OUT}/simulated.json`)
  })
})
