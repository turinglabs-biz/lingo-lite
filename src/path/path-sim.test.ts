import { describe, expect, it } from 'vitest'
import { LEARNERS, renderPathSim, walkPath } from '../../scripts/path-sim.ts'
import { PATH } from './lesson.ts'

// R09. SIMULATED workload of the real path. The written results are compared on every run.
const outcomes = LEARNERS.map(walkPath)

describe('the path simulation', () => {
  it('is repeatable', () => {
    expect(LEARNERS.map(walkPath)).toEqual(outcomes)
  })

  it('finishes every lesson once, with at most one detour before each', () => {
    for (const o of outcomes) {
      expect(o.finished, o.learner.name).toBe(true)
      expect(o.lessons, o.learner.name).toBe(PATH.length)
      expect(o.detours, o.learner.name).toBeLessThan(PATH.length)
    }
    expect(outcomes[0].retests).toBe(0)
  })

  it('matches the written results', async () => {
    await expect(renderPathSim(outcomes)).toMatchFileSnapshot('../../.scratch/learning-loop-gamification/evidence/R09/simulated.md')
  })
})
