import { expect, it } from 'vitest'
import { isPrivateHost, PREVIEW, previewName, stored } from './preview.ts'

const LIVE = [
  'lingo-lite', 'lingo-lite.pack.lab', 'lingo-lite-loop', 'lingo-lite-loop.ko', 'lingo-lite.started', 'lingo-lite.pack', 'lingo-lite.packs',
  'lingo-lite.quiet', 'lingo-lite.reference.a',
  'echo', 'echo-lab.attempts', 'echo-lab.tester', 'echo-lab.model', 'echo-lab.on', 'echo-lab.clip-check',
]

it('has the learning loop in the ordinary build, under the plain names', () => {
  expect([PREVIEW, __R12_ENABLED__, __R12_RECOVERY__, __R12_FIXTURE__]).toEqual([true, true, false, null])
  expect(LIVE.map(stored)).toEqual(LIVE)
})

it('gives the preview a separate name for everything', () => {
  const names = LIVE.map(previewName)
  expect(names.every((n) => /^lingo-lite-preview(\.|-|$)/.test(n))).toBe(true)
  expect(new Set([...names, ...LIVE]).size).toBe(LIVE.length * 2)
})

it('runs a preview only on this computer or a private network', () => {
  for (const host of ['localhost', '127.0.0.1', '[::1]', '192.168.1.20', '10.0.0.4', '172.16.0.1', '172.31.9.9']) expect(isPrivateHost(host), host).toBe(true)
  for (const host of ['lingolite.turinglabs.online', 'lingolite.turinglabs.online.', 'localhost.example.com', '192.168.1.20.example.com', '172.32.0.1', '11.0.0.1', '8.8.8.8', '']) {
    expect(isPrivateHost(host), host).toBe(false)
  }
})
