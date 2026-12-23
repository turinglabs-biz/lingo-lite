import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { VOICES } from '../audio/voices.ts'
import { withheld } from '../catalog/withheld.ts'
import { BOARD, boardPhrases, boardRows, boardStepMs, FLAG, flagReel, PHONE_COLUMNS } from './board.ts'
import { localTime, SEOUL } from './destinations.ts'
import { APPROVED_STEP_MS, boardLines, glyphReel, LATIN, MAX_TRIP_MS, reelClock, steps, syllableStarts, turnClock } from './reels.ts'

const rows = boardRows()
const stepMs = boardStepMs()

describe('the landing departures board', () => {
  it('leads with general greetings, thanks and help, never train phrases or withheld or Heard lines', () => {
    expect(BOARD).toEqual(['hello', 'thank-you', 'help-me-please'])
    expect(boardPhrases.map((e) => e.english)).toEqual(['Hello', 'Thank you', 'Could you help me, please?'])
    for (const e of boardPhrases) {
      expect(withheld.has(e.id)).toBe(false)
      expect(e.heard).toBeFalsy()
      expect(['directions', 'transport']).not.toContain(e.topic)
    }
  })

  it("plays the selected language's own Clips at both speeds in both Voices", () => {
    for (const id of BOARD)
      for (const voice of VOICES)
        for (const suffix of ['.mp3', '.slow.mp3']) expect(existsSync(`public/audio/${voice}/${id}${suffix}`), `${voice}/${id}${suffix}`).toBe(true)
  })

  it('has three rows, English, Say it and Korean, reading the Catalog text', () => {
    expect(rows.map((r) => [r.label, r.lang])).toEqual([['English', undefined], ['Say it', 'ko-Latn'], ['Korean', 'ko']])
    expect(rows[0].text).toEqual(boardPhrases.map((e) => e.english))
    expect(rows[1].text).toEqual(boardPhrases.map((e) => e.romanization))
    expect(rows[2].text).toEqual(boardPhrases.map((e) => e.hangul))
  })

  it('gives every phrase the same flaps in a row, and only glyphs its reel carries', () => {
    for (const r of rows) {
      const count = r.lines[0].length
      for (const lines of r.lines) {
        expect(lines).toHaveLength(count)
        for (const line of lines) {
          expect(line).toHaveLength(r.width)
          for (const glyph of line) expect(r.reel, `${r.label} reel lacks "${glyph}"`).toContain(glyph)
        }
      }
    }
    // English wraps whole words onto a second line instead of shrinking every flap.
    expect(rows[0].lines[2].map((l) => l.trimEnd())).toEqual(['COULD YOU HELP ME,', 'PLEASE?'])
    expect(rows[0].lines[0].map((l) => l.trimEnd())).toEqual(['HELLO', ''])
    expect(rows[1].lines.map(([l]) => l.trimEnd())).toEqual(['AN-NYEONG-HA-SE-YO', 'GAM-SA-HAM-NI-DA', 'JOM DO-WA-JU-SE-YO'])
    expect(rows[2].lines.map(([l]) => l.trimEnd())).toEqual(['안녕하세요', '감사합니다', '좀 도와주세요'])
  })

  it('lays the same phrases out on a phone in ten columns, breaking a Romanization only between syllables', () => {
    const phone = boardRows(boardPhrases, true)
    expect(phone.map((r) => r.width)).toEqual([PHONE_COLUMNS.latin, PHONE_COLUMNS.latin, PHONE_COLUMNS.hangul])
    expect(phone.map((r) => r.text)).toEqual(rows.map((r) => r.text))
    expect(phone.map((r) => r.reel)).toEqual(rows.map((r) => r.reel))
    const lines = (r: number) => phone[r].lines.map((p) => p.map((l) => l.trimEnd()))
    expect(lines(0)).toEqual([['HELLO', '', ''], ['THANK YOU', '', ''], ['COULD YOU', 'HELP ME,', 'PLEASE?']])
    expect(lines(1)).toEqual([['AN-NYEONG-', 'HA-SE-YO'], ['GAM-SA-', 'HAM-NI-DA'], ['JOM DO-WA-', 'JU-SE-YO']])
    expect(lines(2)).toEqual([['안녕하세요', ''], ['감사합니다', ''], ['좀', '도와주세요']])
  })

  it('has every Hangul syllable of the board in its own font subset', () => {
    const css = readFileSync('src/welcome/welcome.css', 'utf8')
    const range = css.match(/unicode-range: ([^;]+);/)![1].split(', ').map((c) => String.fromCodePoint(parseInt(c.slice(2), 16)))
    const shown = new Set([...boardPhrases.map((e) => e.hangul).join(''), ...SEOUL.native].filter((c) => c !== ' '))
    expect(range.sort()).toEqual([...shown].sort())
  })

  it('flips A to Z, and any longer trip on any reel, in one second at most', () => {
    expect(stepMs).toBeLessThanOrEqual(APPROVED_STEP_MS)
    expect(steps('A', 'Z', LATIN)).toHaveLength(25)
    expect(25 * stepMs).toBeLessThanOrEqual(MAX_TRIP_MS)
    for (const { reel } of rows)
      for (const from of reel)
        for (const to of reel) expect(steps(from, to, reel).length * stepMs).toBeLessThanOrEqual(MAX_TRIP_MS + 1e-9)
  })

  it('settles every flap of every change within one second on a real 60 Hz frame clock', () => {
    // Fresh board: non-blank flaps start at the head of their reel. Then Next, Next, Next round the three phrases.
    const faces = rows.map((r) => r.lines[0].map((line) => [...line].map((g) => (g === ' ' ? ' ' : r.reel[0]))))
    for (const target of [0, 1, 2, 0]) {
      const trips = rows.flatMap((r, i) => r.lines[target].flatMap((line, l) => [...line].map((g, k) => steps(faces[i][l][k], g, r.reel))))
      const longest = Math.max(...trips.map((t) => t.length))
      const tick = reelClock(0, stepMs)
      let ticks = 0
      let now = 0
      while (ticks < longest) {
        now += 1000 / 60
        if (tick(now) !== undefined) ticks++
      }
      expect(now, `phrase ${target} settles`).toBeLessThanOrEqual(MAX_TRIP_MS + 1000 / 60)
      rows.forEach((r, i) => r.lines[target].forEach((line, l) => (faces[i][l] = [...line])))
    }
  })

  it('paints the first flip of a turn even when the first frame comes long after the turn began', () => {
    // On page load the board starts turning inside the module script; the first frame can come 80 ms or more later
    // (measured in Chromium). Its first flips are painted in that frame, so the clock starts there and never skips them.
    const frame = 1000 / 60
    for (const firstFrame of [3, stepMs + 1, 83, 250]) {
      const tick = turnClock(stepMs)
      expect(tick(firstFrame), `first frame at ${firstFrame} ms`).toBeUndefined()
      // Every later flip lands one step after the last, from that first painted frame: 29 flips take one second.
      const painted = [firstFrame]
      let now = firstFrame
      while (painted.length < 30) {
        now += frame
        if (tick(now) !== undefined) painted.push(now)
      }
      const shown = painted.slice(1).map((t, i) => t - painted[i])
      expect(Math.min(...shown), 'every flip is on screen for at least one frame').toBeGreaterThanOrEqual(frame - 1e-9)
      expect(painted[29] - firstFrame).toBeGreaterThanOrEqual(29 * stepMs - 1e-9)
      expect(painted[29] - firstFrame).toBeLessThanOrEqual(MAX_TRIP_MS + frame + 1e-9)
    }
  })
})

