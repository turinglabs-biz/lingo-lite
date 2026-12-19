import { expect, it, vi } from 'vitest'
import { spin, steps } from './reels.ts'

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

it('stops each cell on its own tick and cancels pending steps when motion is disabled', () => {
  vi.useFakeTimers()
  try {
    const short = vi.fn(),
      long = vi.fn(),
      canceled = vi.fn()
    spin('A', 'B', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', short)
    spin('A', 'Z', 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', long)
    const stop = spin('A', 'D', 'ABCD', canceled)
    vi.advanceTimersToNextTimer()
    expect(short).toHaveBeenLastCalledWith('B')
    expect(long).toHaveBeenLastCalledWith('B')
    stop()
    vi.advanceTimersToNextTimer()
    expect(long).toHaveBeenLastCalledWith('C')
    vi.runAllTimers()
    expect(short).toHaveBeenCalledOnce()
    expect(canceled).toHaveBeenCalledOnce()
    expect(long).toHaveBeenCalledTimes(25)
    expect(long).toHaveBeenLastCalledWith('Z')
    expect(vi.getTimerCount()).toBe(0)
  } finally {
    vi.useRealTimers()
  }
})
