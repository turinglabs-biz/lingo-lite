// Ticket 10 in the production build, in Chromium at phone, tablet, desktop and ultrawide sizes. Local only: nothing
// leaves loopback. Run after npm run build (npm run test:landing:browser does both).
// - Signed-out visitors land on the public page, one split-flap board to every edge of the screen: three rows
//   (English, Say it, Korean) of real split flaps, each cell turning through every glyph of its own reel and stopping by
//   distance, one second at most for any change; the destination's name, flag and local time on the same flaps; fixed
//   Listen and Slow with the Catalog's own Clips, lighting the syllables as they play, a failure message and retry; no
//   flap turns under reduced motion, also when it is switched on mid-turn. Nothing is downloaded before a tap: no Clip,
//   no service worker, no Echo.
// - Accessibility: a named region, real text for screen readers with the flaps hidden, lang on the Korean rows,
//   keyboard order Start learning → Listen → Slow → Next phrase, 44px targets, no sideways scroll, every glyph inside
//   its flap, nothing overlapping.
// - Entry: Start learning, a return visit, an installed start (standalone) and a direct ?start link all open the app,
//   which never renders the board. The app keeps its tabs, header, Help and service worker, in the landing palette.
// - Korean basics and the four gold-path lookups (restroom, card payment, station, repeat) from the ready home screen,
//   one tap from the Phrasebook's Quick Phrases and by search, at both speeds, change nothing in storage.
// Screenshots and timings go to .cache/ticket-10/ (ignored by git).
// Not covered here (Ticket 10, real iPhone and people): Safari, the installed PWA on iOS, VoiceOver, Dynamic Type,
// airplane mode on a device, and the five-participant timing tasks.
import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { expressionById } from '../src/catalog/index.ts'
import { quickPhrases } from '../src/catalog/essentials.ts'
import { findPhrases, phraseIds } from '../src/catalog/search.ts'
import { BOARD, boardPhrases, boardRows, boardStepMs, FLAG, flagReel } from '../src/welcome/board.ts'
import { SEOUL } from '../src/welcome/destinations.ts'
import { MAX_TRIP_MS, steps } from '../src/welcome/reels.ts'
import { readAll } from './relaunch-scenarios.mjs'