describe('board lines', () => {
  it('keeps words whole, pads every line and splits only a word wider than the board', () => {
    expect(boardLines('THANK YOU', 6)).toEqual(['THANK ', 'YOU   '])
    expect(boardLines('HI', 4)).toEqual(['HI  '])
    expect(boardLines('', 3)).toEqual(['   '])
    expect(boardLines('ABCDEFGH IJ', 4)).toEqual(['ABCD', 'EFGH', 'IJ  '])
    expect(boardLines('AB-CD-EF', 6)).toEqual(['AB-CD-', 'EF    '])
  })
})

describe('the destination', () => {
  it('spells its name on the reels it turns on', () => {
    for (const glyph of SEOUL.place.toUpperCase()) expect(LATIN).toContain(glyph)
    expect(boardPhrases.every((e) => /[가-힣]/.test(e.hangul))).toBe(true)
    expect(SEOUL).toMatchObject({ native: '서울', lang: 'ko', flagName: 'Flag of South Korea', timeZone: 'Asia/Seoul' })
  })

  it('assembles the flag from every tile once, each trip within a second', () => {
    expect(new Set(flagReel).size).toBe(FLAG.columns * FLAG.rows + 1)
    for (const reel of [flagReel, glyphReel([...boardPhrases.map((e) => e.hangul), SEOUL.native])])
      for (const to of reel) expect(steps(reel[0], to, reel).length * stepMs).toBeLessThanOrEqual(MAX_TRIP_MS)
  })

  it('tells Seoul time, nine hours ahead of UTC, on a 24-hour clock through midnight', () => {
    expect(localTime('Asia/Seoul', new Date('2026-12-23T14:59:59Z'))).toBe('23:59')
    expect(localTime('Asia/Seoul', new Date('2026-12-23T15:00:00Z'))).toBe('00:00')
    expect(localTime('Asia/Seoul', new Date('2026-07-01T00:05:00Z'))).toBe('09:05')
  })
})

describe('the syllables lit while a Clip plays', () => {
  it('start together, hyphen included, in proportion to the letters before them, across lines', () => {
    expect(syllableStarts(['AB-CD', 'E    '])).toEqual([[0, 0, 0, 0.4, 0.4], [0.8, undefined, undefined, undefined, undefined]])
    expect(syllableStarts(['A BC'])).toEqual([[0, undefined, 1 / 3, 1 / 3]])
  })
})
