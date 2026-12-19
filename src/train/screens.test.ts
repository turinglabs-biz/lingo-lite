import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { Board } from './Board.tsx'
import { Checkout } from './Checkout.tsx'
import { Home, Show } from './Lookup.tsx'
import { Numbers, checkNumber } from './Numbers.tsx'
import { Practice, Line } from './Practice.tsx'
import { navigate, Preview } from './Preview.tsx'
import { Say } from './Study.tsx'
import { phrase } from './content.ts'

it.each([true, false])('renders three readable rows and a single pair of controls with reduced motion %s', (reduced) => {
  vi.stubGlobal('matchMedia', () => ({ matches: reduced }))
  try {
    const html = renderToStaticMarkup(createElement(Board, { enter() {}, shop() {} }))
    expect(html).toContain('role="list"')
    expect(html).toContain('--step-time:40ms')
    expect(html).toContain('A→Z test')
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
    expect(html).toContain('aria-pressed="true">1s')
    expect(html.match(/aria-pressed="(?:true|false)">[1-5]s/g)).toHaveLength(5)
    expect(html.includes('disabled="">Replay')).toBe(reduced)
    expect(html.match(/<li>/g)).toHaveLength(3)
    expect(html).toContain('Which subway line is it?')
    expect(html).toContain('myeo-to-seo-ni-e-yo?')
    expect(html).toContain('몇 호선이에요?')
    expect(html.match(/Listen/g)).toHaveLength(1)
    expect(html.match(/Slow/g)).toHaveLength(1)
    expect(html.includes('class="reels" aria-hidden="true"')).toBe(!reduced)
    expect(html.includes('class="static"')).toBe(reduced)
    if (reduced) {
      expect(html).not.toMatch(/class="(cell|flap|half|sr)\b/)
      expect(html.match(/aria-hidden="false"/g)).toHaveLength(3)
    }
  } finally {
    vi.unstubAllGlobals()
  }
})

it('sizes each row to its longest phrase and gives only moving cells a two-sided flap', () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }))
  try {
    const html = renderToStaticMarkup(createElement(Board, { enter() {}, shop() {} }))
    const rows = html.split('</ol>')[0].split('<li>').slice(1).map((row) => row.split('class="cell"').slice(1))
    expect(rows.map((row) => row.length)).toEqual([24, 25, 9])
    // The W reel starts on A. The fixed halves expose B above A while the flap carries A over B.
    const first = rows[0][0]
    expect(first.match(/class="flap"/g)).toHaveLength(1)
    expect([...first.matchAll(/class="half (upper|lower)"><span>(.)<\/span>/g)].map((m) => m.slice(1))).toEqual([
      ['upper', 'B'],
      ['lower', 'A'],
      ['upper', 'A'],
      ['lower', 'B'],
    ])
    for (const stationary of [rows[0][5], rows[2][0]]) {
      expect(stationary).not.toContain('class="flap"')
      expect(stationary.match(/class="half /g)).toHaveLength(2)
    }
  } finally {
    vi.unstubAllGlobals()
  }
})

it('offers lookup, practice and Numbers without prerequisites and keeps Show for sayable Expressions only', () => {
  const html = renderToStaticMarkup(createElement(Home, { query: '', setQuery() {}, open() {}, show() {}, counted: false }))
  expect(html.indexOf('type="search"')).toBeLessThan(html.indexOf('Which exit number?'))
  for (const text of ['Train practice', 'Numbers', 'Which exit number?', 'train station']) expect(html).toContain(text)
  const show = (id: string) => renderToStaticMarkup(createElement(Show, { expression: phrase(id) }))
  for (const text of ['lang="ko"', '몇 번 출구예요?', 'Which exit number?', 'Listen', 'Slow'])
    expect(show('which-exit')).toContain(text)
  expect(show('go-straight-right-heard')).toBe('')
})

it('offers Shop cards before staff audio and keeps checkout-only lines out of lookup', () => {
  const html = renderToStaticMarkup(createElement(Preview, { installed: false, shop: true }))
  expect(html).toContain('Search shop phrases')
  expect(html.match(/↗/g)).toHaveLength(7)
  expect(html).toContain('Can I pay by card?')
  expect(html).toMatch(/Receipt, please.*You may hear.*Sorry, cash only.*Listen.*Slow/)
  expect(html).not.toMatch(/4,500|insert your card|Start checks/)
  expect(renderToStaticMarkup(createElement(Show, { expression: phrase('cash-only-heard') }))).toBe('')
})

