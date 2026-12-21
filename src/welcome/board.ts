// The departures board on the public, signed-out landing page (spec: Visual direction). Three rows, English, Say it
// and Korean, each a line of real split flaps on independent reels, with fixed Listen and Slow controls. Under reduced
// motion it is static text. The signed-in and installed app never loads this module (src/main.tsx).
import { expressionById, type Expression } from '../catalog/index.ts'
import { boardLines, glyphReel, LATIN, stepTime, steps, turnClock } from './reels.ts'

/** Broadly useful courtesy and help, never train-specific: the same three a first lesson starts with. */
export const BOARD = ['hello', 'thank-you', 'help-me-please'] as const

export const boardPhrases: Expression[] = BOARD.map((id) => {
  const e = expressionById.get(id)
  if (!e) throw new Error('Unknown board Expression: ' + id)
  return e
})

export interface BoardRow {
  label: string
  lang?: string
  reel: string
  /** Flaps per line. */
  width: number
  /** Each phrase's text as the row reads it aloud. */
  text: string[]
  /** Each phrase's board lines; every phrase has the same number of lines, each `width` wide. */
  lines: string[][]
}

function row(label: string, lang: string | undefined, text: string[], reel: string, width: number, upper: boolean): BoardRow {
  const wrapped = text.map((t) => boardLines(upper ? t.toUpperCase() : t, width))
  const count = Math.max(...wrapped.map((l) => l.length))
  const lines = wrapped.map((l) => [...l, ...Array.from({ length: count - l.length }, () => ''.padEnd(width))])
  return { label, lang, reel, width, text, lines }
}

/** The three rows. Both Latin rows share one width, the longest Romanization, so their flaps line up. */
export function boardRows(phrases = boardPhrases): BoardRow[] {
  const english = phrases.map((e) => e.english)
  const romanization = phrases.map((e) => e.romanization)
  const hangul = phrases.map((e) => e.hangul)
  const latinWidth = Math.max(...romanization.map((s) => s.length), ...english.flatMap((s) => s.split(' ').map((w) => w.length)))
  return [
    row('English', undefined, english, LATIN, latinWidth, true),
    row('Say it', 'ko-Latn', romanization, LATIN, latinWidth, true),
    row('Korean', 'ko', hangul, glyphReel(hangul), Math.max(...hangul.map((s) => s.length)), false),
  ]
}

export const boardStepMs = (rows = boardRows()) => stepTime(rows.map((r) => r.reel))

// ---------- DOM ----------

interface Cell {
  el: HTMLElement
  upper: HTMLElement
  lower: HTMLElement
  flap?: HTMLElement
  reel: string
  face: string
  target: string
}

function half(side: 'upper' | 'lower', glyph: string) {
  const el = document.createElement('span')
  el.className = `half ${side}`
  const inner = document.createElement('span')
  inner.textContent = glyph
  el.append(inner)
  return { el, glyph: inner }
}

/** Static halves show the old bottom and the new top; the leaf carries the old top over and lands the new bottom. */
function draw(cell: Cell, late: number): boolean {
  const next = steps(cell.face, cell.target, cell.reel)[0]
  cell.upper.textContent = next ?? cell.face
  cell.lower.textContent = cell.face
  cell.el.dataset.face = cell.face
  cell.flap?.remove()
  cell.flap = undefined
  if (!next) return false
  const flap = document.createElement('span')
  flap.className = 'flap'
  flap.style.setProperty('--offset', `-${late}ms`)
  flap.append(half('upper', cell.face).el, half('lower', next).el)
  cell.el.append(flap)
  cell.flap = flap
  return true
}

export interface BoardHandle {
  show: (index: number) => void
  readonly index: number
}

/**
 * Builds the board inside `root`, which already holds the header, the row list and the controls (welcome/index.html).
 * `reducedMotion` is followed live: switching it on settles every flap and shows static text.
 */
