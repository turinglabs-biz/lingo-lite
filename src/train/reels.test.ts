import { expect, it } from 'vitest'
import { steps } from './reels.ts'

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