it('keeps the conversation-only total visible in Watch and hidden for listening in both play modes', () => {
  const render = (mode: 'guide' | 'watch' | 'guided' | 'free') =>
    renderToStaticMarkup(createElement(Checkout, { mode, open() {} }))
  const guide = render('guide')
  expect(guide).toContain('How do you thank the clerk?')
  expect(guide).not.toContain('감사합니다')
  const watch = render('watch')
  expect(watch).toMatch(/Play all.*Clerk · Listen only.*4,500 won.*Can I pay by card.*Thank you/)
  expect(watch).not.toContain('I said it')
  for (const mode of ['guided', 'free'] as const) {
    const play = render(mode)
    expect(play).toContain('How much is the total?')
    expect(play).not.toContain(phrase('price-4500-heard').hangul)
    for (const text of ['Repeat', 'Slower', 'English', '4,500 won', '5,400 won']) expect(play).toContain(text)
  }
})

it('teaches one through five in order with both speeds before testing', () => {
  const html = renderToStaticMarkup(createElement(Numbers, { passed() {} }))
  expect(html).toContain('Sino-Korean')
  expect([...html.matchAll(/lang="ko">([^<]+)</g)].map((m) => m[1])).toEqual(['일', '이', '삼', '사', '오'])
  expect(html.match(/Listen/g)).toHaveLength(5)
  expect(html.match(/Slow/g)).toHaveLength(5)
})

it('requires both checks in sequence and allows retries', () => {
  expect(checkNumber('listen', 'sino-4')).toBe('listen')
  expect(checkNumber('listen', 'sino-3')).toBe('say')
  expect(checkNumber('say', 'sino-3')).toBe('say')
  expect(checkNumber('say', 'sino-4')).toBe('passed')
})

it('introduces the station exchange, hides options until recall and leaves Line text hidden until Repair', () => {
  const guide = renderToStaticMarkup(createElement(Practice, { count() {} }))
  expect(guide).toContain('Where is the subway station?')
  expect(guide).toContain('You may hear')
  expect(guide).toContain('Thank you')
  expect(guide).toContain('Start conversation')
  const prompt = renderToStaticMarkup(createElement(Say, { choices: ['station-where'], pick() {} }))
  expect(prompt).toContain('I said it')
  expect(prompt).not.toContain('지하철역')
  const line = renderToStaticMarkup(createElement(Line, { id: 'go-straight-right-heard' }))
  expect(line).not.toContain('intersection')
  expect(line).not.toContain('쭉')
  for (const text of ['Listen', 'Slow', 'Repeat', 'Slower', 'English']) expect(line).toContain(text)
})

it('shows only the board on arrival, and opens search directly on installed launch', () => {
  const view = (installed: boolean) => renderToStaticMarkup(createElement(Preview, { installed }))
  vi.stubGlobal('matchMedia', () => ({ matches: true }))
  try {
    expect(view(false)).toContain('Open train phrases')
    expect(view(false)).toContain('Shop and pay')
    expect(view(true)).toContain('Shop and pay')
    expect(view(false)).not.toContain('Saving for offline use')
    expect(view(true)).toContain('Saving for offline use')
    expect(view(true).indexOf('Saving for offline use')).toBeLessThan(view(true).indexOf('Which exit number?'))
    expect(view(false)).not.toContain('type="search"')
    expect(view(true)).toContain('type="search"')
    expect(view(true)).not.toContain('Departures')
    expect(view(true)).not.toContain('Passed')
  } finally {
    vi.unstubAllGlobals()
  }
})

it('leaving after the listening check or finishing practice gives no lesson credit and never alters skipped greetings', () => {
  const greetings = Object.freeze({ greetings: false })
  const start = { page: 'home' as const, completed: greetings }
  const numbers = navigate(start, 'numbers')
  expect(numbers.completed).toEqual({ greetings: false })
  expect(checkNumber('listen', 'sino-3')).toBe('say')
  const left = navigate(numbers, 'home')
  expect(left.completed).toEqual({ greetings: false })
  const guided = navigate(left, 'practice')
  expect(navigate(guided, 'numbers-passed').completed).toEqual({ greetings: false })
  expect(navigate(guided, 'numbers').completed).toEqual({ greetings: false })
  expect(navigate(numbers, 'numbers-passed').completed).toEqual({ greetings: false, numbers: true })
})

it('makes the short guide and all three checkout modes available without a lesson gate', () => {
  const html = renderToStaticMarkup(createElement(Preview, { installed: true, shop: true }))
  for (const action of ['Quick guide', 'Watch', 'Guided play', 'Free play']) expect(html).toContain(action)
  const session = { page: 'shop' as const, completed: { greetings: false, numbers: false } }
  for (const page of ['guide', 'watch', 'guided', 'free'] as const) {
    const practice = navigate(session, page)
    expect(navigate(practice, 'numbers-passed').completed).toEqual({ greetings: false, numbers: false })
  }
})