export function mountBoard(root: HTMLElement, reducedMotion: MediaQueryList): BoardHandle {
  const rows = boardRows()
  const stepMs = boardStepMs(rows)
  root.style.setProperty('--step-time', `${stepMs}ms`)
  root.dataset.stepMs = String(stepMs)
  const list = root.querySelector<HTMLOListElement>('.board-rows')!
  const count = root.querySelector<HTMLElement>('.board-count')!
  const cells: Cell[] = []
  const rowEls = rows.map((r) => {
    const li = document.createElement('li')
    const label = document.createElement('small')
    label.textContent = r.label
    const line = document.createElement('div')
    line.className = 'board-line'
    if (r.lang) line.lang = r.lang
    // Screen readers and reduced motion read the real text; the flaps are decoration.
    const spoken = document.createElement('span')
    spoken.className = 'sr'
    const still = document.createElement('div')
    still.className = 'static'
    for (const t of r.text) {
      const s = document.createElement('span')
      s.textContent = t
      still.append(s)
    }
    const reels = document.createElement('div')
    reels.className = 'reels'
    reels.setAttribute('aria-hidden', 'true')
    const rowCells = r.lines[0].map(() => {
      const lineEl = document.createElement('div')
      lineEl.className = 'reel-line'
      lineEl.style.setProperty('--cols', String(r.width))
      reels.append(lineEl)
      return Array.from({ length: r.width }, () => {
        const el = document.createElement('span')
        el.className = 'cell'
        const upper = half('upper', '')
        const lower = half('lower', '')
        el.append(upper.el, lower.el)
        lineEl.append(el)
        const cell: Cell = { el, upper: upper.glyph, lower: lower.glyph, reel: r.reel, face: '', target: '' }
        cells.push(cell)
        return cell
      })
    })
    line.append(spoken, still, reels)
    li.append(label, line)
    list.append(li)
    return { r, spoken, still, rowCells }
  })

  let index = 0
  let frame = 0
  let first = true

  function settle() {
    cancelAnimationFrame(frame)
    for (const c of cells) {
      c.face = c.target
      draw(c, 0)
    }
    root.dataset.settled = 'true'
  }

  function run() {
    cancelAnimationFrame(frame)
    const moving = new Set(cells.filter((c) => draw(c, 0)))
    if (!moving.size) return settle()
    root.dataset.settled = 'false'
    const offset = turnClock(stepMs)
    const advance = (now: number) => {
      const late = offset(now)
      if (late !== undefined) {
        for (const c of moving) {
          c.face = steps(c.face, c.target, c.reel)[0]
          if (!draw(c, late)) moving.delete(c)
        }
      }
      if (moving.size) frame = requestAnimationFrame(advance)
      else root.dataset.settled = 'true'
    }
    frame = requestAnimationFrame(advance)
  }

  function show(i: number) {
    index = (i + boardPhrases.length) % boardPhrases.length
    count.textContent = `${String(index + 1).padStart(2, '0')} / ${String(boardPhrases.length).padStart(2, '0')}`
    root.dataset.phrase = BOARD[index]
    for (const { r, spoken, still, rowCells } of rowEls) {
      spoken.textContent = r.text[index]
      ;[...still.children].forEach((s, k) => s.setAttribute('aria-hidden', String(k !== index)))
      rowCells.forEach((lineCells, l) =>
        lineCells.forEach((c, k) => {
          c.target = r.lines[index][l][k]
          // A fresh board starts every flap at the head of its reel; blanks start blank.
          if (first) c.face = c.target === ' ' ? ' ' : c.reel[0]
        }),
      )
    }
    first = false
    if (reducedMotion.matches) settle()
    else run()
  }

  const motion = () => {
    root.classList.toggle('still', reducedMotion.matches)
    if (reducedMotion.matches) settle()
  }
  reducedMotion.addEventListener('change', motion)
  root.classList.toggle('still', reducedMotion.matches)
  show(0)
  return {
    show,
    get index() {
      return index
    },
  }
}
