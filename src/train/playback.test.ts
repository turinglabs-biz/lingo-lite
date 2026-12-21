import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { play, repair, stop } from './playback.tsx'

class AudioStub {
  src = ''
  onended?: () => void
  pause() {}
  play = vi.fn(async () => {})
}

const audio = new AudioStub()

beforeEach(() => {
  vi.stubGlobal(
    'Audio',
    class {
      constructor() {
        return audio
      }
    },
  )
})

afterEach(() => {
  stop()
  vi.unstubAllGlobals()
})

it('plays only the requested recording and repeats the last Voice on Slow without device speech on failure', async () => {
  vi.stubGlobal('speechSynthesis', { speak: vi.fn() })
  const normal = play('which-exit')
  expect(audio.src).toMatch(/^\/audio\/(male|female)\/which-exit.mp3$/)
  const first = audio.src
  audio.onended!()
  expect(await normal).toBe('ended')
  audio.play.mockRejectedValueOnce(new Error('missing'))
  expect(await play('which-exit', 'slow')).toBe('failed')
  expect(audio.src).toBe(first.replace('.mp3', '.slow.mp3'))
  expect(speechSynthesis.speak).not.toHaveBeenCalled()
})

it('keeps speakers distinct for Repair, reveals English on request, and cancels interrupted replies', async () => {
  const reveal = vi.fn()
  const ask = (action: 'Slower' | 'Repeat' | 'English') => repair(action, 'go-straight-right-heard', reveal)
  const slow = ask('Slower')
  expect(audio.src).toBe('/audio/female/slowly-please.mp3')
  audio.onended!()
  await slow
  expect(audio.src).toBe('/audio/male/go-straight-right-heard.slow.mp3')
  const repeat = ask('Repeat')
  expect(audio.src).toBe('/audio/female/pardon.mp3')
  audio.onended!()
  await repeat
  expect(audio.src).toBe('/audio/male/go-straight-right-heard.mp3')
  const english = ask('English')
  expect(audio.src).toBe('/audio/female/speak-english.mp3')
  expect(reveal).not.toHaveBeenCalled()
  audio.onended!()
  await english
  expect(reveal).toHaveBeenCalledOnce()
  const canceled = ask('Slower')
  play('thank-you', 'normal', 'female')
  await canceled
  expect(audio.src).toBe('/audio/female/thank-you.mp3')
})

it('distinguishes a rejected Clip from a user interruption so controls can report failure', async () => {
  audio.play.mockRejectedValueOnce(new Error('blocked'))
  expect(await play('sino-1')).toBe('failed')
  const playing = play('sino-2')
  stop()
  expect(await playing).toBe('interrupted')
})
