import { expect, it, vi } from 'vitest'

it('withholds the listen question on playback failure and retries the real Clip without device speech', async () => {
  const play = vi.fn().mockRejectedValueOnce(new Error('offline miss')).mockResolvedValue(undefined)
  const speak = vi.fn()
  const audio = { play, src: '' }
  vi.stubGlobal('Audio', class { constructor() { return audio } })
  vi.stubGlobal('speechSynthesis', { speak })
  vi.stubGlobal('SpeechSynthesisUtterance', class {})
  try {
    const { startRecording, playClip } = await import('../audio/player.ts')
    expect(await startRecording('slowly-please', 'normal')).toBe(false)
    expect(speak).not.toHaveBeenCalled()
    const normal = audio.src
    expect(normal).toMatch(/^\/audio\/(female|male)\/slowly-please\.mp3$/)
    expect(await startRecording('slowly-please', 'slow')).toBe(true)
    expect(audio.src).toBe(normal.replace('.mp3', '.slow.mp3'))
    play.mockRejectedValueOnce(new Error('ordinary playback miss'))
    await playClip('hello', 'normal')
    expect(speak).toHaveBeenCalledOnce()
  } finally {
    vi.unstubAllGlobals()
  }
})
