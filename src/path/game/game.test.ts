import { readFileSync } from 'node:fs'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { labContent, labManifest } from '../../../scripts/lab-pack.ts'
import { validatePack } from '../../packs/validate.ts'
import { weekOf, type DayStatus } from '../calendar.ts'
import { PATH } from '../lesson.ts'
import { celebrated } from '../ResultScreen.tsx'
import type { DayReward } from '../store.ts'
import { Reward } from './Reward.tsx'
import { Scene } from './Scene.tsx'
import { PLACE, praise, sceneOf, type SceneId } from './scenes.ts'
import { Tiles } from './Tiles.tsx'
import { FreezeMeter, Week } from './Week.tsx'

const css = readFileSync('src/path/game/game.css', 'utf8')
const text = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()

describe('scenes', () => {
  it('gives every Korean lesson a place of its own, never the fallback', () => {
    for (const { id } of PATH) expect(sceneOf(id), id).not.toBe('journey')
    expect(sceneOf('a-lesson-added-later')).toBe('journey')
  })
  it('draws every place', () => {
    for (const id of Object.keys(PLACE) as SceneId[]) expect(renderToStaticMarkup(createElement(Scene, { id })), id).toMatch(/aria-hidden="true".*<(rect|path)/)
  })
})

describe('the week', () => {
  const days = new Map<string, DayStatus>([['2027-03-01', 'practised'], ['2027-03-02', 'frozen'], ['2027-03-03', 'practised']])
  it('runs from Monday to Sunday, across a month’s end', () => {
    expect(weekOf('2027-03-03', days, '2027-03-03').map((c) => c.date)).toEqual(['2027-03-01', '2027-03-02', '2027-03-03', '2027-03-04', '2027-03-05', '2027-03-06', '2027-03-07'])
    expect(weekOf('2027-01-01', new Map(), '2027-01-01').map((c) => c.date)).toEqual(['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'])
  })
  it('says in words what its stamps show', () => {
    expect(renderToStaticMarkup(createElement(Week, { days, date: '2027-03-03', today: '2027-03-03' }))).toContain('aria-label="This week: Monday practised, Tuesday streak frozen, Wednesday practised"')
    expect(renderToStaticMarkup(createElement(Week, { days: new Map(), date: '2027-03-03', today: '2027-03-03' }))).toContain('no practice yet')
  })
})

it('counts days to a freeze, and says when one is earned or there is no room', () => {
  const meter = (props: Parameters<typeof FreezeMeter>[0]) => renderToStaticMarkup(createElement(FreezeMeter, props))
  expect(text(meter({ toward: 3, freezes: 0 }))).toBe('3 of 7 days to a freeze')
  expect(text(meter({ toward: 3, freezes: 2 }))).toBe('3 of 7 days to another freeze')
  expect(meter({ toward: 0, freezes: 1, earned: 'kept' }).match(/class="on"/g)).toHaveLength(7)
  expect(text(meter({ toward: 0, freezes: 1, earned: 'kept' }))).toBe('Freeze earned. 1 of 5 freezes held.')
  expect(text(meter({ toward: 0, freezes: 5, earned: 'full' }))).toContain('already hold all 5')
})

it('turns only the tiles that change, and keeps them out of a screen reader', () => {
  const html = renderToStaticMarkup(createElement(Tiles, { text: '20', from: '19' }))
  expect(html).toContain('aria-hidden="true"')
  expect(html.match(/tile-leaf/g)).toHaveLength(2)
  expect(renderToStaticMarkup(createElement(Tiles, { text: '12', from: '11' })).match(/tile-leaf/g)).toHaveLength(1)
})

