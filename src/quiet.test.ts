import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'

// Quiet's rules without a browser. Real screens are in scripts/loop-browser.mjs.

class FakeAudio extends EventTarget {
  src = ''
  played: string[] = []
  pauses = 0
  async play() { this.played.push(this.src) }
  pause() { this.pauses++ }
}

let stored: Map<string, string>
let audio: FakeAudio

beforeEach(() => {
  stored = new Map()
  audio = new FakeAudio()
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => stored.get(k) ?? null,
    setItem: (k: string, v: string) => void stored.set(k, v),
    removeItem: (k: string) => void stored.delete(k),
  })
  vi.stubGlobal('Audio', function () { return audio })
})

afterEach(() => {
  vi.doUnmock('./preview.ts')
  vi.unstubAllGlobals()
  vi.resetModules()
})

/** The app's modules as the preview build runs them. */
async function preview() {
  vi.resetModules()
  vi.doMock('./preview.ts', async (original) => {
    const real = await original<typeof import('./preview.ts')>()
    return { ...real, PREVIEW: true, stored: real.previewName }
  })
  return { quiet: await import('./quiet.ts'), player: await import('./audio/player.ts') }
}

it('is off until it is chosen in the released build, and then holds under its plain name', async () => {
  vi.resetModules()
  const quiet = await import('./quiet.ts')
  const player = await import('./audio/player.ts')
  expect(quiet.isQuiet()).toBe(false)
  expect(stored.size).toBe(0)
  await player.autoPlayClip('hello', 'normal')
  expect(audio.played).toHaveLength(1)
  quiet.setQuiet(true)
  expect([...stored]).toEqual([['lingo-lite.quiet', '1']])
  await player.autoPlayClip('hello', 'normal')
  expect(audio.played).toHaveLength(1)
  await player.playClip('hello', 'normal')
  expect(audio.played).toHaveLength(2)
  vi.resetModules()
  expect((await import('./quiet.ts')).isQuiet()).toBe(true)
})

it('stops what is playing, blocks only automatic sound, and can be turned off again', async () => {
  const { quiet, player } = await preview()
  await player.autoPlayClip('hello', 'normal')
  expect([audio.played.length, audio.pauses]).toEqual([1, 0])
  quiet.setQuiet(true)
  expect(audio.pauses).toBe(1)
  await player.autoPlayClip('hello', 'normal')
  expect(audio.played).toHaveLength(1)
  await player.playClip('hello', 'slow')
  expect(audio.played).toHaveLength(2)
  quiet.setQuiet(false)
  await player.autoPlayClip('hello', 'normal')
  expect(audio.played).toHaveLength(3)
})

it('is known as soon as the app opens, under the preview’s own name', async () => {
  const first = await preview()
  first.quiet.setQuiet(true)
  expect([...stored]).toEqual([['lingo-lite-preview.quiet', '1']])
  const reopened = await preview()
  expect(reopened.quiet.isQuiet()).toBe(true)
})

it('writes a Listen question out in Quiet, and offers no microphone', async () => {
  const { quiet } = await preview()
  const { ListenQuestion } = await import('./session/questions.tsx')
  const { EchoBar } = await import('./echo/EchoMic.tsx')
  const listen = () =>
    renderToStaticMarkup(createElement(ListenQuestion, { expressionId: 'hello', introduced: new Set<string>(), options: ['hello', 'sorry'], onAnswer() {}, onNext() {} }))
  expect(listen()).not.toContain('안녕하세요')
  quiet.setQuiet(true)
  expect(listen()).toContain('안녕하세요')
  expect(listen()).toContain('aria-label="Play"')
  expect(renderToStaticMarkup(createElement(EchoBar, { expressionId: 'hello' }))).toBe('')
})
