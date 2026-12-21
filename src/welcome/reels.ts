// Split-flap reels for the departures board on the public landing page. Approved in the Train preview (Ticket 02);
// the preview imports these from here.

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'
/** The board's Latin reel: A to Z, then blank and the punctuation its phrases need. Flaps only ever turn forward. */
export const LATIN = ALPHABET + ' ,?-'

/** Each tick advances exactly one stop on this character's reel. */
export function steps(from: string, to: string, reel = ALPHABET): string[] {
  if (from === to) return []
  const start = reel.indexOf(from)
  const distance = (reel.indexOf(to) - start + reel.length) % reel.length
  return Array.from({ length: distance }, (_, i) => reel[(start + i + 1) % reel.length])
}

// Carry frame lateness into the next flip. After a stall, leave at least
// half a turn visible instead of skipping ahead through the reel.
export function reelClock(start: number, stepMs: number) {
  let deadline = start + stepMs
  return (now: number) => {
    if (now < deadline) return
    const late = Math.min(now - deadline, stepMs / 2)
    deadline = now + stepMs - late
    return late
  }
}

/**
 * The clock for one turn of the board, fed every animation frame. A turn's first flaps are drawn outside a frame (on
 * load, or on a tap) and first painted in the next one, which can come well over a step later while the page loads.
 * So the clock starts on that first frame and never advances in it: the first flip is always seen, and the trip
 * takes its full time from the moment it is first on screen.
 */
export function turnClock(stepMs: number) {
  let clock: ((now: number) => number | undefined) | undefined
  return (now: number): number | undefined => {
    if (clock) return clock(now)
    clock = reelClock(now, stepMs)
  }
}

/** A reel holding every glyph of these texts, in order of first use, with blank last. */
export function glyphReel(texts: string[]): string {
  return [...new Set([...texts.join('')].filter((c) => c !== ' ')), ' '].join('')
}

/** The approved pace: A to Z (25 flips) in one second. */
export const APPROVED_STEP_MS = 40
/** No trip on the board, the longest possible one included, may take longer than this. */
export const MAX_TRIP_MS = 1000

/**
 * Time per flip. The approved pace, unless a reel is long enough that its longest trip (all the way round, less one
 * stop) would take more than a second; then every flip speeds up so that trip takes exactly one second.
 */
export function stepTime(reels: string[]): number {
  const longest = Math.max(...reels.map((r) => r.length - 1))
  return Math.min(APPROVED_STEP_MS, MAX_TRIP_MS / longest)
}

/**
 * Board lines of a fixed width: words are kept whole where they fit, and a word wider than a line is split. Always at
 * least one line, every line padded to the width.
 */
export function boardLines(text: string, width: number): string[] {
  const lines: string[] = []
  let line = ''
  for (let word of text.split(' ')) {
    while (word.length > width) {
      if (line) lines.push(line)
      lines.push(word.slice(0, width))
      word = word.slice(width)
      line = ''
    }
    if (!line) line = word
    else if (line.length + 1 + word.length <= width) line += ' ' + word
    else {
      lines.push(line)
      line = word
    }
  }
  if (line || !lines.length) lines.push(line)
  return lines.map((l) => l.padEnd(width))
}