const OUT = '.cache/ticket-10'
mkdirSync(OUT, { recursive: true })
const english = id => expressionById.get(id).english
const hangul = id => expressionById.get(id).hangul
const show = id => `Show ${english(id)} full screen`
const stepMs = boardStepMs()
/** Every phrase cell in DOM order, as laid out on a phone or not: its reel and its face for each board phrase. */
const cellsFor = phone => boardRows(boardPhrases, phone).flatMap(r => r.lines[0].flatMap((line, l) => [...line].map((_, k) => ({ reel: r.reel, faces: r.lines.map(p => p[l][k]) }))))
const LAYOUT = { phone: cellsFor(true), full: cellsFor(false) }
const GOLD = [
  { task: 'restroom', query: 'restroom', id: 'bathroom-where' },
  { task: 'card payment', query: 'card', id: 'card-ok' },
  { task: 'station', query: 'station', id: 'station-where' },
  { task: 'repeat', query: 'repeat', id: 'once-more' },
]

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
const results = { base: 'vite preview of dist/', stepMs, maxTripMs: MAX_TRIP_MS, viewports: {}, gold: [] }
let browser
const errors = []
const outside = []
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  results.browser = browser.version()

  async function open(options = {}) {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, ...options })
    await context.route(url => !url.href.startsWith(base), route => { outside.push(route.request().url()); return route.abort() })
    const requests = []
    // What the page itself asks for. The app's service worker precaches the landing for offline use, which is not
    // the landing being loaded.
    const pageRequests = []
    context.on('request', r => {
      requests.push(new URL(r.url()).pathname)
      if (!r.serviceWorker()) pageRequests.push(new URL(r.url()).pathname)
    })
    await context.addInitScript(() => {
      // Every flap the phrase rows insert, per cell. The destination's flaps turn on a clock of their own.
      const inRows = el => !!el?.closest?.('.board-rows')
      window.flips = new Map()
      window.flapCount = 0
      new MutationObserver(records => {
        for (const r of records)
          for (const n of r.addedNodes) {
            if (n.nodeType !== 1 || !n.classList.contains('flap')) continue
            window.allFlaps = (window.allFlaps ?? 0) + 1
            if (!inRows(r.target)) continue
            const cell = n.parentElement
            if (!window.flips.has(cell)) window.flips.set(cell, [])
            window.flips.get(cell).push(n.querySelector('.lower span').textContent)
            window.flapCount++
          }
      }).observe(document, { subtree: true, childList: true })
      window.cellFlips = () => [...document.querySelectorAll('.board-rows .cell')].map(c => window.flips.get(c) ?? [])

      // Frames, by timestamp. A ticker of our own makes sure every rendered frame is counted, with or without the board.
      const nativeRaf = window.requestAnimationFrame.bind(window)
      const frames = []
      const mark = ts => { if (frames.at(-1) !== ts) frames.push(ts) }
      const tick = ts => { mark(ts); nativeRaf(tick) }
      nativeRaf(tick)
      let inFrame = false
      // A change made in a frame callback is painted in that frame; one made in a task (load, a tap), in the next.
      const paintFrame = () => (inFrame ? frames.length : frames.length + 1)
      // Each turn, from the frame that first paints its flaps to the frame it settles in, and every flap removed
      // before any frame painted it: a dropped flip.
      let turn
      window.resetFlips = () => {
        window.flips = new Map()
        window.flapCount = 0
        window.turns = []
        turn = { firstFrame: Infinity, unpainted: [] }
      }
      window.resetFlips()
      const nativeAppend = Element.prototype.append
      Element.prototype.append = function (...nodes) {
        for (const n of nodes)
          if (n instanceof Element && n.classList.contains('flap') && inRows(this)) turn.firstFrame = Math.min(turn.firstFrame, (n.shownFrom = paintFrame()))
        return nativeAppend.apply(this, nodes)
      }
      const nativeRemove = Element.prototype.remove
      Element.prototype.remove = function () {
        if (this.classList.contains('flap') && this.isConnected && inRows(this) && paintFrame() <= this.shownFrom) turn.unpainted.push(this.querySelector('.lower span').textContent)
        return nativeRemove.call(this)
      }
      window.requestAnimationFrame = cb => nativeRaf(ts => {
        mark(ts)
        const board = document.querySelector('.board')
        const was = board?.dataset.settled
        inFrame = true
        try {
          cb(ts)
        } finally {
          inFrame = false
          if (was === 'false' && board.dataset.settled === 'true') {
            const stepMs = Number(board.dataset.stepMs)
            const during = frames.slice(turn.firstFrame - 1)
            // Time the reel clock may give up to keep every flip visible after a stall (src/welcome/reels.ts): only
            // what a frame gap exceeds half a step by. Zero on a steady 60 Hz or faster clock.
            const stallMs = during.slice(1).reduce((sum, t, i) => sum + Math.max(0, t - during[i] - stepMs / 2), 0)
            const gaps = during.slice(1).map((t, i) => t - during[i])
            window.turns.push({ ms: ts - during[0], stallMs, frames: during.length, longestFrameMs: Math.max(...gaps), unpainted: turn.unpainted })
            turn = { firstFrame: Infinity, unpainted: [] }
          }
        }
      })
      // Clips, as the page plays them.
      window.startedClips = []
      window.endedClips = []
      const NativeAudio = window.Audio
      window.Audio = function (...args) {
        const audio = new NativeAudio(...args)
        audio.addEventListener('ended', () => window.endedClips.push(new URL(audio.currentSrc).pathname))
        const play = audio.play.bind(audio)
        audio.play = () => { window.startedClips.push(new URL(audio.src).pathname); return play() }
        return audio
      }
    })
    const page = await context.newPage()
    page.on('pageerror', err => errors.push(err.message))
    page.setDefaultTimeout(15000)
    return { context, page, requests, pageRequests }
  }

  const button = (page, name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const settled = page => page.waitForFunction(() => ['.board', '.destination'].every(s => document.querySelector(s)?.dataset.settled === 'true'))
  const box = async l => { const b = await l.boundingBox(); return [b.x, b.y, b.width, b.height].map(v => Math.round(v * 2) / 2) }
  async function hear(page, control, file) {
    await page.evaluate(() => { window.endedClips = [] })
    await control.click()
    await page.waitForFunction(f => window.endedClips.some(p => p.endsWith('/' + f)), file, { timeout: 30000 })
    return page.evaluate(f => window.endedClips.find(p => p.endsWith('/' + f)), file)
  }
  async function noSidewaysScroll(page, where) {
    const { scroll, width } = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, width: innerWidth }))
    assert.ok(scroll <= width, `${where}: scrolls sideways (${scroll} > ${width})`)
  }
  /** Board text as assistive technology gets it. */
  const spokenRows = page => page.locator('.board-rows > li').evaluateAll(lis => lis.map(li => {
    const line = li.querySelector('.board-line')
    return { label: li.querySelector('small').textContent, lang: line.lang || null, text: line.querySelector('.sr').textContent, flapsHidden: line.querySelector('.reels').getAttribute('aria-hidden') === 'true' }
  }))
  async function expectPhrase(page, index, where) {
    const e = expressionById.get(BOARD[index])
    assert.deepEqual(await spokenRows(page), [
      { label: 'English', lang: null, text: e.english, flapsHidden: true },
      { label: 'Say it', lang: 'ko-Latn', text: e.romanization, flapsHidden: true },
      { label: 'Korean', lang: 'ko', text: e.hangul, flapsHidden: true },
    ], where)
    assert.equal(await page.locator('.board-count').textContent(), `${index + 1} of 3`)
  }
  const faces = page => page.locator('.board-rows .cell').evaluateAll(cs => cs.map(c => c.dataset.face))

  /** Every cell turned through each glyph from its last face to its new one, then stopped; within a second. */
  async function expectFlips(page, from, to, where, cells = LAYOUT.phone) {
    const flips = await page.evaluate(() => window.cellFlips())
    const trips = cells.map(c => steps(from === null ? (c.faces[to] === ' ' ? ' ' : c.reel[0]) : c.faces[from], c.faces[to], c.reel))
    assert.equal(flips.length, cells.length, `${where}: one record per cell`)
    flips.forEach((f, i) => assert.deepEqual(f, trips[i], `${where}: cell ${i} turns through every glyph`))
    assert.ok(new Set(trips.map(t => t.length)).size > 2, `${where}: cells stop independently, by distance`)
    assert.deepEqual(await faces(page), cells.map(c => c.faces[to]), `${where}: every flap stops on its glyph`)
    const turns = await page.evaluate(() => window.turns)
    assert.equal(turns.length, 1, `${where}: one turn`)
    const { ms, stallMs, frames, longestFrameMs, unpainted } = turns[0]
    assert.deepEqual(unpainted, [], `${where}: every flip is on screen for at least one frame`)
    const longest = Math.max(...trips.map(t => t.length))
    const trip = longest * stepMs
    assert.ok(trip <= MAX_TRIP_MS + 1e-6, `${where}: ${longest} flips at ${stepMs} ms is over a second`)
    // From the frame that first paints the turn: the last flip lands at exactly `trip` ms (later only by a measured
    // stall), and the board settles on the first frame after, which on any clock of 30 Hz or faster is under half a step.
    assert.ok(ms >= trip - 0.5, `${where}: ${ms.toFixed(1)} ms is too fast for ${longest} flips (${trip.toFixed(1)} ms)`)
    assert.ok(ms <= trip + stallMs + stepMs / 2, `${where}: took ${ms.toFixed(1)} ms for ${trip.toFixed(1)} ms of flips (stall ${stallMs.toFixed(1)} ms)`)
    return { change: where, flips: flips.flat().length, longestTrip: longest, tripMs: +trip.toFixed(1), settledMs: +ms.toFixed(1), stallMs: +stallMs.toFixed(1), frames, longestFrameMs: +longestFrameMs.toFixed(1), unpaintedFlips: 0 }
  }

  /**
   * How far each glyph's painted ink reaches past its flap's painted edges, in rows of physical pixels: 0 ends on the
   * flap's own last row, 1 has one row cut off, negative is inside. Layout and font metrics are fractions of a pixel
   * that Chromium rounds as it paints, so only painted rows tell. One screenshot shows the flaps as they clip, one the
   * glyphs let out of them; only the rows each occupies are compared, never their pixels.
   */
  async function inkPastFlaps(page, where) {
    const room = 8 // CSS px past an edge where ink is looked for. The rails between rows of flaps are at least 20.
    const at = () => page.evaluate(() => JSON.stringify([...document.querySelectorAll('.board .cell')].map(c => c.getBoundingClientRect())))
    const paint = what => page.evaluate(what => { document.documentElement.dataset.paint = what }, what)
    const scroll = await page.evaluate(() => [scrollX, scrollY])
    const was = await at()
    let pending = await page.evaluate(() => [...document.querySelectorAll('.board .cell')].flatMap((c, i) => {
      if (!c.getBoundingClientRect().width || !c.querySelector(':scope > .lower > span').textContent.trim()) return []
      c.dataset.ink = ''
      return [i]
    }))
    // Each half is let out of its outer edge only, and so is the field, whose edge the last row can share.
    const style = await page.addStyleTag({ content: `
      html[data-paint] { background: #000 !important }
      [data-paint] body * { visibility: hidden !important }
      [data-paint] .cell[data-ink] > .half { visibility: visible !important; background: #00f !important }
      [data-paint='ink'] .field { overflow: clip visible !important }
      [data-paint='ink'] .cell[data-ink] > .half { overflow: visible !important; background: none !important }
      [data-paint='ink'] .cell[data-ink] > .upper { clip-path: inset(-${room}px 0 0) !important }
      [data-paint='ink'] .cell[data-ink] > .lower { clip-path: inset(0 0 -${room}px) !important }
      [data-paint='ink'] .cell[data-ink] > .half > span { visibility: visible !important; color: #f00 !important }` })
    const measured = []
    try {
      for (const what of ['flaps', 'ink']) {
        await paint(what)
        assert.equal(await at(), was, `${where}: the flaps stay put while their ${what} are measured`)
      }
      while (pending.length) {
        // By even CSS px, which are whole physical pixels at 1.5 too.
        const cells = await page.evaluate(({ pending, room }) => {
          const all = document.querySelectorAll('.board .cell')
          const box = i => all[i].getBoundingClientRect()
          scrollTo({ top: Math.floor((scrollY + Math.min(...pending.map(i => box(i).top)) - room) / 2) * 2, behavior: 'instant' })
          return pending.map(cell => {
            const { left, right, top, bottom } = box(cell)
            return { cell, glyph: all[cell].querySelector(':scope > .lower > span').textContent, left, right, top: top - room, bottom: bottom + room }
          }).filter(c => c.top >= 0 && c.bottom <= innerHeight)
        }, { pending, room })
        assert.ok(cells.length, `${where}: flaps ${pending} can be scrolled on screen with ${room}px around them`)
        const shots = []
        for (const what of ['flaps', 'ink']) {
          await paint(what)
          shots.push((await page.screenshot()).toString('base64'))
        }
        measured.push(...await page.evaluate(async ({ shots, cells }) => {
          const [flaps, inks] = await Promise.all(shots.map(async png => {
            const image = await createImageBitmap(new Blob([Uint8Array.from(atob(png), c => c.charCodeAt(0))], { type: 'image/png' }))
            const canvas = new OffscreenCanvas(image.width, image.height).getContext('2d')
            canvas.drawImage(image, 0, 0)
            return canvas.getImageData(0, 0, image.width, image.height)
          }))
          const px = devicePixelRatio
          return cells.map(({ cell, glyph, left, right, top, bottom }) => {
            const rows = ({ data, width, height }, on) => {
              const found = []
              for (let y = Math.floor(top * px); y < Math.min(height, Math.ceil(bottom * px)); y++)
                for (let x = Math.ceil(left * px); x < Math.floor(right * px); x++)
                  if (on(data, (y * width + x) * 4)) { found.push(y); break }
              return found
            }
            const flap = rows(flaps, (d, i) => d[i + 2] === 255) // Only a fully painted row is flap.
            const ink = rows(inks, (d, i) => d[i] > 0) // The faintest ink counts.
            return { cell, glyph, painted: ink.length > 0 && flap.length > 0, top: flap[0] - ink[0], bottom: ink.at(-1) - flap.at(-1) }
          })
        }, { shots, cells }))
        pending = pending.filter(i => !cells.some(c => c.cell === i))
      }
    } finally {
      await style.evaluate(s => s.remove())
      await page.evaluate(([left, top]) => {
        delete document.documentElement.dataset.paint
        document.querySelectorAll('.cell[data-ink]').forEach(c => delete c.dataset.ink)
        scrollTo({ left, top, behavior: 'instant' })
      }, scroll)
    }
    assert.deepEqual(measured.filter(m => !m.painted), [], `${where}: every glyph and its flap are painted`)
    return measured
  }

  /** Each glyph sits inside its flap, every flap inside the board, the board inside the screen. */
  async function boardProblems(page, where, minCell = 8) {
    const problems = await page.evaluate(minCell => {
      const out = []
      const board = document.querySelector('.board').getBoundingClientRect()
      if (board.left < 0 || board.right > innerWidth) out.push(`board ${board.left}–${board.right}`)
      document.querySelectorAll('.board .cell').forEach((cell, i) => {
        const c = cell.getBoundingClientRect()
        if (!c.width) return // The Latin name, not shown on a phone.
        if (c.left < board.left || c.right > board.right) out.push(`cell ${i} outside the board`)
        if (c.width < minCell) out.push(`cell ${i} is ${c.width}px wide`)
        const glyph = cell.querySelector('.lower span')
        if (!glyph.textContent.trim()) return
        const range = document.createRange()
        range.selectNodeContents(glyph)
        const g = range.getBoundingClientRect()
        if (g.width > c.width + 0.5) out.push(`cell ${i} glyph ${glyph.textContent} is ${g.width.toFixed(1)}px in ${c.width.toFixed(1)}px`)
      })
      return out
    }, minCell)
    for (const { cell, glyph, ...past } of await inkPastFlaps(page, where))
      for (const edge of ['top', 'bottom']) if (past[edge] > 0) problems.push(`cell ${cell} glyph ${glyph} is cut off at the ${edge} (${past[edge]} px)`)
    return problems
  }
  const boardFits = async (page, where, minCell) => assert.deepEqual(await boardProblems(page, where, minCell), [], where)

  /** boardFits to the pixel: 세 fails with one row of its ink over an edge, and passes with its ink one row inside. */
  async function boardFitsSeesClipping(page, where, minCell) {
    const glyphs = page.locator('.board-rows .cell[data-face="세"] > .half > span')
    assert.equal(await glyphs.count(), 2, `${where}: one 세, on two halves`)
    const push = rows => glyphs.evaluateAll((spans, rows) => spans.forEach(s => { s.style.transform = `translateY(${rows / devicePixelRatio}px)` }), rows)
    await push(0)
    const { cell, ...past } = (await inkPastFlaps(page, where)).find(m => m.glyph === '세')
    for (const [edge, outward] of [['top', -1], ['bottom', 1]]) {
      await push(outward * (1 - past[edge]))
      await assert.rejects(boardFits(page, `${where} 1 px over the ${edge}`, minCell), err => {
        assert.deepEqual(err.actual, [`cell ${cell} glyph 세 is cut off at the ${edge} (1 px)`])
        return true
      })
      await push(outward * (-1 - past[edge]))
      await boardFits(page, `${where} 1 px inside the ${edge}`, minCell)
    }
    await glyphs.evaluateAll(spans => spans.forEach(s => s.style.removeProperty('transform')))
    await boardFits(page, `${where} after the clipping control`, minCell)
  }

  /** The place, its flag whole and in order, and the time there, for eyes and for screen readers. */
  async function expectDestination(page, where) {
    const d = await page.locator('.destination').evaluate(el => {
      const faces = s => [...el.querySelectorAll(s + ' .cell')].map(c => c.dataset.face).join('')
      const flag = el.querySelector('.stop-flag')
      const tiles = [...flag.querySelectorAll('.cell')].map(c => ({ box: c.getBoundingClientRect(), at: c.querySelector('.upper span').style.backgroundPosition, image: getComputedStyle(c.querySelector('.upper span')).backgroundImage }))
      const [a, z] = [tiles[0].box, tiles.at(-1).box]
      return {
        place: faces('.stop-place'), native: faces('.stop-native'), clock: faces('.stop-clock'), flag: faces('.stop-flag'),
        ratio: (z.right - a.left) / (z.bottom - a.top), whole: tiles.every(t => t.box.width % 2 === 0 && t.box.height === t.box.width && t.image.includes('url(')), positions: new Set(tiles.map(t => t.at)).size,
        role: flag.getAttribute('role'), name: flag.getAttribute('aria-label'), spoken: el.querySelector('p.sr').textContent, time: el.querySelector('time').textContent, dateTime: el.querySelector('time').dateTime,
      }
    })
    assert.match(d.clock, /^([01]\d|2[0-3]):[0-5]\d$/, `${where}: a 24-hour clock`)
    assert.deepEqual(d, {
      place: 'SEOUL', native: SEOUL.native, clock: d.dateTime, flag: flagReel.slice(1), ratio: 1.5, whole: true, positions: FLAG.columns * FLAG.rows,
      role: 'img', name: 'Flag of South Korea', spoken: 'Destination: Seoul, 서울', time: 'Local time in Seoul: ' + d.clock, dateTime: d.dateTime,
    }, where)
  }

  // ---------- 1. Signed-out: the landing and its board, at two phone widths ----------
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const tag = `${viewport.width}x${viewport.height}`
    const { context, page, requests } = await open({ viewport })
    const v = (results.viewports[tag] = { changes: [] })
    await page.goto(base)
    await page.waitForURL(base + 'welcome/')
    await settled(page)
    v.changes.push(await expectFlips(page, null, 0, `${tag} first board`))
    await expectPhrase(page, 0, `${tag} first phrase`)
    assert.equal(await page.locator('.board').evaluate(b => getComputedStyle(b).getPropertyValue('--step-time').trim()), `${stepMs}ms`)

    // Nothing optional downloads from the landing: no Clip, Echo or service worker before a tap.
    await page.waitForLoadState('networkidle')
    const early = requests.filter(p => /\/audio\/|\/models\/|\.wasm|\.onnx|sw\.js|workbox|manifest/.test(p))
    assert.deepEqual(early, [], `${tag}: the landing downloads nothing optional`)
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, 'no service worker on the landing')
    v.landingRequests = requests.length

    // Accessibility: a named region with a list of three rows; the controls by name; keyboard order.
    const region = page.getByRole('region', { name: 'Korean phrase board' })
    await region.waitFor()
    assert.equal(await region.getByRole('listitem').count(), 3)
    assert.equal(await page.locator('.board-rows').getAttribute('aria-live'), 'polite')
    const listen = button(page, 'Listen', region)
    const slow = button(page, 'Slow', region)
    const next = button(page, 'Next phrase', region)
    for (const control of [listen, slow, next]) {
      const [, , w, h] = await box(control)
      assert.ok(w >= 44 && h >= 44, `${tag}: ${await control.textContent()} is a 44px target`)
    }
    const order = []
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Tab')
      order.push(await page.evaluate(() => document.activeElement.textContent.trim().replace(/\s+/g, ' ')))
    }
    assert.deepEqual(order, ['Start learning', 'Listen', 'Slow 0.75×', 'Next phrase 1 of 3'], `${tag}: keyboard order`)
    assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid', 'focus is visible')

    // Layout: no sideways scroll; every glyph inside its flap; the board's first row and controls on the first screen.
    // Tabbing on scrolled the page: measure, and photograph, the first screen as a visitor lands on it.
    await page.evaluate(() => scrollTo(0, 0))
    await noSidewaysScroll(page, tag)
    await boardFits(page, `${tag} board`)
    await boardFitsSeesClipping(page, `${tag} board`)
    await expectDestination(page, tag)
    const [, boardTop] = await box(region)
    const slowBox = await box(slow)
    v.boardTop = boardTop
    v.controlsBottom = slowBox[1] + slowBox[3]
    assert.ok(v.controlsBottom <= viewport.height, `${tag}: the controls are on the first screen`)
    assert.ok(boardTop >= 0 && boardTop < viewport.height, `${tag}: the board starts on the first screen`)
    await page.screenshot({ path: `${OUT}/landing-${tag}.png` })
    await page.screenshot({ path: `${OUT}/landing-${tag}-full.png`, fullPage: true })

    // Listen and Slow play the phrase's own Clips, Slow in the Voice just heard; neither moves for any phrase.
    const fixed = [await box(listen), await box(slow)]
    const normal = await hear(page, listen, 'hello.mp3')
    const slowClip = await hear(page, slow, 'hello.slow.mp3')
    assert.equal(slowClip.split('/').at(-2), normal.split('/').at(-2), 'Slow replays the Voice just heard')
    v.clips = [normal, slowClip]
    for (const [i, id] of [[1, 'thank-you'], [2, 'help-me-please'], [0, 'hello']]) {
      await page.evaluate(() => window.resetFlips())
      // Mid-turn, the controls are already where they always are.
      await next.click()
      assert.deepEqual([await box(listen), await box(slow)], fixed, `${tag}: controls fixed while ${id} turns`)
      await settled(page)
      v.changes.push(await expectFlips(page, (i + 2) % 3, i, `${tag} next → ${id}`))
      await expectPhrase(page, i, `${tag} ${id}`)
      assert.deepEqual([await box(listen), await box(slow)], fixed, `${tag}: controls fixed on ${id}`)
      await boardFits(page, `${tag} ${id}`)
      await noSidewaysScroll(page, `${tag} ${id}`)
      if (i === 2) {
        await hear(page, listen, 'help-me-please.mp3')
        await hear(page, slow, 'help-me-please.slow.mp3')
        await page.screenshot({ path: `${OUT}/landing-${tag}-help.png` })
      }
    }

    if (viewport.width === 390) {
      // A Clip that fails says so; trying again plays it.
      await next.click()
      await settled(page)
      await page.route('**/audio/*/thank-you.mp3', route => route.abort())
      await listen.click()
      await region.getByRole('alert').filter({ hasText: 'Clip unavailable. Try again.' }).waitFor()
      await page.unroute('**/audio/*/thank-you.mp3')
      await hear(page, listen, 'thank-you.mp3')
      assert.equal(await page.locator('.board-error').textContent(), '', 'the failure clears on retry')
      assert.equal(await page.locator('.board-error').isVisible(), false)
      v.failureAndRetry = 'thank-you.mp3 aborted → alert → retry played'

      // Reduced motion switched on mid-turn settles every flap at once and shows the text.
      await next.click()
      assert.ok(await page.locator('.board .flap').count() > 0, 'flaps are turning')
      await page.emulateMedia({ reducedMotion: 'reduce' })
      await settled(page)
      assert.equal(await page.locator('.board .flap').count(), 0, 'no flap under reduced motion')
      assert.deepEqual(await faces(page), LAYOUT.phone.map(c => c.faces[2]), 'every flap settled on its glyph')
      await expectPhrase(page, 2, 'reduced motion mid-turn')
      await page.emulateMedia({ reducedMotion: 'no-preference' })

      // Start learning: into the app, which never shows the board.
      await page.getByRole('link', { name: 'Start learning', exact: true }).click()
      await page.waitForURL(base)
      await button(page, 'Continue').waitFor()
      results.app = await appChecks(page, context, 'started')
    }
    await context.close()
  }

  // ---------- 1b. A slow page load: the first frame comes long after the board started turning ----------
  {
    const { context, page } = await open()
    // The phrases start turning while src/welcome/main.ts is still building the destination, in the same task. Here that
    // build takes 150 ms longer, as on a slow phone (held where the destination listens for the tab being shown again,
    // after the phrases are built), and the first frame's timestamp comes 100 ms after
    // the board started: Chromium stamps the first frame with its earlier begin time, a late or 30 Hz display does not.
    // A board that started its clock when it started turning skips its first flip of every cell here (checked: 25
    // unpainted flips); the board must show that flip and take its full second from the frame it first appears in.
    await page.addInitScript(() => {
      const listen = document.addEventListener
      document.addEventListener = function (type, ...rest) {
        if (type === 'visibilitychange' && document.querySelector('.board')?.dataset.settled === 'false') {
          window.heldBuild = true
          const end = performance.now() + 150
          while (performance.now() < end);
        }
        return listen.call(this, type, ...rest)
      }
      // The page sees every frame 100 ms later than Chromium stamps it; the checks above measure Chromium's own stamps.
      const stamped = window.requestAnimationFrame
      window.requestAnimationFrame = cb => stamped(ts => cb(ts + 100))
    })
    await page.goto(base)
    await page.waitForURL(base + 'welcome/')
    await settled(page)
    assert.equal(await page.evaluate(() => window.heldBuild), true, 'the page build was held')
    results.slowFirstFrame = await expectFlips(page, null, 0, 'first board after a slow load and a late first frame')
    await context.close()
  }

  // ---------- 1c. Large text: page zoom, the way Safari's text size control enlarges this px-sized page ----------
  // A phone at 150% or 200% lays the landing out 1.5 or 2 times narrower in CSS px. The page must not scroll sideways
  // or put anything off screen; every glyph of all three phrases stays in its flap, Listen, Slow and Next stay whole 44 px targets, and the
  // top bar, however many lines it takes, stays clear of the title. Not covered: how readable the flaps are (see Ticket 10).
  results.zoom = []
  const cutOff = []
  for (const [phone, phoneHeight] of [[390, 844], [320, 568]])
    for (const zoom of [1.5, 2]) {
      const viewport = { width: Math.round(phone / zoom), height: Math.round(phoneHeight / zoom) }
      const where = `${phone} px phone at ${zoom * 100}%`
      const { context, page } = await open({ viewport, deviceScaleFactor: zoom })
      await page.goto(base)
      await page.waitForURL(base + 'welcome/')
      await settled(page)
      await noSidewaysScroll(page, where)
      const offScreen = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => {
        const b = el.getBoundingClientRect()
        return b.width && !el.closest('.sr') && (b.left < -0.5 || b.right > innerWidth + 0.5)
      }).map(el => `${el.tagName.toLowerCase()}.${[...el.classList].join('.')}`))
      assert.deepEqual(offScreen, [], `${where}: everything on screen`)
      const controls = []
      for (const name of ['Listen', 'Slow', 'Next phrase']) {
        const control = button(page, name)
        const [, , w, h] = await box(control)
        assert.ok(w >= 44 && h >= 44, `${where}: ${name} is a 44px target (${w}×${h})`)
        // 48–53 px tall at normal size: a second line of 17 px text would add over 20.
        assert.ok(h <= 56, `${where}: ${name} is on one line (${h}px tall)`)
        controls.push(`${name} ${w}×${h}`)
      }
      const [topbarBottom, heroTitleTop] = await page.evaluate(() => [document.querySelector('.topbar').getBoundingClientRect().bottom, document.querySelector('h1').getBoundingClientRect().top])
      assert.ok(topbarBottom <= heroTitleTop, `${where}: the top bar (to ${topbarBottom}) clears the title (from ${heroTitleTop})`)
      const minCell = await page.locator('.board .cell').evaluateAll(cs => Math.min(...cs.map(c => c.getBoundingClientRect().width)))
      await page.screenshot({ path: `${OUT}/landing-${phone}-zoom${zoom * 100}.png` })
      results.zoom.push({ where, css: `${viewport.width}x${viewport.height}`, controls, narrowestFlapCssPx: +minCell.toFixed(1) })
      // Every phrase, as it is painted. Cuts are gathered from all four sizes, so one run names them all.
      for (const i of [0, 1, 2]) {
        if (i) {
          await button(page, 'Next phrase').click()
          await settled(page)
        }
        const shown = `${where} ${BOARD[i]}`
        await expectPhrase(page, i, shown)
        await noSidewaysScroll(page, shown)
        const cut = await boardProblems(page, shown, 0)
        cutOff.push(...cut.map(problem => `${shown}: ${problem}`))
        // Only a board that fits can show that one row more would not.
        if (!i && !cut.length) await boardFitsSeesClipping(page, shown, 0)
      }
      await context.close()
    }
  assert.equal(cutOff.length, 0, `cut off when zoomed:\n${cutOff.join('\n')}`)

  // ---------- 1d. Tablet, desktop and ultrawide: the board is the whole screen ----------
  await Promise.all([[768, 1024], [844, 390], [1024, 768], [1280, 720], [1440, 900], [1920, 1080], [2048, 880], [3440, 1440]].map(async ([width, height]) => {
    const tag = `${width}x${height}`
    const { context, page } = await open({ viewport: { width, height } })
    await page.goto(base + 'welcome/')
    await settled(page)
    await expectDestination(page, tag)
    const sideways = height < 500 // A phone on its side may scroll down a little.
    for (const i of [0, 1, 2]) {
      if (i) {
        await button(page, 'Next phrase').click()
        await settled(page)
      }
      await expectPhrase(page, i, `${tag} ${BOARD[i]}`)
      assert.deepEqual(await faces(page), LAYOUT.full.map(c => c.faces[i]), `${tag}: every flap stops on its glyph`)
      await boardFits(page, `${tag} ${BOARD[i]}`)
      await noSidewaysScroll(page, tag)
    }
    const layout = await page.evaluate(() => {
      const box = s => { const { left, right, top, bottom } = document.querySelector(s).getBoundingClientRect(); return { left, right, top, bottom } }
      const text = s => { const r = document.createRange(); r.selectNodeContents(document.querySelector(s)); const { left, right, top, bottom } = r.getBoundingClientRect(); return { left, right, top, bottom } }
      const parts = { wordmark: text('.wordmark'), title: text('h1'), start: box('.start'), destination: box('.destination'), rows: box('.board-rows'), listen: box('[data-play=normal]'), slow: box('[data-play=slow]'), next: box('.board-next'), about: text('.about') }
      const names = Object.keys(parts)
      const overlaps = names.flatMap((a, i) => names.slice(i + 1).filter(b => parts[a].left < parts[b].right - 0.5 && parts[b].left < parts[a].right - 0.5 && parts[a].top < parts[b].bottom - 0.5 && parts[b].top < parts[a].bottom - 0.5).map(b => `${a} on ${b}`))
      const field = box('.field')
      const live = { width: Math.max(parts.destination.right, parts.rows.right) - Math.min(parts.destination.left, parts.rows.left), height: Math.max(parts.destination.bottom, parts.rows.bottom) - Math.min(parts.destination.top, parts.rows.top) }
      return { overlaps, field: [field.left, field.right], lowest: Math.max(...names.map(n => parts[n].bottom)), scrollHeight: document.documentElement.scrollHeight, share: (live.width * live.height) / (innerWidth * innerHeight), flap: document.querySelector('.board-rows .cell').getBoundingClientRect().width }
    })
    assert.deepEqual(layout.overlaps, [], `${tag}: nothing overlaps`)
    assert.deepEqual(layout.field, [0, width], `${tag}: the flaps run to both edges`)
    if (!sideways) {
      assert.ok(layout.scrollHeight <= height, `${tag}: one screen, no scrolling (${layout.scrollHeight})`)
      assert.ok(layout.lowest <= height, `${tag}: everything is on it`)
      // The old board covered 22% of 2048×880 and 8% of 3440×1440.
      assert.ok(layout.share > 0.45, `${tag}: live flaps cover ${(layout.share * 100).toFixed(0)}% of the screen`)
    }
    await page.screenshot({ path: `${OUT}/landing-${tag}.png` })
    results.viewports[tag] = { liveShare: +layout.share.toFixed(2), flapPx: +layout.flap.toFixed(1) }
    await context.close()
  }))

  // ---------- 1e. The syllables light as a Clip plays; the clock turns through midnight; a window made narrow ----------
  {
    const { context, page } = await open({ viewport: { width: 1440, height: 900 } })
    // Three seconds to midnight in Seoul.
    await page.addInitScript(() => {
      const Native = Date
      const offset = Native.parse('2026-12-23T14:59:57Z') - Native.now()
      window.Date = class extends Native {
        constructor(...args) { args.length ? super(...args) : super(Native.now() + offset) }
        static now() { return Native.now() + offset }
      }
    })
    await page.goto(base + 'welcome/')
    await settled(page)
    const clock = () => page.locator('.stop-clock .cell').evaluateAll(cs => cs.map(c => c.dataset.face).join(''))
    assert.equal(await clock(), '23:59')
    const phraseFlips = await page.evaluate(() => window.flapCount)
    await page.waitForFunction(() => document.querySelector('.destination time').dateTime === '00:00')
    await settled(page)
    assert.equal(await clock(), '00:00', 'the clock turns to midnight')
    assert.equal(await page.evaluate(() => window.flapCount), phraseFlips, 'the phrase stays still when the clock turns')
    results.clock = '23:59 → 00:00 in Seoul, on its own flaps'

    // Slow: the lit flaps only ever grow, whole syllables at a time, and go out at the end.
    await page.evaluate(() => {
      window.litSteps = []
      const watch = () => {
        const lit = [...document.querySelectorAll('.board-rows .cell.lit')].map(c => c.dataset.face).join('')
        if (lit !== window.litSteps.at(-1)) window.litSteps.push(lit)
        requestAnimationFrame(watch)
      }
      watch()
    })
    await hear(page, button(page, 'Slow'), 'hello.slow.mp3')
    await page.waitForFunction(() => !document.querySelector('.lit, .playing'))
    results.lit = await page.evaluate(() => window.litSteps)
    assert.deepEqual(results.lit.filter(Boolean), ['AN-', 'AN-NYEONG-', 'AN-NYEONG-HA-', 'AN-NYEONG-HA-SE-', 'AN-NYEONG-HA-SE-YO'])
    // Next stops the Clip and puts them out.
    await button(page, 'Slow').click()
    await page.waitForFunction(() => document.querySelector('.lit'))
    await button(page, 'Next phrase').click()
    assert.equal(await page.locator('.lit, .playing').count(), 0, 'Next puts the syllables out')
    await settled(page)

    // Narrowed to a phone and back, the same phrase is laid out again, settled.
    for (const [size, cells] of [[{ width: 390, height: 844 }, LAYOUT.phone], [{ width: 1440, height: 900 }, LAYOUT.full]]) {
      await page.setViewportSize(size)
      await page.waitForFunction(n => document.querySelectorAll('.board-rows .cell').length === n, cells.length)
      assert.deepEqual(await faces(page), cells.map(c => c.faces[1]), 'the phrase survives a resize')
      await expectPhrase(page, 1, 'after a resize')
      await boardFits(page, 'after a resize')
    }
    await context.close()
  }

  // ---------- 2. Reduced motion from the start: every flap in place, none ever turning ----------
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const tag = `${viewport.width}x${viewport.height}`
    const { context, page } = await open({ viewport, reducedMotion: 'reduce' })
    await page.goto(base)
    await page.waitForURL(base + 'welcome/')
    await settled(page)
    await expectPhrase(page, 0, `${tag} reduced`)
    await expectDestination(page, `${tag} reduced`)
    for (const [i, id] of [[1, 'thank-you'], [2, 'help-me-please']]) {
      await button(page, 'Next phrase').click()
      await expectPhrase(page, i, `${tag} reduced ${id}`)
      assert.deepEqual(await faces(page), LAYOUT.phone.map(c => c.faces[i]))
      await boardFits(page, `${tag} reduced ${id}`)
    }
    assert.equal(await page.evaluate(() => window.allFlaps ?? 0), 0, `${tag}: no flap ever rendered under reduced motion`)
    await hear(page, button(page, 'Listen'), 'help-me-please.mp3')
    await noSidewaysScroll(page, `${tag} reduced`)
    await page.screenshot({ path: `${OUT}/landing-${tag}-reduced.png` })
    results.viewports[tag].reducedMotion = 'every face in place, 0 flaps turned, Listen plays'
    await context.close()
  }

  // ---------- 3. Dark scheme: the same board, and the dark app ----------
  {
    const { context, page } = await open({ colorScheme: 'dark' })
    await page.goto(base)
    await page.waitForURL(base + 'welcome/')
    await settled(page)
    await page.screenshot({ path: `${OUT}/landing-390x844-dark.png` })
    await page.getByRole('link', { name: 'Start learning', exact: true }).click()
    await button(page, 'Continue').waitFor()
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.primary-action')).backgroundColor), 'rgb(157, 181, 255)', 'dark primary is light cobalt')
    await page.screenshot({ path: `${OUT}/app-home-390x844-dark.png` })
    await context.close()
  }

  // ---------- 4. Entry that bypasses the board: installed, and a direct ?start link, on a fresh device ----------
  for (const [how, init, url] of [
    ['installed (navigator.standalone)', () => Object.defineProperty(navigator, 'standalone', { value: true }), base],
    ['installed (display-mode: standalone)', () => {
      const native = window.matchMedia.bind(window)
      window.matchMedia = q => (q.includes('display-mode: standalone') ? { matches: true, media: q, addEventListener() {}, removeEventListener() {} } : native(q))
    }, base],
    ['direct app link (?start)', () => {}, base + '?start'],
  ]) {
    const { context, page, pageRequests } = await open()
    await page.addInitScript(init)
    await page.goto(url)
    await button(page, 'Continue').waitFor()
    assert.equal(page.url(), base, `${how}: opens the app`)
    assert.ok(!pageRequests.some(p => p.startsWith('/welcome')), `${how}: never loads the landing`)
    assert.equal(await page.locator('.board, .flap, .reels').count(), 0, `${how}: no board`)
    ;(results.bypass ??= []).push(how)
    await context.close()
  }

  async function appChecks(page, context, how) {
    const out = {}
    const noBoard = async where => assert.equal(await page.locator('.board, .flap, .reels, [aria-label="Departures"]').count(), 0, `${where}: no board in the app`)
    await noBoard('Home')
    // Landing-aligned colors, in the familiar structure: header, five tabs, Help.
    const style = await page.evaluate(() => {
      const css = el => getComputedStyle(document.querySelector(el))
      return {
        bg: getComputedStyle(document.body).backgroundColor,
        primary: [css('.primary-action').backgroundColor, css('.primary-action').color],
        brand: css('.brand').color,
        theme: document.querySelector('meta[name="theme-color"]').content,
      }
    })
    assert.deepEqual(style, { bg: 'rgb(238, 242, 251)', primary: ['rgb(36, 70, 166)', 'rgb(242, 246, 255)'], brand: 'rgb(36, 70, 166)', theme: '#eef2fb' })
    out.colors = style
    assert.deepEqual(await page.locator('nav.tabs button').allTextContents(), ['Home', 'Topics', 'Phrasebook', 'Stats', 'Settings'])
    await button(page, 'Help').waitFor()
    await noSidewaysScroll(page, 'app Home')
    // Saving and offline: the app, unlike the landing, registers its service worker.
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()), null, { timeout: 30000 })
    out.serviceWorker = 'registered by the app (none on the landing)'
    await page.screenshot({ path: `${OUT}/app-home-390x844.png` })

    /** Everything in every database on the device, but the clock reading that Home renews each time it opens. */
    const stored = async () => {
      const all = await page.evaluate(readAll)
      delete all['lingo-lite-loop'].stores.state
      return all
    }
    const before = await stored()
    const nothingLearned = async where => {
      const db = await stored()
      for (const t of ['cards', 'introductions', 'stars', 'focus', 'foundations', 'sessions', 'answers', 'conversationCards', 'conversationRuns'])
        assert.deepEqual(db['lingo-lite-manual'].stores[t], [], `${where}: ${t} is empty`)
      for (const t of ['runs', 'responses', 'finishes', 'introductions', 'cards']) assert.deepEqual(db['lingo-lite-loop.ko'].stores[t], [], `${where}: the path's ${t} is empty`)
      assert.deepEqual(db, before, `${where}: storage unchanged`)
    }

    // Korean basics: Start Here's first lesson shows and plays hello and thank you; looking writes nothing.
    await button(page, 'Topics').click()
    await button(page, /^1\. Say these first/).click()
    for (const id of ['hello', 'thank-you']) {
      await button(page, show(id)).click()
      const card = page.locator('.show')
      await card.getByText(hangul(id), { exact: true }).waitFor()
      await hear(page, button(page, 'Play', card), id + '.mp3')
      await hear(page, button(page, 'Play slowly', card), id + '.slow.mp3')
      await card.getByText('Tap anywhere to close').click()
    }
    await noBoard('Start Here')
    await page.getByRole('button', { name: 'Home', exact: true }).click()
    await nothingLearned('Korean basics')
    out.koreanBasics = 'Start Here lesson 1: hello and thank-you show cards, both speeds'

    // The gold path: from the ready home, Phrasebook then the pinned Quick Phrase (two taps); and by search.
    for (const g of GOLD) {
      assert.ok(quickPhrases.includes(g.id), `${g.id} is pinned`)
      assert.equal(phraseIds(findPhrases(g.query))[0], g.id, `"${g.query}" finds ${g.id} first`)
      await page.getByRole('button', { name: 'Home', exact: true }).click()
      await button(page, 'Continue').waitFor()
      const start = Date.now()
      await page.getByRole('button', { name: 'Phrasebook', exact: true }).click()
      await page.locator('.pins .pin', { hasText: new RegExp(`^${english(g.id).replace(/[?.*+()]/g, '\\$&')}$`) }).click()
      const card = page.locator('.show')
      await card.getByText(hangul(g.id), { exact: true }).waitFor()
      const toCard = Date.now() - start
      await hear(page, button(page, 'Play', card), g.id + '.mp3')
      await hear(page, button(page, 'Play slowly', card), g.id + '.slow.mp3')
      if (g.id === 'bathroom-where') await page.screenshot({ path: `${OUT}/app-show-card-390x844.png` })
      await button(page, 'Back to Phrasebook').click()
      const search = page.getByRole('searchbox', { name: 'Search phrases' })
      await search.fill(g.query)
      const firstHit = page.locator('.phrasebook .row-main').first()
      assert.equal(await firstHit.getAttribute('aria-label'), show(g.id), `search "${g.query}" shows ${g.id} first`)
      await firstHit.click()
      await card.getByText(hangul(g.id), { exact: true }).waitFor()
      await button(page, 'Back to Phrasebook').click()
      await search.fill('')
      await noBoard(g.task)
      await noSidewaysScroll(page, `Phrasebook ${g.task}`)
      results.gold.push({ task: g.task, id: g.id, taps: 2, automatedMsToCard: toCard, search: g.query, bothSpeeds: true })
    }
    await nothingLearned('gold-path lookup')
    await page.getByRole('button', { name: 'Stats', exact: true }).click()
    assert.match(await page.locator('.calendar-facts').innerText(), /Current streak\s+0 days/)
    await noSidewaysScroll(page, 'Stats')
    await page.getByRole('button', { name: 'Topics', exact: true }).click()
    await page.locator('li.row.topic').first().waitFor()
    const counts = (await page.locator('li.row.topic .muted').allTextContents()).map(text => /^0\/(\d+) introduced · 0 Learned$/.exec(text.trim()))
    assert.ok(counts.length && counts.every(Boolean), 'nothing is introduced or Learned')
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await noBoard('Settings')
    await noSidewaysScroll(page, 'Settings')
    await page.screenshot({ path: `${OUT}/app-settings-390x844.png` })

    // A return visit goes straight back into the app.
    await page.goto(base)
    await button(page, 'Continue').waitFor()
    assert.equal(page.url(), base, 'returning: the app, not the landing')
    await noBoard('returning')
    out.returning = 'reload of / opens the app'
    out.entry = how
    return out
  }

  assert.deepEqual(errors, [], 'no page errors')
  assert.deepEqual(outside, [], 'nothing outside loopback')
  writeFileSync(`${OUT}/landing-results.json`, JSON.stringify(results, null, 2) + '\n')
  console.log(JSON.stringify(results, null, 2))
  const allChanges = [...Object.values(results.viewports).flatMap(v => v.changes ?? []), results.slowFirstFrame]
  const steady = allChanges.filter(c => c.stallMs === 0).map(c => c.settledMs)
  const stalled = allChanges.filter(c => c.stallMs > 0).map(c => `${c.settledMs} ms with ${c.stallMs} ms of frame stall`)
  console.log(`Landing browser checks passed in ${results.browser}: board flips (${stepMs.toFixed(2)} ms per flip, longest trip ${MAX_TRIP_MS} ms of flips, every flip painted in ${allChanges.length} changes; steady frames settled in ${Math.min(...steady)}–${Math.max(...steady)} ms; after stalls ${stalled.join(', ') || 'none'}), still under reduced motion, a11y and layout from 320×568 to 3440×1440, Seoul's flag and clock, syllables lit by the Clip, entry bypass (started, returning, installed ×2, ?start), app palette, Korean basics and four gold-path lookups with storage unchanged. Artifacts: ${OUT}/`)
} finally {
  await browser?.close()
  await server.close()
}
