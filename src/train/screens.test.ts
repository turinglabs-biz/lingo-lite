import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it, vi } from 'vitest'
import { Board } from './Board.tsx'
import { Checkout } from './Checkout.tsx'
import { Home, Show } from './Lookup.tsx'
import { lessons, recommend, type Completed } from './foundations.ts'
import { Lesson } from './Lesson.tsx'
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

it('offers lookup, practice and every Start Here lesson without prerequisites and keeps Show for sayable Expressions only', () => {
  const home = (completed: Completed) =>
    renderToStaticMarkup(createElement(Home, { query: '', setQuery() {}, open() {}, show() {}, completed }))
  const html = home({})
  expect(html.indexOf('type="search"')).toBeLessThan(html.indexOf('Which exit number?'))
  for (const text of ['Train practice', 'Shop and pay', 'Which exit number?', 'train station']) expect(html).toContain(text)
  const start = html.slice(html.indexOf('aria-label="Start here"'))
  expect([...start.matchAll(/<b>([^<]+)<\/b>/g)].map((m) => m[1])).toEqual(lessons.map((l) => l.title))
  expect(start).toMatch(/Say these first<\/b><span class="sub">Next<\/span>/)
  expect(start).toMatch(/Numbers<\/b><span class="sub">Sample only<\/span>/)
  expect(start).toMatch(/Months and dates<\/b><span class="sub">Reference only<\/span>/)
  expect(html).not.toContain('Passed')
  const later = home({ greetings: true, patterns: true })
  expect(later).toMatch(/Say these first<\/b><span class="sub">Passed<\/span>/)
  expect(later).toMatch(/Numbers<\/b><span class="sub">Next · Sample only<\/span>/)
  expect(later).toMatch(/Build a useful sentence<\/b><span class="sub">Passed<\/span>/)
  const show = (id: string) => renderToStaticMarkup(createElement(Show, { expression: phrase(id) }))
  for (const text of ['lang="ko"', '몇 번 출구예요?', 'Which exit number?', 'Listen', 'Slow'])
    expect(show('which-exit')).toContain(text)
  expect(show('go-straight-right-heard')).toBe('')
})

const lesson = (id: string, step?: 'listen' | 'say' | 'passed', completed: Completed = {}) =>
  renderToStaticMarkup(
    createElement(Lesson, { lesson: lessons.find((l) => l.id === id)!, step, completed, check() {}, pick() {}, open() {} }),
  )

it('keeps the Sino-Korean 1–5 sample first, labels missing counting material and hides references in details', () => {
  const html = lesson('numbers')
  expect([...html.matchAll(/lang="ko">([^<]+)</g)].slice(0, 5).map((m) => m[1])).toEqual(['일', '이', '삼', '사', '오'])
  expect(html).toContain('Sino-Korean')
  expect(html).toContain('role="note"')
  expect(html).toContain('Practice won’t complete Numbers.')
  expect(html.indexOf('<details')).toBeGreaterThan(html.indexOf('lang="ko">오<'))
  for (const title of ['Zero in a string of digits', 'Count things · 1–10', 'People and hours']) expect(html).toContain(title)
  expect(html).toContain('Start checks')
  const passed = lesson('numbers', 'passed')
  expect(passed).toContain('Both checks passed')
  expect(passed).toContain('Practice only')
  expect(passed).not.toContain('Lesson complete')
})

it('shows dates as labelled reference without checks, and tells a passed learner what comes next', () => {
  const dates = lesson('dates')
  expect(dates).toContain('Checks and completion are off.')
  expect(dates).not.toContain('Start checks')
  const greetings = lesson('greetings', 'passed', { greetings: true })
  expect(greetings).toContain('Lesson complete')
  expect(greetings).toContain('Next: Numbers')
  expect(greetings).toContain('Practise again')
  const listen = lesson('greetings', 'listen')
  expect(listen).toContain('Check 1 / 2')
  expect(listen).toContain('Which did you hear?')
  const say = lesson('patterns', 'say')
  expect(say).toContain('Ask where the bathroom is.')
  expect(say).toContain('I said it')
  expect(say).not.toContain('화장실')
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

const start = { page: 'home' as const, completed: {} }
const listen = (pick: string) => ({ step: 'listen' as const, pick })
const say = (pick: string) => ({ step: 'say' as const, pick })

it.each([
  ['greetings', 'slowly-please', 'help-me-please'],
  ['days', 'three-oclock', 'what-time-open'],
  ['patterns', 'english-menu', 'bathroom-where'],
] as const)('requires both checks for %s, retries just the missed question and remembers earlier passes', (id, heard, said) => {
  const study = navigate(start, id)
  expect(navigate(study, listen(heard))).toEqual(study)
  const first = navigate(study, 'check')
  expect(first.step).toBe('listen')
  expect(navigate(first, say(said))).toEqual(first)
  expect(navigate(first, listen(said))).toEqual(first)
  const second = navigate(first, listen(heard))
  expect(second.step).toBe('say')
  expect(navigate(second, say(heard))).toEqual(second)
  expect(navigate(navigate(second, 'home'), id)).toEqual(study)
  const passed = navigate(second, say(said))
  expect(passed.completed).toEqual({ [id]: true })
  expect(recommend(passed.completed)?.id).toBe(id === 'greetings' ? 'numbers' : 'greetings')
  expect(navigate(passed, id).completed).toEqual(passed.completed)
})

it('allows counting practice without credit for missing material and keeps dates reference only', () => {
  const dates = navigate(start, 'dates')
  expect(navigate(dates, 'check')).toEqual(dates)
  const first = navigate(navigate(start, 'numbers'), 'check')
  expect(navigate(first, listen('sino-4'))).toEqual(first)
  const second = navigate(first, listen('sino-3'))
  expect(second.step).toBe('say')
  expect(navigate(second, say('sino-3'))).toEqual(second)
  expect(navigate(second, say('sino-4'))).toMatchObject({ step: 'passed', completed: {} })
  expect(navigate(navigate(second, 'practice'), say('sino-4')).completed).toEqual({})
})

it('makes the short guide and all three checkout modes available without a lesson gate', () => {
  const html = renderToStaticMarkup(createElement(Preview, { installed: true, shop: true }))
  for (const action of ['Quick guide', 'Watch', 'Guided play', 'Free play']) expect(html).toContain(action)
  const session = { page: 'shop' as const, completed: { greetings: false, numbers: false } }
  for (const page of ['guide', 'watch', 'guided', 'free'] as const) {
    const practice = navigate(session, page)
    expect(navigate(practice, say('sino-4')).completed).toEqual({ greetings: false, numbers: false })
  }
})
