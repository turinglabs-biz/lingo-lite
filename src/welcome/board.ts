// The split-flap board that is the public, signed-out landing page (spec: Visual direction). Three rows, English, Say it
// and Korean, and the destination beside them (its name, flag and local time), all real split flaps on independent
// reels. Under reduced motion every flap shows its face without turning. The signed-in and installed app never loads
// this module (src/main.tsx).
import { expressionById, type Expression } from '../catalog/index.ts'
import { localTime, type Destination } from './destinations.ts'
import { boardLines, glyphReel, LATIN, stepTime, steps, syllableStarts, TILE, tiles, turnClock } from './reels.ts'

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

/** Flaps per line on a phone: Latin, and Hangul at twice the width. */
export const PHONE_COLUMNS = { latin: 10, hangul: 5 }

/**
 * The three rows. Both Latin rows share one width, so their flaps line up: the longest Romanization, or on a phone a
 * fixed few, with the phrases over more lines.
 */
export function boardRows(phrases = boardPhrases, phone = false): BoardRow[] {
  const english = phrases.map((e) => e.english)
  const romanization = phrases.map((e) => e.romanization)
  const hangul = phrases.map((e) => e.hangul)
  const latinWidth = phone
    ? PHONE_COLUMNS.latin
    : Math.max(...romanization.map((s) => s.length), ...english.flatMap((s) => s.split(' ').map((w) => w.length)))
  const hangulWidth = phone ? PHONE_COLUMNS.hangul : Math.max(...hangul.map((s) => s.length))
  return [
    row('English', undefined, english, LATIN, latinWidth, true),
    row('Say it', 'ko-Latn', romanization, LATIN, latinWidth, true),
    row('Korean', 'ko', hangul, glyphReel(hangul), hangulWidth, false),
  ]
}

/** The flag is cut into this many flaps, all on one reel: blank, then every tile in reading order. */
export const FLAG = { columns: 6, rows: 4 }
export const flagReel = ' ' + tiles(FLAG.columns * FLAG.rows).join('')
const DIGITS = '0123456789'

export const boardStepMs = (rows = boardRows()) => stepTime([...rows.map((r) => r.reel), flagReel])

// ---------- Flaps ----------

interface Cell {
  el: HTMLElement
  upper: HTMLElement
  lower: HTMLElement
  flap?: HTMLElement
  reel: string
  face: string
  target: string
}

/** One half of a flap's face: a glyph, a tile of the flag, or blank. */
function paint(half: HTMLElement, face: string) {
  const glyph = half.firstElementChild as HTMLElement
  const tile = face.charCodeAt(0) - TILE
  half.classList.toggle('blank', face === ' ')
  half.classList.toggle('tile', tile >= 0)
  glyph.textContent = tile >= 0 ? '' : face
  if (tile >= 0) {
    const x = (tile % FLAG.columns) / (FLAG.columns - 1)
    const y = Math.floor(tile / FLAG.columns) / (FLAG.rows - 1)
    glyph.style.backgroundPosition = `${x * 100}% ${y * 100}%`
  }
}

function half(side: 'upper' | 'lower', face?: string) {
  const el = document.createElement('span')
  el.className = `half ${side}`
  el.append(document.createElement('span'))
  if (face !== undefined) paint(el, face)
  return el
}

/** Static halves show the old bottom and the new top; the leaf carries the old top over and lands the new bottom. */
function draw(cell: Cell, late: number): boolean {
  const next = steps(cell.face, cell.target, cell.reel)[0]
  paint(cell.upper, next ?? cell.face)
  paint(cell.lower, cell.face)
  cell.el.dataset.face = cell.face
  cell.flap?.remove()
  cell.flap = undefined
  if (!next) return false
  const flap = document.createElement('span')
  flap.className = 'flap'
  flap.style.setProperty('--offset', `-${late}ms`)
  flap.append(half('upper', cell.face), half('lower', next))
  cell.el.append(flap)
  cell.flap = flap
  return true
}

