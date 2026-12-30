import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, expect, it, vi } from 'vitest'
import type { InstallState } from './types.ts'

// What the button and each row show. Taps need a browser.

const packs = [
  { id: 'lab', name: 'Lab language', flag: '🧪', manifest: 'lab.json' },
  { id: 'plain', name: 'Plain language', manifest: 'plain.json' },
]

async function picker(active = 'ko') {
  vi.resetModules()
  vi.doMock('./registry.ts', () => ({
    downloadablePacks: packs,
    packName: (id: string) => (id === 'ko' ? 'Korean' : packs.find((p) => p.id === id)!.name),
    download() {},
  }))
  vi.doMock('./active.ts', () => ({ KOREAN: 'ko', activePackId: () => active }))
  return import('./LanguagePicker.tsx')
}

afterEach(() => {
  vi.doUnmock('./registry.ts')
  vi.doUnmock('./active.ts')
})

async function row(id: string, state?: InstallState, active = 'ko', opening?: string) {
  const { LanguageRows } = await picker(active)
  const html = renderToStaticMarkup(createElement(LanguageRows, { active, opening, states: new Map([['lab', state]]), onSwitch() {}, onDownload() {} }))
  return html.match(new RegExp(`<li[^>]*data-pack="${id}".*?</li>`))![0]
}
const buttons = (html: string) => [...html.matchAll(/<button[^>]*>(.*?)<\/button>/g)].map((m) => m[1])

it.each([['ko', 'Korean', '🇰🇷'], ['lab', 'Lab language', '🧪'], ['plain', 'Plain language', undefined]])('names the button after %s and hides its flag', async (id, name, flag) => {
  const { default: LanguageButton } = await picker(id)
  const html = renderToStaticMarkup(createElement(LanguageButton))
  expect(html).toContain(`aria-label="Language, ${name}"`)
  expect(html).toContain('aria-haspopup="dialog"')
  expect(html).toContain(`<span>${name}</span>`)
  if (flag) expect(html).toContain(`<span aria-hidden="true">${flag}</span>`)
  else expect(html).not.toContain('aria-hidden')
})

it('lists Korean first, one row per language', async () => {
  const { LanguageRows } = await picker()
  const html = renderToStaticMarkup(createElement(LanguageRows, { active: 'ko', states: new Map(), onSwitch() {}, onDownload() {} }))
  expect(html).toContain('aria-label="Languages"')
  expect([...html.matchAll(/data-pack="(\w+)"/g)].map((m) => m[1])).toEqual(['ko', 'lab', 'plain'])
})

it.each<[string, InstallState | undefined, string, string[]]>([
  ['not downloaded', undefined, 'Not downloaded', ['Download Lab language']],
  ['ready', { state: 'ready', version: '1', bytes: 10 }, 'Ready offline', ['Switch to Lab language']],
  ['starting a download', { state: 'downloading', done: 0, total: 0 }, 'Downloading…', []],
  ['downloading', { state: 'downloading', done: 3, total: 20 }, 'Downloading · 3 of 20 files', []],
  ['failed', { state: 'failed', error: 'No connection.' }, 'Unavailable · No connection.', ['Retry Lab language']],
])('shows a pack that is %s', async (_, state, status, offers) => {
  const html = await row('lab', state)
  expect(html).toContain(`>${status}</span>`)
  expect(buttons(html)).toEqual(offers)
  expect(html.includes('role="status"')).toBe(state?.state === 'downloading')
})

it('keeps Korean ready without any install state', async () => {
  const html = await row('ko', undefined, 'lab')
  expect(html).toContain('>Ready offline</span>')
  expect(buttons(html)).toEqual(['Switch to Korean'])
})

it.each(['ko', 'lab'])('offers nothing on the active row, %s', async (id) => {
  const html = await row(id, { state: 'ready', version: '1', bytes: 10 }, id)
  expect(html).toContain('>In use</span>')
  expect(buttons(html)).toEqual([])
})

it('says a language is opening and marks its button disabled', async () => {
  const html = await row('lab', { state: 'ready', version: '1', bytes: 10 }, 'ko', 'lab')
  expect(html).toContain('role="status">Opening…</span>')
  expect(html).toContain('aria-disabled="true"')
})
