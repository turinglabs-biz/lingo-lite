import { expect, it } from 'vitest'
import { reelClock, steps } from './reels.ts'

it('takes each forward stop, including wrap, leaving stationary cells alone', () => {
  expect(steps('A', 'B')).toEqual(['B'])
  expect(steps('A', 'Z').join('')).toBe('BCDEFGHIJKLMNOPQRSTUVWXYZ')
  expect(steps('Z', 'B')).toEqual(['A', 'B'])
  expect(steps('A', 'A')).toEqual([])
  expect(steps(' ', ' ')).toEqual([])
})

it('stops short trips while longer reels are still moving, including Korean and gaps', () => {
  const reels = [steps('A', 'B'), steps('A', 'Z'), steps('가', '다', ' 가나다'), steps('다', ' ', ' 가나다')]
  const frame = (tick: number) => reels.map((r) => r[Math.min(tick, r.length) - 1]).join('')
  expect(frame(1)).toBe('BB나 ')
  expect(frame(2)).toBe('BC다 ')
  expect(frame(25)).toBe('BZ다 ')
})

it('can retarget at any stop without replaying the old trip', () => {
  const [first] = steps('A', 'Z')
  expect(steps(first, 'D')).toEqual(['C', 'D'])
  expect(steps(first, 'B')).toEqual([])
  expect(steps(first, 'A').at(-1)).toBe('A')
})

it.each([1, 2, 3, 4, 5])('keeps all 25 stops on the %is timeline at 17ms frame intervals', (seconds) => {
  const trip = steps('A', 'Z')
  expect(trip).toHaveLength(25)
  const step = seconds * 40
  const offset = reelClock(0, step)
  const stops = []
  for (let now = 0; now <= seconds * 1000 + 17; now += 17) {
    const late = offset(now)
    if (late === undefined) continue
    stops.push(now)
    expect(late).toBeGreaterThanOrEqual(0)
    expect(late).toBeLessThan(17)
    expect(now - late).toBe(stops.length * step)
  }
  expect(stops).toHaveLength(trip.length)
  expect(stops[24] - seconds * 1000).toBeLessThan(17)
})

it('allows time for the next physical turn after a stalled frame', () => {
  const offset = reelClock(100, 40)
  expect(offset(139)).toBeUndefined()
  expect(offset(400)).toBe(20)
  expect(offset(419)).toBeUndefined()
  expect(offset(420)).toBe(0)
})