function flapLine(width: number, reel: string): { el: HTMLElement; cells: Cell[] } {
  const el = document.createElement('div')
  el.className = 'reel-line'
  el.style.setProperty('--cols', String(width))
  const cells = Array.from({ length: width }, () => {
    const cellEl = document.createElement('span')
    cellEl.className = 'cell'
    const upper = half('upper')
    const lower = half('lower')
    cellEl.append(upper, lower)
    el.append(cellEl)
    return { el: cellEl, upper, lower, reel, face: '', target: '' }
  })
  return { el, cells }
}

/** Gives flaps their next faces. A fresh flap starts at the head of its reel; one that stays blank starts blank. */
function aim(cells: Cell[], faces: string) {
  cells.forEach((c, i) => {
    c.target = faces[i]
    if (!c.face) c.face = c.target === ' ' ? ' ' : c.reel[0]
  })
}

/** Turns a group of flaps to their targets on one clock. `root` says when they have all stopped (data-settled). */
function turner(root: HTMLElement, stepMs: number, reducedMotion: MediaQueryList) {
  let frame = 0
  let cells: Cell[] = []
  root.style.setProperty('--step-time', `${stepMs}ms`)

  function settle() {
    cancelAnimationFrame(frame)
    for (const c of cells) {
      c.face = c.target
      draw(c, 0)
    }
    root.dataset.settled = 'true'
  }

  function turn() {
    cancelAnimationFrame(frame)
    if (reducedMotion.matches) return settle()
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

  // Switched on in the middle of a turn, reduced motion settles every flap at once.
  reducedMotion.addEventListener('change', () => reducedMotion.matches && settle())
  return { settle, turn, use: (next: Cell[]) => void (cells = next) }
}

// ---------- The phrases ----------

export interface BoardHandle {
  show: (index: number) => void
  /** Lights the Say it flaps up to this share (0–1) of the phrase as its Clip plays; null puts them out. */
  speak: (progress: number | null) => void
  readonly index: number
}

/**
 * Builds the phrase rows inside `root`, which already holds the row list and the controls (welcome/index.html).
 * `phone` is followed live, like reduced motion: it lays the same phrase out again on fewer columns.
 */
export function mountBoard(root: HTMLElement, reducedMotion: MediaQueryList, phone: MediaQueryList): BoardHandle {
  const stepMs = boardStepMs()
  root.dataset.stepMs = String(stepMs)
  const list = root.querySelector<HTMLOListElement>('.board-rows')!
  const count = root.querySelector<HTMLElement>('.board-count')!
  const flaps = turner(root, stepMs, reducedMotion)
  let index = 0
  let rows: { r: BoardRow; spoken: HTMLElement; cells: Cell[][] }[] = []

  const items = boardRows().map((r) => {
    const li = document.createElement('li')
    const label = document.createElement('small')
    label.textContent = r.label
    const line = document.createElement('div')
    line.className = 'board-line'
    if (r.lang) line.lang = r.lang
    // Screen readers get the real text; the flaps are decoration.
    const spoken = document.createElement('span')
    spoken.className = 'sr'
    const reels = document.createElement('div')
    reels.className = 'reels'
    reels.setAttribute('aria-hidden', 'true')
    line.append(spoken, reels)
    li.append(label, line)
    list.append(li)
    return { spoken, reels }
  })

  function layOut() {
    rows = boardRows(boardPhrases, phone.matches).map((r, i) => {
      const lines = r.lines[0].map(() => flapLine(r.width, r.reel))
      items[i].reels.replaceChildren(...lines.map((l) => l.el))
      return { r, spoken: items[i].spoken, cells: lines.map((l) => l.cells) }
    })
    flaps.use(rows.flatMap((line) => line.cells.flat()))
  }

  function aimAll() {
    count.textContent = `${index + 1} of ${boardPhrases.length}`
    root.dataset.phrase = BOARD[index]
    for (const { r, spoken, cells } of rows) {
      if (spoken.textContent !== r.text[index]) spoken.textContent = r.text[index]
      cells.forEach((line, l) => aim(line, r.lines[index][l]))
    }
  }

  function speak(progress: number | null) {
    const said = rows[1]
    syllableStarts(said.r.lines[index]).forEach((line, l) =>
      line.forEach((start, k) => said.cells[l][k].el.classList.toggle('lit', progress !== null && start !== undefined && progress >= start)),
    )
  }

  function show(i: number) {
    index = (i + boardPhrases.length) % boardPhrases.length
    aimAll()
    flaps.turn()
  }

  phone.addEventListener('change', () => {
    layOut()
    aimAll()
    flaps.settle()
  })
  layOut()
  show(0)
  return {
    show,
    speak,
    get index() {
      return index
    },
  }
}

// ---------- The destination ----------

/** Fills `root` with the destination: its name in both scripts, its flag, and its local time kept to the minute. */
export function mountDestination(root: HTMLElement, destination: Destination, reducedMotion: MediaQueryList) {
  const { place, native, lang, flag, flagName, timeZone } = destination
  const flaps = turner(root, boardStepMs(), reducedMotion)

  function stop(name: string, label: string, lines: HTMLElement[]) {
    const el = document.createElement('div')
    el.className = `stop-${name}`
    if (label) {
      const small = document.createElement('small')
      small.textContent = label
      small.setAttribute('aria-hidden', 'true')
      el.append(small)
    }
    const reels = document.createElement('div')
    reels.className = 'reels'
    reels.setAttribute('aria-hidden', 'true')
    reels.append(...lines)
    el.append(reels)
    root.append(el)
    return { el, reels }
  }

  const spoken = document.createElement('p')
  spoken.className = 'sr'
  const nativeName = document.createElement('span')
  nativeName.lang = lang
  nativeName.textContent = native
  spoken.append(`Destination: ${place}, `, nativeName)
  root.append(spoken)

  const flagLines = Array.from({ length: FLAG.rows }, () => flapLine(FLAG.columns, flagReel))
  const flagCells = flagLines.flatMap((l) => l.cells)
  const { el: flagEl } = stop('flag', '', flagLines.map((l) => l.el))
  flagEl.dataset.flag = flag
  flagEl.setAttribute('role', 'img')
  flagEl.setAttribute('aria-label', flagName)

  const placeLine = flapLine(place.length, LATIN)
  stop('place', 'Destination', [placeLine.el])

  const nativeLine = flapLine(native.length, glyphReel([...boardPhrases.map((e) => e.hangul), native]))
  stop('native', place, [nativeLine.el]).reels.lang = lang

  const clock = [DIGITS, DIGITS, ':', DIGITS, DIGITS].map((reel) => flapLine(1, reel))
  const clockCells = clock.flatMap((c) => c.cells)
  const { el: clockEl } = stop('clock', 'Local time', clock.map((c) => c.el))
  const time = document.createElement('time')
  time.className = 'sr'
  clockEl.append(time)

  flaps.use([...flagCells, ...placeLine.cells, ...nativeLine.cells, ...clockCells])
  aim(flagCells, flagReel.slice(1))
  aim(placeLine.cells, place.toUpperCase())
  aim(nativeLine.cells, native)

  let timer = 0
  function tell() {
    clearTimeout(timer)
    const now = localTime(timeZone)
    if (time.dateTime !== now) {
      time.dateTime = now
      time.textContent = `Local time in ${place}: ${now}`
      aim(clockCells, now)
      flaps.turn()
    }
    timer = window.setTimeout(tell, 60_000 - (Date.now() % 60_000) + 20)
  }
  // A hidden tab's timers run late: catch up as soon as it is looked at again.
  document.addEventListener('visibilitychange', () => document.hidden || tell())
  tell()
}
