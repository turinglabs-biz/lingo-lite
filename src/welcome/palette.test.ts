// The landing and the signed-in app share one cobalt and ice palette (spec: Visual direction). These read the real
// stylesheets, so a color change that breaks contrast or drifts to green or yellow fails here.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

type Vars = Record<string, string>

/** The custom properties of the first `:root` block, and of the dark-scheme `:root` block over them. */
function palette(file: string): { light: Vars; dark: Vars } {
  const css = readFileSync(file, 'utf8')
  const vars = (block: string) => Object.fromEntries([...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\b/gi)].map((m) => [m[1], m[2].toLowerCase()]))
  const light = vars(css.match(/:root\s*\{([^}]*)\}/)![1])
  // The landing is one dark board in both schemes.
  const dark = vars(css.match(/prefers-color-scheme:\s*dark\)\s*\{\s*:root\s*\{([^}]*)\}/)?.[1] ?? '')
  return { light, dark: { ...light, ...dark } }
}

const channel = (v: number) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => channel(parseInt(hex.slice(i, i + 2), 16) / 255))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a: string, b: string) {
  const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p)
  return (x + 0.05) / (y + 0.05)
}
function hue(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const d = max - min
  if (!d) return { h: 0, s: 0 }
  const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return { h: (h * 60 + 360) % 360, s: d / (1 - Math.abs(max + min - 1)) }
}

const app = palette('src/styles.css')
const landing = palette('src/welcome/welcome.css')

// Text needs 4.5:1. Buttons and focus rings, as non-text contrast, need 3:1.
const appPairs: [string, string, number][] = [
  ['text', 'bg', 4.5], ['text', 'surface', 4.5], ['muted', 'bg', 4.5], ['muted', 'surface', 4.5],
  ['accent', 'bg', 4.5], ['accent', 'surface', 4.5], ['accent', 'accent-soft', 4.5], ['on-accent', 'accent', 4.5],
  ['seal', 'seal-soft', 4.5], ['seal', 'surface', 4.5], ['gold', 'surface', 3], ['accent', 'line', 3],
]
const landingPairs: [string, string, number][] = [
  // Glyphs on every shade of a flap, rail labels and text on the wall, and each button.
  ['ice', 'flap', 4.5], ['ice', 'flap-top', 4.5], ['ice', 'flap-bottom', 4.5], ['ice', 'wall', 4.5], ['haze', 'wall', 4.5],
  ['ink', 'ice', 4.5], ['ink', 'haze', 4.5],
]

describe.each([
  ['the signed-in app', app, appPairs],
  ['the public landing', landing, landingPairs],
] as const)('%s palette', (_, { light, dark }, pairs) => {
  it.each([['light', light], ['dark', dark]] as const)('meets contrast in the %s scheme', (_, vars) => {
    for (const [fg, bg, min] of pairs) {
      expect(vars[fg], fg).toBeDefined()
      expect(vars[bg], bg).toBeDefined()
      expect(contrast(vars[fg], vars[bg]), `${fg} ${vars[fg]} on ${bg} ${vars[bg]}`).toBeGreaterThanOrEqual(min)
    }
  })

  it('has no green and no yellow', () => {
    for (const [name, value] of [...Object.entries(light), ...Object.entries(dark)]) {
      const { h, s } = hue(value)
      expect(s > 0.25 && h >= 30 && h <= 195, `--${name} ${value} is green or yellow`).toBe(false)
    }
  })
})

it('shares the cobalt and ice of the board with the app', () => {
  const cobalt = hue(landing.light.flap).h
  for (const app_ of [app.light, app.dark])
    for (const name of ['accent', 'bg', 'line', 'gold', 'heat-4']) expect(Math.abs(hue(app_[name]).h - cobalt), name).toBeLessThan(15)
  expect(app.light['on-accent']).toBe(landing.light.ice)
  expect(app.light.text).toBe(landing.light.ink)
})

it('gives the browser and the installed app the same background as the page', () => {
  const html = readFileSync('index.html', 'utf8')
  expect(html).toContain(`content="${app.light.bg}" media="(prefers-color-scheme: light)"`)
  expect(html).toContain(`content="${app.dark.bg}" media="(prefers-color-scheme: dark)"`)
  expect(readFileSync('vite.config.ts', 'utf8')).toContain(`theme_color: '${app.light.bg}'`)
  expect(readFileSync('welcome/index.html', 'utf8')).toContain(`name="theme-color" content="${landing.light.wall}"`)
})
