import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const registerSW = vi.hoisted(() => vi.fn())
vi.mock('virtual:pwa-register', () => ({ registerSW }))

const RUNNING = '/assets/app-abc123.js'
const page = (src: string) => new Response(`<script type="module" crossorigin src="${src}"></script>`)
const reload = vi.fn()

/** Registers as a page does, then lets a new worker take over. */
async function takeOver(answer: () => Promise<Response>, running: string | null = RUNNING) {
  vi.stubGlobal('document', { querySelector: () => running && { getAttribute: () => running } })
  vi.stubGlobal('location', { reload })
  vi.stubGlobal('fetch', vi.fn(answer))
  const { keepOffline } = await import('./worker.ts')
  keepOffline()
  keepOffline()
  expect(registerSW).toHaveBeenCalledTimes(1)
  registerSW.mock.calls[0][0].onNeedReload()
  await new Promise((resolve) => setTimeout(resolve, 10))
}

beforeEach(() => {
  vi.resetModules()
  registerSW.mockClear()
  reload.mockClear()
})
afterEach(() => vi.unstubAllGlobals())

it('keeps a page that already runs the build the new worker serves', async () => {
  await takeOver(async () => page(RUNNING))
  expect(reload).not.toHaveBeenCalled()
})

it.each<[string, () => Promise<Response>, (string | null)?]>([
  ['the new worker serves other code', async () => page('/assets/app-def456.js')],
  ['the page can’t be read', async () => { throw new TypeError('offline') }],
  ['the answer is an error', async () => new Response(`"${RUNNING}"`, { status: 500 })],
  ['this page’s own build is unknown', async () => page(RUNNING), null],
])('reloads once when %s', async (_, answer, running) => {
  await takeOver(answer, running)
  expect(reload).toHaveBeenCalledTimes(1)
})
