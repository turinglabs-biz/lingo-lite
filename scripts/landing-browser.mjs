// Ticket 10 in the production build, in Chromium at phone width (390×844 and 320×568). Local only: nothing leaves
// loopback. Run after npm run build (npm run test:landing:browser does both).
// - Signed-out visitors land on the public page with the departures board: three rows (English, Say it, Korean) of
//   real split flaps, each cell turning through every glyph of its own reel and stopping by distance, one second at
//   most for any change; fixed Listen and Slow with the Catalog's own Clips, a failure message and retry; static text
//   under reduced motion, also when it is switched on mid-turn. Nothing is downloaded before a tap: no Clip, no
//   service worker, no Echo.
// - Accessibility: a named region, real text for screen readers with the flaps hidden, lang on the Korean rows,
//   keyboard order Listen → Slow → Next phrase, 44px targets, no sideways scroll, every glyph inside its flap.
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
import { BOARD, boardRows, boardStepMs } from '../src/welcome/board.ts'
import { MAX_TRIP_MS, steps } from '../src/welcome/reels.ts'

const OUT = '.cache/ticket-10'
mkdirSync(OUT, { recursive: true })
const english = id => expressionById.get(id).english
const hangul = id => expressionById.get(id).hangul
const show = id => `Show ${english(id)} full screen`
const rows = boardRows()
const stepMs = boardStepMs(rows)
/** Every cell in DOM order: its reel and its face for each board phrase. */
const cells = rows.flatMap(r => r.lines[0].flatMap((line, l) => [...line].map((_, k) => ({ reel: r.reel, faces: r.lines.map(p => p[l][k]) }))))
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
      // Every flap the board inserts, per cell.
      window.flips = new Map()
      window.flapCount = 0
      new MutationObserver(records => {
        for (const r of records)
          for (const n of r.addedNodes) {
            if (n.nodeType !== 1 || !n.classList.contains('flap')) continue
            const cell = n.parentElement
            if (!window.flips.has(cell)) window.flips.set(cell, [])
            window.flips.get(cell).push(n.querySelector('.lower span').textContent)
            window.flapCount++
          }
      }).observe(document, { subtree: true, childList: true })
      window.cellFlips = () => [...document.querySelectorAll('.board .cell')].map(c => window.flips.get(c) ?? [])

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
          if (n instanceof Element && n.classList.contains('flap')) turn.firstFrame = Math.min(turn.firstFrame, (n.shownFrom = paintFrame()))
        return nativeAppend.apply(this, nodes)
      }
      const nativeRemove = Element.prototype.remove
      Element.prototype.remove = function () {
        if (this.classList.contains('flap') && this.isConnected && paintFrame() <= this.shownFrom) turn.unpainted.push(this.querySelector('.lower span').textContent)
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
  const settled = page => page.waitForFunction(() => document.querySelector('.board')?.dataset.settled === 'true')
  const box = async l => { const b = await l.boundingBox(); return [b.x, b.y, b.width, b.height].map(v => Math.round(v * 2) / 2) }
  /** Where a control sits on the page, whatever the scroll: clicks and Tab scroll, a moving control is a layout change. */
  const pageBox = l => l.evaluate(e => { const b = e.getBoundingClientRect(); return [b.x + scrollX, b.y + scrollY, b.width, b.height].map(v => Math.round(v * 2) / 2) })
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
  /** Board text as assistive technology gets it: the hidden real text, or the visible static text. */
  const spokenRows = page => page.locator('.board-rows > li').evaluateAll(lis => lis.map(li => {
    const line = li.querySelector('.board-line')
    const still = li.closest('.board').classList.contains('still')
    const text = still ? [...line.querySelectorAll('.static > span')].find(s => s.getAttribute('aria-hidden') === 'false')?.textContent : line.querySelector('.sr').textContent
    return { label: li.querySelector('small').textContent, lang: line.lang || null, text, flapsHidden: line.querySelector('.reels').getAttribute('aria-hidden') === 'true' }
  }))
  async function expectPhrase(page, index, where) {
    const e = expressionById.get(BOARD[index])
    assert.deepEqual(await spokenRows(page), [
      { label: 'English', lang: null, text: e.english, flapsHidden: true },
      { label: 'Say it', lang: 'ko-Latn', text: e.romanization, flapsHidden: true },
      { label: 'Korean', lang: 'ko', text: e.hangul, flapsHidden: true },
    ], where)
    assert.equal(await page.locator('.board-count').textContent(), `0${index + 1} / 03`)
  }
  const faces = page => page.locator('.board .cell').evaluateAll(cs => cs.map(c => c.dataset.face))

  /** Every cell turned through each glyph from its last face to its new one, then stopped; within a second. */
  async function expectFlips(page, from, to, where) {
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

  /** Each glyph sits inside its flap, every flap inside the board, the board inside the screen. */
  async function boardFits(page, where, minCell = 8) {
    const problems = await page.evaluate(minCell => {
      const out = []
      const board = document.querySelector('.board').getBoundingClientRect()
      if (board.left < 0 || board.right > innerWidth) out.push(`board ${board.left}–${board.right}`)
      document.querySelectorAll('.board .cell').forEach((cell, i) => {
        const c = cell.getBoundingClientRect()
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
    assert.deepEqual(problems, [], where)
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
    const region = page.getByRole('region', { name: 'Departures · Korean' })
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
    await page.locator('h1').click()
    const order = []
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab')
      order.push(await page.evaluate(() => document.activeElement.textContent.trim()))
    }
    const at = order.indexOf('▶ Listen')
    assert.ok(at >= 0 && order[at + 1] === 'Slow 0.75×' && order[at + 2] === 'Next phrase →', `${tag}: keyboard order ${order}`)
    assert.equal(await page.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'solid', 'focus is visible')

    // Layout: no sideways scroll; every glyph inside its flap; the board's first row and controls on the first screen.
    // Tabbing on scrolled the page: measure, and photograph, the first screen as a visitor lands on it.
    await page.evaluate(() => scrollTo(0, 0))
    await noSidewaysScroll(page, tag)
    await boardFits(page, `${tag} board`)
    const [, boardTop] = await pageBox(region)
    const slowBox = await pageBox(slow)
    v.boardTop = boardTop
    v.controlsBottom = slowBox[1] + slowBox[3]
    v.controlsOnFirstScreen = v.controlsBottom <= viewport.height
    assert.ok(boardTop >= 0 && boardTop < viewport.height, `${tag}: the board starts on the first screen`)
    await page.screenshot({ path: `${OUT}/landing-${tag}.png` })
    await page.screenshot({ path: `${OUT}/landing-${tag}-full.png`, fullPage: true })

    // Listen and Slow play the phrase's own Clips, Slow in the Voice just heard; neither moves for any phrase.
    const fixed = [await pageBox(listen), await pageBox(slow)]
    const normal = await hear(page, listen, 'hello.mp3')
    const slowClip = await hear(page, slow, 'hello.slow.mp3')
    assert.equal(slowClip.split('/').at(-2), normal.split('/').at(-2), 'Slow replays the Voice just heard')
    v.clips = [normal, slowClip]
    for (const [i, id] of [[1, 'thank-you'], [2, 'help-me-please'], [0, 'hello']]) {
      await page.evaluate(() => window.resetFlips())
      // Mid-turn, the controls are already where they always are.
      await next.click()
      assert.deepEqual([await pageBox(listen), await pageBox(slow)], fixed, `${tag}: controls fixed while ${id} turns`)
      await settled(page)
      v.changes.push(await expectFlips(page, (i + 2) % 3, i, `${tag} next → ${id}`))
      await expectPhrase(page, i, `${tag} ${id}`)
      assert.deepEqual([await pageBox(listen), await pageBox(slow)], fixed, `${tag}: controls fixed on ${id}`)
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
      await page.waitForFunction(() => document.querySelector('.board').classList.contains('still'))
      assert.equal(await page.locator('.board .flap').count(), 0, 'no flap under reduced motion')
      assert.equal(await page.locator('.board').getAttribute('data-settled'), 'true')
      await expectPhrase(page, 2, 'reduced motion mid-turn')
      await page.emulateMedia({ reducedMotion: 'no-preference' })
      await page.waitForFunction(() => !document.querySelector('.board').classList.contains('still'))

      // Start learning: into the app, which never shows the board.
      await page.getByRole('link', { name: 'Start learning', exact: true }).click()
      await page.waitForURL(base)
      await button(page, 'Start Here · Say these first').waitFor()
      results.app = await appChecks(page, context, 'started')
    }
    await context.close()
  }

  // ---------- 1b. A slow page load: the first frame comes long after the board started turning ----------
  {
    const { context, page } = await open()
    // The board starts turning while src/welcome/main.ts is still building the rest of the page, in the same task (up
    // to 80 ms measured in desktop Chromium). Here that build takes 150 ms longer, as on a slow phone (held at the
    // page's first IntersectionObserver, built after the board), and the first frame's timestamp comes 100 ms after
    // the board started: Chromium stamps the first frame with its earlier begin time, a late or 30 Hz display does not.
    // A board that started its clock when it started turning skips its first flip of every cell here (checked: 25
    // unpainted flips); the board must show that flip and take its full second from the frame it first appears in.
    await page.addInitScript(() => {
      const Native = window.IntersectionObserver
      let slowed = false
      window.IntersectionObserver = class extends Native {
        constructor(...args) {
          if (!slowed && document.querySelector('.board')?.dataset.settled === 'false') {
            slowed = true
            const end = performance.now() + 150
            while (performance.now() < end);
          }
          super(...args)
        }
      }
      // The page sees every frame 100 ms later than Chromium stamps it; the checks above measure Chromium's own stamps.
      const stamped = window.requestAnimationFrame
      window.requestAnimationFrame = cb => stamped(ts => cb(ts + 100))
    })
    await page.goto(base)
    await page.waitForURL(base + 'welcome/')
    await settled(page)
    results.slowFirstFrame = await expectFlips(page, null, 0, 'first board after a slow load and a late first frame')
    await context.close()
  }

  // ---------- 1c. Large text: page zoom, the way Safari's text size control enlarges this px-sized page ----------
  // A phone at 150% or 200% lays the landing out 1.5 or 2 times narrower in CSS px. The page must not scroll sideways
  // or put anything off screen (the situation tracks scroll sideways by design and the app mock-ups crop their own
  // screens); every glyph stays in its flap, Listen, Slow and Next stay whole 44 px targets, and the fixed top bar,
  // however many lines it takes, stays clear of the hero. Not covered: how readable the flaps are (see Ticket 10).
  results.zoom = []
  for (const [phone, phoneHeight] of [[390, 844], [320, 568]])
    for (const zoom of [1.5, 2]) {
      const viewport = { width: Math.round(phone / zoom), height: Math.round(phoneHeight / zoom) }
      const where = `${phone} px phone at ${zoom * 100}%`
      const { context, page } = await open({ viewport, deviceScaleFactor: zoom })
      await page.goto(base)
      await page.waitForURL(base + 'welcome/')
      await settled(page)
      await noSidewaysScroll(page, where)
      await boardFits(page, where, 0)
      const offScreen = await page.evaluate(() => [...document.querySelectorAll('body *')].filter(el => {
        const b = el.getBoundingClientRect()
        return b.width && (b.left < -0.5 || b.right > innerWidth + 0.5) && !el.closest('.track, .phone-screen')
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
      const [topbarBottom, heroTitleTop] = await page.evaluate(() => [document.querySelector('.topbar').getBoundingClientRect().bottom, document.querySelector('.hero h1').getBoundingClientRect().top])
      assert.ok(topbarBottom <= heroTitleTop, `${where}: the top bar (to ${topbarBottom}) clears the title (from ${heroTitleTop})`)
      const minCell = await page.locator('.board .cell').evaluateAll(cs => Math.min(...cs.map(c => c.getBoundingClientRect().width)))
      await page.screenshot({ path: `${OUT}/landing-${phone}-zoom${zoom * 100}.png` })
      results.zoom.push({ where, css: `${viewport.width}x${viewport.height}`, controls, narrowestFlapCssPx: +minCell.toFixed(1) })
      await context.close()
    }

  // ---------- 2. Reduced motion from the start: static, readable, never a flap ----------
  for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 568 }]) {
    const tag = `${viewport.width}x${viewport.height}`
    const { context, page } = await open({ viewport, reducedMotion: 'reduce' })
    await page.goto(base)
    await page.waitForURL(base + 'welcome/')
    await page.locator('.board.still').waitFor()
    await expectPhrase(page, 0, `${tag} reduced`)
    assert.equal(await page.locator('.board .static > span:not([aria-hidden="true"])').first().isVisible(), true)
    assert.equal(await page.locator('.board .reels').first().isVisible(), false)
    for (const [i, id] of [[1, 'thank-you'], [2, 'help-me-please']]) {
      await button(page, 'Next phrase').click()
      await expectPhrase(page, i, `${tag} reduced ${id}`)
      // Only the current phrase is visible; the others only hold the row's height.
      const visibleText = await page.locator('.board .static > span').evaluateAll(s => s.filter(x => getComputedStyle(x).visibility === 'visible').map(x => x.textContent))
      assert.deepEqual(visibleText, [english(id), expressionById.get(id).romanization, hangul(id)])
    }
    assert.equal(await page.evaluate(() => window.flapCount), 0, `${tag}: no flap ever rendered under reduced motion`)
    await hear(page, button(page, 'Listen'), 'help-me-please.mp3')
    await noSidewaysScroll(page, `${tag} reduced`)
    await page.screenshot({ path: `${OUT}/landing-${tag}-reduced.png` })
    results.viewports[tag].reducedMotion = 'static text, 0 flaps, Listen plays'
    await context.close()
  }

  // ---------- 3. Dark scheme: the same neutral board and app ----------
  {
    const { context, page } = await open({ colorScheme: 'dark' })
    await page.goto(base)
    await page.waitForURL(base + 'welcome/')
    await settled(page)
    await page.screenshot({ path: `${OUT}/landing-390x844-dark.png` })
    await page.getByRole('link', { name: 'Start learning', exact: true }).click()
    await button(page, 'Start Here · Say these first').waitFor()
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('.primary-action')).backgroundColor), 'rgb(255, 189, 82)', 'dark primary is amber')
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
    await button(page, 'Start Here · Say these first').waitFor()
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
    assert.deepEqual(style, { bg: 'rgb(238, 240, 243)', primary: ['rgb(43, 47, 54)', 'rgb(255, 249, 233)'], brand: 'rgb(43, 47, 54)', theme: '#eef0f3' })
    out.colors = style
    assert.deepEqual(await page.locator('nav.tabs button').allTextContents(), ['Home', 'Topics', 'Phrasebook', 'Stats', 'Settings'])
    await button(page, 'Help').waitFor()
    await noSidewaysScroll(page, 'app Home')
    // Saving and offline: the app, unlike the landing, registers its service worker.
    await page.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration()), null, { timeout: 30000 })
    out.serviceWorker = 'registered by the app (none on the landing)'
    await page.screenshot({ path: `${OUT}/app-home-390x844.png` })

    const stored = () => page.evaluate(async () => {
      const db = await new Promise((resolve, reject) => { const r = indexedDB.open('lingo-lite'); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
      const tables = {}
      for (const name of db.objectStoreNames) tables[name] = await new Promise(resolve => { const r = db.transaction(name).objectStore(name).getAll(); r.onsuccess = () => resolve(r.result) })
      db.close()
      return tables
    })
    const before = JSON.stringify(await stored())
    const nothingLearned = async where => {
      const db = await stored()
      for (const t of ['cards', 'introductions', 'stars', 'focus', 'ignored', 'foundations', 'sessions', 'answers', 'conversationCards', 'conversationRuns'])
        assert.deepEqual(db[t] ?? [], [], `${where}: ${t} is empty`)
      assert.equal(JSON.stringify(db), before, `${where}: storage unchanged`)
    }

    // Korean basics: Start Here's first lesson shows and plays hello and thank you; looking writes nothing.
    await button(page, 'Start Here · Say these first').click()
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
      await button(page, 'Start Here · Say these first').waitFor()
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
    assert.match((await page.getByRole('heading', { name: 'Expressions', exact: true }).locator('xpath=following-sibling::*[1]').textContent()).trim(), /^0 of \d+ introduced · 0 Learned$/)
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await noBoard('Settings')
    await noSidewaysScroll(page, 'Settings')
    await page.screenshot({ path: `${OUT}/app-settings-390x844.png` })

    // A return visit goes straight back into the app.
    await page.goto(base)
    await button(page, 'Start Here · Say these first').waitFor()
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
  const allChanges = [...Object.values(results.viewports).flatMap(v => v.changes), results.slowFirstFrame]
  const steady = allChanges.filter(c => c.stallMs === 0).map(c => c.settledMs)
  const stalled = allChanges.filter(c => c.stallMs > 0).map(c => `${c.settledMs} ms with ${c.stallMs} ms of frame stall`)
  console.log(`Landing browser checks passed in ${results.browser}: board flips (${stepMs.toFixed(2)} ms per flip, longest trip ${MAX_TRIP_MS} ms of flips, every flip painted in ${allChanges.length} changes; steady frames settled in ${Math.min(...steady)}–${Math.max(...steady)} ms; after stalls ${stalled.join(', ') || 'none'}), static under reduced motion, a11y and layout at 390×844 and 320×568, entry bypass (started, returning, installed ×2, ?start), app palette, Korean basics and four gold-path lookups with storage unchanged. Artifacts: ${OUT}/`)
} finally {
  await browser?.close()
  await server.close()
}
