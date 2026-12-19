import { expect, it, vi } from 'vitest'
import { savePreview } from './offline.ts'

it('registers only in the preview scope and waits for activation, allowing retry after a broken install', async () => {
  const worker = Object.assign(new EventTarget(), { state: 'installing' })
  const register = vi.fn(async () => ({ installing: worker }))
  vi.stubGlobal('navigator', { serviceWorker: { register } })
  try {
    let result = savePreview()
    await Promise.resolve()
    expect(register).toHaveBeenCalledWith('/train-preview/sw.js', { scope: '/train-preview/' })
    worker.state = 'redundant'
    worker.dispatchEvent(new Event('statechange'))
    expect(await result).toBe(false)
    worker.state = 'installing'
    result = savePreview()
    await Promise.resolve()
    worker.state = 'activated'
    worker.dispatchEvent(new Event('statechange'))
    expect(await result).toBe(true)
  } finally {
    vi.unstubAllGlobals()
  }
})

it('handles an already active install and denied storage', async () => {
  const register = vi
    .fn()
    .mockResolvedValueOnce({ active: { state: 'activated' } })
    .mockRejectedValueOnce(new Error())
  vi.stubGlobal('navigator', { serviceWorker: { register } })
  try {
    expect(await savePreview()).toBe(true)
    expect(await savePreview()).toBe(false)
  } finally {
    vi.unstubAllGlobals()
  }
})