it('says everything of the finish in text', () => {
  const reward: DayReward = {
    date: '2027-03-07', streak: 7, freezes: 1, toward: 0, freeze: 'kept', days: new Map([['2027-03-07', 'practised']]),
    awards: [{ id: 'first-freeze', date: '2027-03-07' }],
  }
  const html = renderToStaticMarkup(createElement(Reward, { reward, title: 'Daily goal complete', children: null }))
  const spoken = text(html.replace(/<span class="tiles[^>]*aria-hidden="true">.*?<\/span>(?=<p|<span><span class="sr")/g, ''))
  for (const part of ['jal-hae-sseo-yo, well done', 'Daily goal complete', '7 day streak', 'Freeze earned. 1 of 5 freezes held.', 'First freeze earned.']) expect(spoken).toContain(part)
})

describe('which finish celebrates', () => {
  const first = { id: 'first-day', date: '2027-03-01', finish: 'a' }
  const path = { id: 'path:mock:1', date: '2027-03-01', finish: 'b', edition: '1', packName: 'Mock' }
  const reward = { awards: [first] }
  it('is the one that claimed the day, with the day’s achievement even if another tab’s lesson earned it', () => {
    expect(celebrated({ celebrate: true, fresh: true, awards: [first], reward })).toEqual([first])
    expect(celebrated({ celebrate: true, fresh: false, awards: [], reward })).toEqual([first])
  })
  it('is never the other tab, which only earned the day’s achievement', () => {
    expect(celebrated({ celebrate: false, fresh: true, awards: [first], reward })).toBeUndefined()
    expect(celebrated({ celebrate: false, fresh: false, awards: [], reward })).toBeUndefined()
  })
  it('is also a path completed later that day, once', () => {
    expect(celebrated({ celebrate: false, fresh: true, awards: [path], reward })).toEqual([path])
    expect(celebrated({ celebrate: false, fresh: false, awards: [path], reward })).toBeUndefined()
    expect(celebrated({ celebrate: true, fresh: true, awards: [path], reward: { awards: [first, path] } })).toEqual([first, path])
  })
})

describe('a language’s own praise', () => {
  it('is Korean only for Korean', () => expect(praise()).toMatchObject({ text: '잘했어요!', lang: 'ko' }))
  it('has to fit one row of tiles and have a meaning', () => {
    const withPraise = (own: { text: string; meaning: string }) => validatePack({ ...labContent, praise: own }, labManifest()).filter((p) => p.startsWith('praise'))
    expect(withPraise({ text: 'よくできた！', meaning: 'yoku dekita, well done' })).toEqual([])
    expect(withPraise({ text: 'far too long for it', meaning: 'x' })).toHaveLength(1)
    expect(withPraise({ text: 'Good', meaning: ' ' })).toHaveLength(1)
  })
})

describe('game.css', () => {
  const still = css.slice(0, css.indexOf('/* Motion */'))
  const moving = css.slice(css.indexOf('/* Motion */'))
  it('keeps every animation behind “no preference”, so the finished picture is the default', () => {
    expect(still).not.toMatch(/animation|transition|@keyframes/)
    expect(moving).toMatch(/^\/\* Motion \*\/\s*@media \(prefers-reduced-motion: no-preference\)/)
  })
  it('never moves for more than five seconds or without end', () => {
    expect(moving).not.toContain('infinite')
    const seconds = (v: string) => parseFloat(v)
    for (const [, rule] of moving.matchAll(/animation: ([^;]+);/g)) {
      for (const one of rule.replace(/\([^()]*(\([^()]*\))?[^()]*\)/g, '').split(',')) {
        const [length = 0, delay = 0] = [...one.matchAll(/([\d.]+)s\b/g)].map((m) => seconds(m[1]))
        const times = Number(/\s(\d+)(?=\s|$)/.exec(one.replace(/[\d.]+s\b/g, ''))?.[1] ?? 1)
        expect(length * times + delay, one).toBeLessThanOrEqual(5)
      }
    }
  })
  it('is readable: text on each of its colors', () => {
    const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
    const light = (hex: string) => [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255)).reduce((sum, c, i) => sum + c * [0.2126, 0.7152, 0.0722][i], 0)
    const contrast = (a: string, b: string) => (Math.max(light(a), light(b)) + 0.05) / (Math.min(light(a), light(b)) + 0.05)
    const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2]]))
    const day = vars(still.slice(0, still.indexOf('@media')))
    const dark = { ...day, ...vars(still.slice(still.indexOf('@media'), still.indexOf('.path-home h1'))) }
    const night = vars(/\n\.reward \{([^}]*)\}/.exec(still)![1])
    for (const v of [day, dark]) for (const [fg, bg] of [['on-fire', 'fire'], ['jade-text', 'jade-soft'], ['on-ice', 'ice']]) expect(contrast(v[fg], v[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    for (const fg of ['text', 'muted']) for (const bg of ['bg', 'surface']) expect(contrast(night[fg], night[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    expect(contrast(night.accent, night['accent-soft'])).toBeGreaterThanOrEqual(4.5)
    // The praise and its meaning sit on the lightest part of the night.
    for (const fg of ['#f2f6ff', night.muted]) expect(contrast(fg, '#2b4db3')).toBeGreaterThanOrEqual(4.5)
    for (const flap of ['#17307f', '#2446a6', '#2a4db8', '#3a63d6']) expect(contrast('#f2f6ff', flap)).toBeGreaterThanOrEqual(4.5)
    expect(contrast(vars(':root{--h:#146a51}').h, '#ffffff'), 'Daily goal complete on Home').toBeGreaterThanOrEqual(4.5)
  })
})
