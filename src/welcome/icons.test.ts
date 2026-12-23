// Every page and manifest points at the board's icon (scripts/icons.mjs), and the files it points at are the right ones.
import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const read = (file: string) => readFileSync(file, 'utf8')
const pngSize = (data: Buffer) => {
  expect(data.subarray(1, 4).toString()).toBe('PNG')
  return [data.readUInt32BE(16), data.readUInt32BE(20)]
}

describe('icons', () => {
  it.each([
    ['flap-192.png', 192],
    ['flap-512.png', 512],
    ['flap-maskable-512.png', 512],
    ['apple-touch-icon.png', 180],
  ])('%s is %i pixels square', (file, size) => {
    expect(pngSize(readFileSync('public/' + file))).toEqual([size, size])
  })

  it('favicon.ico holds 16, 32 and 48 pixel images', () => {
    const ico = readFileSync('public/favicon.ico')
    const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => {
      const at = 6 + 16 * i
      const start = ico.readUInt32LE(at + 12)
      return pngSize(ico.subarray(start, start + ico.readUInt32LE(at + 8)))
    })
    expect(sizes).toEqual([[16, 16], [32, 32], [48, 48]])
  })

  it('flap.svg uses the board colors and no font', () => {
    const svg = read('public/flap.svg')
    const css = read('src/welcome/welcome.css')
    const board = ['wall', 'flap-top', 'flap-bottom', 'ice', 'haze'].map((name) => css.match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`))![1])
    expect(new Set(svg.match(/#[0-9a-f]{6}/g))).toEqual(new Set(board))
    expect(svg).not.toContain('<text')
  })

  it.each(['index.html', 'welcome/index.html', 'src/train/index.html'])('%s links to icons that exist', (page) => {
    const links = [...read(page).matchAll(/<link rel="(icon|apple-touch-icon)" href="\.?\/([^"]+)"/g)]
    expect(new Set(links.map((l) => l[1]))).toEqual(new Set(['icon', 'apple-touch-icon']))
    for (const [, , file] of links) expect(existsSync('public/' + file), file).toBe(true)
  })

  it('the manifest lists icons that exist, with a separate maskable one', () => {
    const icons = [...read('vite.config.ts').matchAll(/src: '([^']+\.png)'.*/g)]
    expect(icons.map((i) => i[1])).toEqual(['flap-192.png', 'flap-512.png', 'flap-maskable-512.png'])
    for (const [line, file] of icons) {
      expect(existsSync('public/' + file), file).toBe(true)
      expect(line.includes("purpose: 'maskable'")).toBe(file.includes('maskable'))
    }
  })
})
