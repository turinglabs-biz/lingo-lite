// The learning loop end to end, in Chromium and Playwright's WebKit at phone width (npm run test:loop:browser builds first).
// --relaunch tests what a release ships: dist, and the same source with the test packs (.cache/release-packs-dist).
// Without it, the old private preview (npm run build:loop and build:loop:packs) is tested under its own storage names.
// Every scenario has its own throwaway profile with invented data. Any request outside the loopback servers fails the run.
//   node scripts/loop-browser.mjs [--relaunch] [chromium|webkit] [scenario…]
// What can't apply to the release is listed below by name and printed on every run.
// Not covered: real iPhone Safari, the installed app, the silent switch, VoiceOver, and whether anyone learns anything (R03).
import assert from 'node:assert/strict'
import { AsyncLocalStorage } from 'node:async_hooks'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { join } from 'node:path'
import * as playwright from 'playwright'
import { createServer, preview } from 'vite'
// Before lesson.ts, which reads them once: the Start Here lines the build puts into the app.
import './start-here-terms.ts'
import { heldForNativeReview } from '../src/catalog/withheld.ts'
import { newDirectionCard } from '../src/domain/scheduler.ts'
import { learnCatalog } from '../src/catalog/inventory.ts'
import { drawn, EDITION, expression, firstLesson, PATH, present, showable, siblings } from '../src/path/lesson.ts'
import { publicConversations } from '../src/catalog/publicConversations.ts'
import { labContent } from './lab-pack.ts'
import { mockContent } from './mock-pack.ts'
import { previewName } from '../src/preview.ts'
import { FENCE_VERSION, JOURNAL, KNOWN_LEGACY, manualName, protectedDestination } from '../src/cutover/manifest.ts'

const args = process.argv.slice(2)
const RELAUNCH = args.includes('--relaunch')
const engines = ['chromium', 'webkit'].filter((e) => !args.some((a) => a === 'chromium' || a === 'webkit') || args.includes(e))
const wanted = args.filter((a) => !['chromium', 'webkit', '--relaunch'].includes(a))
/** What the build under test calls something the live app stores (src/preview.ts). The relaunch keeps the plain name. */
const named = RELAUNCH ? (name) => name : previewName
/** Its databases: the lesson's, the shared days, and the Progress its other screens use. */
const LOOP = named('lingo-lite-loop.ko')
const SHARED = named('lingo-lite-loop')
const APP = RELAUNCH ? manualName('ko') : previewName('lingo-lite')
/** The live app's Progress. The preview must never open it; the relaunch empties and fences it. */
const LIVE = 'lingo-lite'
/** The served builds and the dev server's flag: everything else that differs between the two targets. */
const TARGET = RELAUNCH
  ? { app: 'dist', packs: '.cache/release-packs-dist', loop: '0', vite: '.cache/loop-vite-relaunch', shots: '.cache/relaunch-loop-shots' }
  : { app: '.cache/loop-dist', packs: '.cache/loop-packs-dist', loop: '1', vite: '.cache/loop-vite', shots: '.cache/loop-shots' }
const packCache = (id) => `lingo-lite-pack-${RELAUNCH ? '' : 'preview.'}${id}-`
/** Scenarios that are about something the relaunch build isn't, and what covers it there instead. */
const NOT_ON_RELAUNCH = {
  besideLiveData: 'the relaunch replaces the live data instead of running beside it: r12-fixture-browser.mjs --frozen (what is deleted, kept and fenced) and relaunch-browser.mjs returningLearner; its screen walk runs here as freshAddress',
  publicAddress: 'only the preview refuses public addresses; the release must start there: relaunch-browser.mjs publicAddress',
}
/** Assertions that read differently on the relaunch build. The rest of each scenario is the same. */
const CHANGED_ON_RELAUNCH = {
  sound: 'the databases are the relaunch’s own set, with every old one empty and fenced; the “no launch marker” check leaves out the transition journal',
  oneRun: 'each tab first passes the transition and watches for a reset, as the app’s gate does; the database set is as in sound',
  leaveAndRoutes: 'Settings offers Reset Progress (relaunch-browser.mjs resetGoesHome and --frozen --reset use it)',
  freshAddress: 'there is no ignored store at all; nothing is stored under a preview name, only the relaunch’s databases exist, and Echo’s cache is there but empty',
}
/** Half the cores, because each scenario is a whole browser. More than 8 only makes them wait for each other. */
const AT_ONCE = Math.max(4, Math.min(8, Math.floor(availableParallelism() / 2)))
/** How long each scenario took last time, so the longest start first and none is left to run alone at the end. */
const TIMES = RELAUNCH ? '.cache/relaunch-loop-times.json' : '.cache/loop-times.json'

for (const dir of [TARGET.app, TARGET.packs]) {
  assert.ok(existsSync(`${dir}/index.html`), `${dir} is missing: use npm run ${RELAUNCH ? 'build and build:packs' : 'build:loop and build:loop:packs'}`)
}
if (RELAUNCH) {
  for (const dir of [TARGET.app, TARGET.packs]) for (const file of ['index.html', 'sw.js']) console.log(`${createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')}  ${dir}/${file}`)
  for (const [name, why] of Object.entries(NOT_ON_RELAUNCH)) console.log(`not run on relaunch: ${name} (${why})`)
  for (const [name, how] of Object.entries(CHANGED_ON_RELAUNCH)) console.log(`different on relaunch: ${name} (${how})`)
}

// ---------- Servers ----------

/** Paths of recordings to refuse. The fault is in the server, so the browser meets a real failed request. */
let refuseClips = false
const faults = {
  name: 'clip-faults',
  configurePreviewServer(s) {
    s.middlewares.use((req, res, next) => (refuseClips && req.url.includes('.mp3') ? res.writeHead(404).end() : next()))
  },
}
const local = { port: 0, host: '127.0.0.1', open: false }
const serve = async (outDir, plugins = []) => {
  const server = await preview({ logLevel: 'error', build: { outDir }, preview: local, plugins })
  return { base: `http://127.0.0.1:${server.httpServer.address().port}/`, close: () => { server.httpServer.closeAllConnections(); return server.close() } }
}
const app = await serve(TARGET.app)
const broken = await serve(TARGET.app, [faults])
refuseClips = true
const packs = await serve(TARGET.packs)
// The real storage module, for races a screen can't stage.
process.env.LINGO_LOOP = TARGET.loop
const dev = await createServer({ logLevel: 'error', cacheDir: TARGET.vite, server: { ...local, strictPort: false } })
await dev.listen()
const store = { base: `http://127.0.0.1:${dev.httpServer.address().port}/`, close: () => dev.close() }

// ---------- A throwaway browser ----------

/** Lets a test refuse writes to one store, as a full disk would. */
function installFaults() {
  window.refuse = null
  for (const method of ['add', 'put']) {
    const real = IDBObjectStore.prototype[method]
    IDBObjectStore.prototype[method] = function (...rest) {
      if (window.refuse?.db === this.transaction.db.name && window.refuse.store === this.name) throw new DOMException('refused by the test', 'QuotaExceededError')
      return real.apply(this, rest)
    }
  }
  window.ended = 0
  const play = HTMLMediaElement.prototype.play
  HTMLMediaElement.prototype.play = function () {
    if (!this.counted) {
      this.counted = true
      this.addEventListener('ended', () => window.ended++)
    }
    window.plays = (window.plays ?? 0) + 1
    window.playing = this
    return play.call(this)
  }
}

/** What each running scenario's pages did around loads and the offline worker. Printed only if the scenario fails. */
const traces = new AsyncLocalStorage()
const TRACE = '[lingo-trace] '
/** It only listens. It goes through the console, so it stores nothing and still arrives while a page is being replaced. */
function installTrace([mark, journal]) {
  const say = (text) => console.debug(`${mark}${Math.round(performance.now())} ms: ${text}`)
  const workers = globalThis.ServiceWorkerContainer && navigator.serviceWorker
  const stateOf = (worker) => worker?.state ?? 'none'
  say(`load ${location.pathname}, controller ${stateOf(workers?.controller)}`)
  const follow = (worker) => worker?.addEventListener('statechange', () => say(`worker ${worker.state}`))
  if (workers) {
    workers.addEventListener('controllerchange', () => { say(`controller changed, ${stateOf(workers.controller)}`); follow(workers.controller) })
    const register = ServiceWorkerContainer.prototype.register
    ServiceWorkerContainer.prototype.register = function (...rest) {
      say(`register, controller ${stateOf(this.controller)}`)
      follow(this.controller)
      const done = register.apply(this, rest)
      // Playwright's `serviceWorkers: 'block'` answers with no registration.
      done.then((r) => say(r ? `registered: installing ${stateOf(r.installing)}, active ${stateOf(r.active)}` : 'registration blocked'), () => {})
      return done
    }
  }
  const open = IDBFactory.prototype.open
  IDBFactory.prototype.open = function (name, ...rest) {
    const from = performance.now()
    const request = open.call(this, name, ...rest)
    if (name === journal) request.addEventListener('success', () => { if (performance.now() - from > 1000) say(`journal opened after ${Math.round(performance.now() - from)} ms`) })
    return request
  }
  globalThis.navigation?.addEventListener('navigate', (e) => { if (e.navigationType === 'reload') say(`reload asked for by ${new Error().stack.split('\n').slice(2).join(' < ') || 'the browser'}`) })
}

/** Every process of this script's own browser, found by its throwaway profile path, killed with no chance to tidy up. */
function killBrowser(profile) {
  const rows = execFileSync('ps', ['-axww', '-o', 'pid=,ppid=,command='], { encoding: 'utf8', maxBuffer: 1 << 26 }).split('\n').map((l) => /^\s*(\d+)\s+(\d+)\s+(.*)$/.exec(l)).filter(Boolean)
  const doomed = new Set(rows.filter((r) => r[3].includes(profile)).map((r) => r[1]))
  assert.ok(doomed.size > 0, 'found no browser process for this profile')
  for (let grew = true; grew; ) {
    grew = false
    for (const [, pid, ppid] of rows) if (doomed.has(ppid) && !doomed.has(pid)) grew = !!doomed.add(pid)
  }
  for (const pid of doomed) {
    try { process.kill(Number(pid), 'SIGKILL') } catch { /* already gone with its parent */ }
  }
}

const readAll = async () => {
  const done = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
  const out = {}
  for (const { name } of await indexedDB.databases()) {
    const db = await done(indexedDB.open(name))
    out[name] = { version: db.version, stores: {} }
    for (const s of db.objectStoreNames) out[name].stores[s] = await done(db.transaction(s).objectStore(s).getAll())
    db.close()
  }
  return out
}

/** Reports every database, localStorage key and cache a page of the app asks for by name. */
function installWatch() {
  if (location.pathname.endsWith('.png')) return
  const watch = (proto, methods) => {
    for (const method of methods) {
      const real = proto?.[method]
      if (real) proto[method] = function (name, ...rest) { window.touched(String(name)); return real.call(this, name, ...rest) }
    }
  }
  watch(IDBFactory.prototype, ['open', 'deleteDatabase'])
  watch(Storage.prototype, ['getItem', 'setItem', 'removeItem'])
  watch(globalThis.CacheStorage?.prototype, ['open', 'delete', 'has'])
}

async function browser(engine, site, options = {}) {
  const profile = mkdtempSync(join(tmpdir(), 'lingo-loop-'))
  const w = { engine, site, problems: [] }
  const trace = traces.getStore()
  w.start = async () => {
    w.context = await playwright[engine].launchPersistentContext(profile, { viewport: { width: 390, height: 844 }, ...options })
    await w.context.addInitScript(installFaults)
    await w.context.addInitScript(installTrace, [TRACE, JOURNAL])
    w.context.on('console', (m) => { if (m.text().startsWith(TRACE)) trace?.push(m.text().slice(TRACE.length)) })
    w.context.on('request', (r) => { if (/^(http|ws)/.test(r.url()) && !r.url().startsWith(site.base)) w.problems.push(`outside request ${r.url()}`) })
    w.context.on('page', (p) => p.on('pageerror', (e) => w.problems.push(`page error ${e.message}`)))
  }
  w.kill = async () => {
    const closed = new Promise((resolve) => w.context.once('close', resolve))
    killBrowser(profile)
    await closed
    await w.start()
  }
  /** Closes the browser properly and opens it again, so everything it stored is on the disk. */
  w.restart = async () => {
    await w.context.close()
    await w.start()
  }
  w.close = async () => {
    await w.context.close().catch(() => {})
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
  /** Opens the app as a learner does, through the landing page when it is shown. */
  w.enter = async (at) => {
    const page = await w.context.newPage()
    page.setDefaultTimeout(15_000)
    if (at) await page.clock.setFixedTime(new Date(at))
    await page.goto(site.base)
    const start = page.getByRole('link', { name: 'Start learning', exact: true })
    await page.locator('.home-hero h1').or(start).first().waitFor()
    if (await start.count()) await start.first().click()
    await page.locator('.home-hero h1').waitFor()
    // The title comes before the saved data. The streak is there only once that is read, so its database exists.
    await page.locator('.path-streak').waitFor()
    return page
  }
  /** Everything stored. With the server gone, it is read from a page of the app that is already open. */
  w.dump = async (from) => {
    if (from) return from.evaluate(readAll)
    const page = await w.context.newPage()
    try {
      await page.goto(site.base + 'apple-touch-icon.png')
      return await page.evaluate(readAll)
    } finally {
      await page.close()
    }
  }
  w.put = (page, db, storeName, rows) => page.evaluate(async ([name, s, values]) => {
    const conn = await new Promise((resolve, reject) => { const r = indexedDB.open(name); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    await new Promise((resolve, reject) => {
      const tx = conn.transaction(s, 'readwrite')
      values.forEach((v) => tx.objectStore(s).put(v))
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
    conn.close()
  }, [db, storeName, rows])
  /** A picture of the whole page to look at (.cache/loop-shots). Nothing is checked by it. */
  w.shot = (page, name) => (engine === 'chromium' ? page.screenshot({ path: `${TARGET.shots}/${name}.png`, fullPage: true }) : undefined)
  /** From now on, collects the names every page of the app touches. Call it before opening one. */
  w.watch = async () => {
    const names = new Set()
    await w.context.exposeFunction('touched', (name) => { names.add(name) })
    await w.context.addInitScript(installWatch)
    return names
  }
  await w.start()
  return w
}

// ---------- What a learner does ----------

const flat = (s) => s.replace(/\s+/g, ' ').trim()
const button = (page, name) => page.getByRole('button', { name, exact: true })
const feedback = (page) => page.locator('.path-feedback h3')
const refuse = (page, db, storeName) => page.evaluate((r) => { window.refuse = r }, db && { db, store: storeName })
const quietSwitch = (page) => page.getByRole('switch', { name: 'Quiet', exact: true })
const quietIs = async (page, on) => { await page.locator(`.quiet-button[aria-checked="${on}"]`).waitFor() }
const plays = (page) => page.evaluate(() => window.plays ?? 0)
const hangul = (id) => expression(id).hangul
/** Waits until this phrase's Korean is written in the lesson. */
const reads = (page, id) => page.waitForFunction((korean) => document.querySelector('.session')?.innerText.replace(/\s+/g, ' ').includes(korean), hangul(id))
const HELPED = 'this one won’t count toward your score'
/** Home always offers Continue. Only this line says that it goes on with a saved attempt. */
const isPaused = (page) => page.getByText(/^Paused: \d+ of \d+ answered\.$/).waitFor()
const pause = async (page) => {
  await button(page, 'Pause lesson').click()
  await isPaused(page)
}
const resume = async (page) => {
  await isPaused(page)
  await button(page, 'Continue').click()
  await page.locator('.session').waitFor()
}
/** The lessons, reviews, Conversations and a paused attempt's end are on Your path, one tap from Home. */
async function toRoute(page) {
  const route = page.locator('.path-route')
  await button(page, 'Your path').or(route).first().waitFor()
  if (!(await route.count())) await button(page, 'Your path').click()
  await route.waitFor()
}
async function toHome(page) {
  await button(page, 'Back to Home').click()
  await page.locator('.path-home .path-streak').waitFor()
}
/** Waits for something Your path says, and goes back to Home. */
async function onRoute(page, text) {
  await toRoute(page)
  await page.getByText(text).waitFor()
  await toHome(page)
}
const discard = async (page) => {
  const inLesson = await page.locator('.session').count()
  if (!inLesson) await toRoute(page)
  await button(page, 'Discard attempt').click()
  await button(page, 'Yes, discard').click()
  if (!inLesson) {
    await button(page, 'Discard attempt').waitFor({ state: 'detached' })
    await toHome(page)
  }
}
/** Leaves a result. After the finish that won the day it says "today". */
const leave = (page) => page.getByRole('button', { name: /^Done for (now|today)$/ }).click()
const HELD = named('lingo-lite.reference.')
/** Waits until no tab says it shows phrases. A killed one takes 3 seconds (STALE_MS in src/reference.ts). */
const noPhrases = (page) => page.waitForFunction((held) => Object.keys(localStorage).every((k) => !k.startsWith(held) || Date.now() - Number(localStorage.getItem(k)) > 3000), HELD)
/** Playwright keeps every page visible, as windows side by side are. This sends one to the background, or back. */
const inView = (page, visible) => page.evaluate((v) => {
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (v ? 'visible' : 'hidden') })
  document.dispatchEvent(new Event('visibilitychange'))
}, visible)
const rootOpacity = (page) => page.evaluate(() => getComputedStyle(document.querySelector('#root')).opacity)
const openTab = (page, name) => page.locator('nav.tabs').getByRole('button', { name, exact: true }).click()
/** Makes every other use of one store wait, until this page closes. It holds a write open there and writes nothing. */
const holdStore = (page, db, storeName) => page.evaluate(([name, s]) => new Promise((resolve, reject) => {
  const opening = indexedDB.open(name)
  opening.onerror = () => reject(opening.error)
  opening.onsuccess = () => {
    const held = opening.result.transaction(s, 'readwrite').objectStore(s)
    const again = () => { held.count().onsuccess = () => { resolve(); again() } }
    again()
  }
}), [db, storeName])
/** From now on, counts this tab's loads and the clicks that reach its document. A click on a removed button reaches nothing. */
async function watchClicks(page) {
  const seen = { loads: 0, console: [] }
  page.on('load', () => { seen.loads++ })
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) seen.console.push(m.text()) })
  await page.evaluate(() => {
    window.clicked = []
    document.addEventListener('click', (e) => window.clicked.push(e.target.textContent), true)
  })
  return seen
}
/** What a tab shows and what became of the button clicked in it, for a failure that would otherwise say only that it timed out. */
async function tabState(page, action, seen) {
  const within = (read) => Promise.race([read.catch((e) => `unreadable: ${e.message.split('\n')[0]}`), new Promise((resolve) => setTimeout(resolve, 5000, 'no answer in 5 s'))])
  return {
    ...seen,
    shows: await within(page.evaluate(() => ({
      clicksReceived: window.clicked ?? 'lost, so the page was replaced',
      headings: [...document.querySelectorAll('h1, h2, h3')].map((e) => e.innerText),
      buttons: [...document.querySelectorAll('button')].map((e) => e.getAttribute('aria-label') ?? e.innerText),
      alerts: [...document.querySelectorAll('[role=alert]')].map((e) => e.innerText),
    }))),
    clickedButton: await within(action.evaluate((e) => ({ connected: e.isConnected, disabled: e.getAttribute('aria-disabled') }))),
  }
}
const latestRun = async (w, page, db = LOOP) => (await w.dump(page))[db].stores.runs.sort((a, b) => a.startedAt - b.startedAt).at(-1)
/** Waits for focus, because it moves just after the new step appears. */
async function focusOn(page, text, message) {
  const read = () => page.evaluate(() => document.activeElement.textContent.replace(/\s+/g, ' ').trim())
  for (let i = 0; i < 40 && (await read()) !== text; i++) await page.waitForTimeout(50)
  assert.equal(await read(), text, message)
}

async function begin(w, page) {
  await button(page, 'Continue').click()
  await page.locator('.session').waitFor()
  return (await latestRun(w)).plan
}

async function teach(page, from = 0) {
  for (const [i, { expressionId, why }] of firstLesson.teach.entries()) {
    if (i < from) continue
    const e = expression(expressionId)
    await page.getByRole('heading', { name: e.english, exact: true }).waitFor()
    const text = flat(await page.locator('.session').innerText())
    for (const part of [`New phrase ${i + 1} of 3`, e.romanization, e.hangul, why]) assert.ok(text.includes(part), `teaching shows ${part}`)
    await focusOn(page, e.english, 'the new phrase takes focus')
    for (const name of ['Play', 'Play slowly']) assert.equal(await button(page, name).count(), 1)
    await button(page, 'Next').click()
  }
}

/** Answers one challenge. `how` may be: wrong, silent ("Can't listen now"), failing (no recording loads), help, slow, key. */
async function respond(page, c, how = {}) {
  await page.locator('#question', { hasText: c.scene }).waitFor()
  if (how.help) {
    await button(page, 'Help').click()
    await page.locator('dialog.help').waitFor()
    await page.keyboard.press('Escape')
    await page.locator('dialog.help').waitFor({ state: 'detached' })
    await page.getByText(HELPED).waitFor()
  }
  const options = page.locator('.path-option')
  if (c.kind === 'recall' || c.kind === 'review') {
    assert.equal(await options.count(), 0, 'no option exists before think-or-say')
    await button(page, 'I’ve thought or said it').click()
  } else if (c.kind === 'listening' && how.silent) {
    // It turns Quiet on, so later listening checks are already written.
    const cannot = button(page, 'Can’t listen now · turn on Quiet')
    if (await cannot.count()) await cannot.click()
  } else if (c.kind === 'listening' && !how.failing) {
    assert.equal(await options.count(), 0, 'no option exists before the recording ends')
    assert.ok(!(await page.locator('.session').innerText()).includes(hangul(c.target)), 'the Korean is not written beside the recording')
    await button(page, how.slow ? 'Play slowly' : 'Play').click()
  } else if (c.kind === 'listening') {
    await button(page, 'Play').click()
    await page.getByText('The recording didn’t play. Read it instead.').waitFor()
  }
  await choose(page, c, how)
}

/** Picks an option that is already open, and checks it. */
async function choose(page, c, how = {}) {
  const options = page.locator('.path-option')
  await options.first().waitFor()
  assert.equal(await options.count(), c.options.length)
  assert.equal(await button(page, 'Check').isDisabled(), true, 'nothing is chosen in advance')
  const pick = how.wrong ? c.options.find((id) => id !== c.target) : c.target
  await options.nth(c.options.indexOf(pick)).click()
  // Safari doesn't focus a clicked button, so a check of where focus goes has to press it by keyboard.
  if (how.key) await button(page, 'Check').press('Enter')
  else await button(page, 'Check').click()
}

async function settled(page, c, how = {}) {
  await feedback(page).waitFor()
  assert.equal(await feedback(page).innerText(), how.wrong ? 'Not quite' : 'Correct')
  assert.equal(await page.locator('.path-option input:not(:disabled)').count(), 0, 'the first answer is locked')
  const text = flat(await page.locator('.path-feedback').innerText())
  assert.ok(text.includes(expression(c.target).english), 'feedback explains the answer')
  if (how.wrong && c.optionsAs === 'korean' && c.kind !== 'review') {
    const wrong = expression(c.options.find((id) => id !== c.target))
    assert.ok(!text.includes(wrong.english), 'feedback does not translate the wrong pick')
  }
}

/** Every challenge of a saved plan, in the order shown, up to the last feedback. `how(challenge, scoredIndex)`. */
async function lesson(page, plan, how = () => ({}), from = 0) {
  const reviews = plan.challenges.filter((c) => c.kind === 'review').length
  for (const [i, c] of plan.challenges.entries()) {
    if (i < from) continue
    // Only an attempt before the first finish teaches (R04).
    if (i === reviews && plan.teach.length && !from) await teach(page)
    await page.locator('#question', { hasText: c.scene }).waitFor()
    assert.equal(await page.locator('.session-title').innerText(), `${i + 1} of ${plan.challenges.length}`)
    const h = how(c, i - reviews)
    await respond(page, c, h)
    await settled(page, c, h)
    if (i < plan.challenges.length - 1) await button(page, 'Next').click()
  }
}

const seeResults = (page) => button(page, 'See results').click()
/** The day's first finish has the day as its main heading, and how the lesson went under it. */
const heading = (page, name) => page.getByRole('heading', { name, exact: true }).waitFor()
/** Flap's place on the finish, frame by frame, until the sequence has ended. It reads the screen, not the styles. */
const friendMoves = (page) => page.evaluate(() => new Promise((resolve) => {
  const seen = new Set()
  const until = performance.now() + 4000
  const look = () => {
    const box = document.querySelector('.reward-friend .flap-body').getBoundingClientRect()
    seen.add(Math.round(box.top))
    if (document.querySelector('.playing') && performance.now() < until) requestAnimationFrame(look)
    else resolve({ places: seen.size, travel: Math.max(...seen) - Math.min(...seen), ended: !document.querySelector('.playing'), moving: document.getAnimations().length })
  }
  look()
}))
const wrongAt = (...indexes) => (_, i) => ({ silent: true, wrong: indexes.includes(i) })
const appOf = (dump) => JSON.stringify(dump[APP])

/**
 * Nothing but the build's own databases exists. The relaunch also has its journal, one Progress database for every old
 * name it knows, and those old names themselves, which must be empty and fenced.
 */
function onlyOwn(dump, message) {
  const relaunch = RELAUNCH ? [JOURNAL, ...KNOWN_LEGACY, ...KNOWN_LEGACY.map(protectedDestination)] : []
  assert.deepEqual(Object.keys(dump).sort(), [...new Set([APP, SHARED, LOOP, ...relaunch])].sort(), message)
  if (RELAUNCH) for (const name of KNOWN_LEGACY) assert.deepEqual(dump[name], { version: FENCE_VERSION, stores: {} }, `${name} stays empty and fenced`)
}

// ---------- Languages, reviews and dates (R06–R08) ----------

const HOUR = 3_600_000
const DAY = 24 * HOUR
const EPOCH = 'learning-loop-v1'
/** Every card after the first lesson: two phrases were recalled, and each brought its Listen and See along. */
const CARDS_AFTER = [['hello:speak', 0], ...['help-me-please', 'thank-you'].flatMap((id) => [[`${id}:listen`, 0], [`${id}:see`, 0], [`${id}:speak`, 1]])]
const LAB = 'Lab test pack'
const MOCK = 'Mock test pack'
const loopOf = (pack) => named(`lingo-lite-loop.${pack}`)
const installs = (page) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? '{}'), named('lingo-lite.packs'))
const chosenPack = (page) => page.evaluate((key) => localStorage.getItem(key), named('lingo-lite.pack'))

async function openPicker(page) {
  await page.locator('.language-button').click()
  const picker = page.getByRole('dialog', { name: 'Choose a language' })
  await picker.waitFor()
  return picker
}
const languageIs = (page, name) => button(page, `Language, ${name}`).waitFor()
/** Downloads a language and stays in this one. */
async function getPack(page, name) {
  const picker = await openPicker(page)
  await button(picker, `Download ${name}`).click()
  await button(picker, `Switch to ${name}`).waitFor({ timeout: 90_000 })
  await page.keyboard.press('Escape')
  await picker.waitFor({ state: 'detached' })
}
/** Switches, and waits for the other Home and what it offers. */
async function switchTo(page, name) {
  await button(await openPicker(page), `Switch to ${name}`).click()
  await languageIs(page, name)
  await button(page, 'Continue').waitFor()
}
async function beginPack(w, page, pack, start = 'Continue') {
  if (/phrases$/.test(start) && !(await page.locator('.session').count())) await toRoute(page)
  await button(page, start).click()
  return openRun(w, page, pack)
}
async function openRun(w, page, pack) {
  await page.locator('.session').waitFor()
  // The one attempt still open is the one on screen. When it started can't tell: under a fixed clock two can tie.
  const { runs, finishes } = (await w.dump(page))[loopOf(pack)].stores
  const open = runs.filter((r) => !r.discarded && !finishes.some((f) => f.runId === r.id))
  assert.equal(open.length, 1, 'exactly one attempt is open')
  return open[0]
}

/**
 * Answers an attempt in any language, from its plan alone, from one question up to another. `how(challenge, index)`:
 * `wrong`. Checks that each question shows no choice or answer before it should. Ends on the last feedback.
 */
async function walk(page, plan, how = () => ({}), { from = 0, to = plan.challenges.length, taught = from > 0, reviewLabel } = {}) {
  const reviews = plan.kind ? plan.challenges.length : plan.challenges.filter((c) => c.kind === 'review').length
  for (const [i, c] of plan.challenges.entries()) {
    if (i < from || i >= to) continue
    if (i === reviews && !taught) {
      for (const n of plan.teach.keys()) {
        await page.locator('.session-title', { hasText: `New phrase ${n + 1} of ${plan.teach.length}` }).waitFor()
        await button(page, 'Next').click()
      }
    }
    await page.locator('.session-title', { hasText: new RegExp(`^${i + 1} of ${plan.challenges.length}$`) }).waitFor()
    await page.locator('#question', { hasText: c.scene }).waitFor()
    const { wrong } = how(c, i)
    const think = button(page, 'I’ve thought or said it')
    const option = page.locator('.path-option')
    const rate = button(page, wrong ? 'I needed help' : 'I recalled it')
    const play = page.locator('.play-buttons.large').getByRole('button', { name: 'Play', exact: true })
    await think.or(option).or(play).first().waitFor()
    if (c.direction === 'see') assert.equal(await page.getByRole('img', { name: expression(c.target).english, exact: true }).count(), 1, 'the picture has a name')
    if (await think.count()) {
      assert.equal((await option.count()) + (await rate.count()), 0, 'nothing is shown before think-or-say')
      await think.click()
    } else if (await play.count()) await play.click()
    if (c.selfRated) await rate.click()
    else {
      const pick = wrong ? c.options.find((id) => id !== c.target) : c.target
      const chosen = option.nth(c.options.indexOf(pick))
      if (plan.kind) {
        const label = reviewLabel?.(pick, c.optionsAs) ?? expression(pick)[c.optionsAs === 'korean' ? 'hangul' : 'english']
        assert.ok(flat(await chosen.innerText()).includes(flat(label)), `option ${pick} is where the plan has it`)
      }
      await chosen.click()
      await button(page, 'Check').click()
    }
    await feedback(page).waitFor()
    assert.equal(await feedback(page).innerText(), c.selfRated ? (wrong ? 'You needed help' : 'You recalled it') : wrong ? 'Not quite' : 'Correct')
    if (i < to - 1) await button(page, 'Next').click()
  }
}

/** Phrases that can be asked side by side in one set: none shares its drawing with another, and none is Heard. */
const APART = (() => {
  const used = new Set(firstLesson.teach.map((t) => t.expressionId))
  return learnCatalog.filter((e) => {
    if (e.heard || !drawn(e.id) || used.has(e.id)) return false
    for (const id of [e.id, ...siblings(e.id)]) used.add(id)
    return true
  }).map((e) => e.id)
})()
/** A card that was recalled before: last seen two days ago, remembered for about `stability` days. */
const learned = (id, direction, due, { now = Date.now(), stability = 3 } = {}) => ({
  ...newDirectionCard(id, direction, now - 9 * DAY), due, stability, difficulty: 5, reps: 3, state: 2, scheduledDays: 2, lastReview: now - 2 * DAY,
})
/** Speak is known, so its Listen and See exist too. They are far off unless a test says otherwise. */
const known = (id, due, how) => [learned(id, 'speak', due, how), ...['listen', 'see'].map((d) => ({ ...newDirectionCard(id, d, 0), due: Date.now() + 900 * DAY }))]
/** A saved finish at noon UTC on a date, passed. */
const finishOn = (date, over = {}) => ({ runId: `seed-${date}`, epoch: EPOCH, pack: 'ko', lessonId: firstLesson.id, date, at: Date.parse(`${date}T12:00:00Z`), offset: 0, timeZone: 'UTC', correct: 8, total: 8, passed: true, ...over })
const dateOf = (at) => new Date(at).toISOString().slice(0, 10)
const datesOf = (dump) => Object.fromEntries(dump[SHARED].stores.days.map((d) => [d.date, d.status]))

/** A pass of each of these Korean lessons, on one date. */
const passed = (date, lessons = PATH) => lessons.map((l) => finishOn(date, { runId: `seed-${l.id}-${date}`, lessonId: l.id }))
const lessonRow = (page, map) => page.locator('.path-list li').filter({ has: page.locator('strong', { hasText: new RegExp(`^${map.title}$`) }) })
/** Home after passing one Korean lesson: it says so, and the next one is the one thing to do. */
async function movedOn(page, map = firstLesson) {
  await offers(page, PATH[PATH.indexOf(map) + 1].title)
  assert.equal(await button(page, 'Continue').count(), 1)
  await toRoute(page)
  await lessonRow(page, map).getByText('Passed', { exact: true }).waitFor()
  await toHome(page)
}
/** What Home's Continue opens. */
const offers = (page, title) => page.locator('.path-home h1').getByText(title, { exact: true }).waitFor()

/** A Korean Home whose path is passed, with these cards. The passes were yesterday, so today isn't credited yet. */
async function reviewing(engine, cards, site = app) {
  const w = await browser(engine, site, { timezoneId: 'UTC' })
  const page = await w.enter()
  await w.put(page, LOOP, 'cards', cards)
  await w.put(page, LOOP, 'finishes', passed(dateOf(Date.now() - DAY)))
  await page.reload()
  await onRoute(page, 'Lesson passed: 8 of 8 correct.')
  await page.getByText('Today’s goal: one full lesson').waitFor()
  return { w, page }
}

// ---------- After the path (R10) ----------

const ALL_PASSED = 'You’ve passed every lesson in this path.'
/** Passes all but the last lesson of the Lab or Mock path, yesterday, and opens that last one. */
async function lastLesson(w, page, pack, now = Date.now()) {
  const map = { lab: labContent, mock: mockContent }[pack].path
  await w.put(page, loopOf(pack), 'finishes', map.slice(0, -1).map((l) => finishOn(dateOf(now - DAY), { runId: `seed-${l.id}`, pack, lessonId: l.id })))
  await page.reload()
  await offers(page, map.at(-1).title)
  return beginPack(w, page, pack)
}
/** The achievements listed in Stats, oldest first. */
async function achievements(page) {
  await openTab(page, 'Stats')
  const list = page.getByRole('list', { name: 'Achievements', exact: true })
  await list.waitFor()
  return list.locator('strong').allInnerTexts()
}

// ---------- The Korean course (R09) ----------

const lessonOf = (id) => {
  const map = PATH.find((l) => l.id === id)
  assert.ok(map, `${id} is on the path`)
  return map
}
/** Passes every lesson before this one, yesterday, and waits until Home offers it. */
async function seedUpTo(w, page, id) {
  const before = PATH.slice(0, PATH.indexOf(lessonOf(id)))
  const { finishes } = (await w.dump(page))[LOOP].stores
  await w.put(page, LOOP, 'finishes', passed(dateOf(Date.now() - DAY), before.filter((l) => !finishes.some((f) => f.lessonId === l.id && f.passed))))
  await page.reload()
  await page.locator('.home-hero h1', { hasText: new RegExp(`^${lessonOf(id).title}$`) }).waitFor()
}
/** Opens one lesson as the learner reaches it. If six reviews are due, those come first, once (R07A). */
async function openLesson(w, page, id) {
  await seedUpTo(w, page, id)
  let run = await beginPack(w, page, 'ko')
  if (run.plan.kind) {
    assert.equal(run.recallBefore, id)
    await walk(page, run.plan)
    await seeResults(page)
    run = await beginPack(w, page, 'ko', 'Next lesson')
  }
  assert.deepEqual([run.plan.lessonId, run.plan.formId], [id, 'primary'])
  return run
}
/** Korean text without spaces and punctuation, which differ between the Catalog and the screen. */
const squeeze = (s) => s.replace(/[\s\p{P}]/gu, '')
/**
 * Published lines that contain a withheld one: 약 (medicine) is a syllable of 약국 (pharmacy) and 예약 (booking), and the
 * emergency 도와주세요 (Help!) is part of the polite 좀 도와주세요.
 */
const contains = [...showable].map((id) => squeeze(hangul(id))).filter((korean) => heldForNativeReview.some((held) => korean.includes(squeeze(hangul(held))))).sort((a, b) => b.length - a.length)
/** Withheld phrases on a screen. Only those exact published lines are set aside; anything left of a withheld one counts. */
const withheldIn = (screen) => {
  const rest = contains.reduce((text, line) => text.replaceAll(line, '|'), squeeze(screen))
  return heldForNativeReview.filter((held) => rest.includes(squeeze(hangul(held))))
}
assert.deepEqual([...contains].sort(), ['help-me-please', 'have-reservation', 'reservation-heard', 'pharmacy-where'].map((id) => squeeze(hangul(id))).sort(), 'a new published line with a withheld word in it is looked at first')
assert.deepEqual(withheldIn(`${hangul('pharmacy-where')}\n${hangul('have-reservation')}`), [])
for (const held of heldForNativeReview) assert.ok(withheldIn(`${hangul('pharmacy-where')}\n${hangul(held)}`).includes(held), `${held} would be found`)
for (const word of ['약', '약을', '약국']) assert.deepEqual(withheldIn(word), ['medicine'], `${word} on its own would be found`)

/** From now on keeps the text of every screen of the session, answers and explanations included. */
const recordScreens = (page) => page.evaluate(() => {
  window.recorder?.disconnect()
  window.screens = new Set()
  const keep = () => { const s = document.querySelector('.session'); if (s) window.screens.add(s.innerText) }
  keep()
  window.recorder = new MutationObserver(keep)
  window.recorder.observe(document.body, { childList: true, subtree: true, characterData: true })
})

/** These lessons in path order, with sound and in Quiet by turns: each passes, and opens the one after it. */
async function slices(engine, ids) {
  const w = await browser(engine, app)
  try {
    const page = await w.enter()
    for (const [n, id] of ids.entries()) {
      const map = lessonOf(id)
      const quiet = n % 2 === 1
      if ((await quietSwitch(page).getAttribute('aria-checked')) !== String(quiet)) await quietSwitch(page).click()
      await quietIs(page, quiet)
      const run = await openLesson(w, page, id)
      assert.deepEqual(run.plan.teach, map.teach.map((t) => t.expressionId))
      const scored = run.plan.challenges.filter((c) => c.kind !== 'review')
      assert.deepEqual(scored.map((c) => c.scene), map.forms[0].checks.map((c) => c.scene), 'the approved questions, in their order')
      const before = await plays(page)
      await recordScreens(page)
      await walk(page, run.plan)
      const shown = await page.evaluate(() => [...window.screens])
      // The record is whole: it has every phrase taught, every option in Korean, and the explained answers.
      const text = squeeze(shown.join('\n'))
      for (const c of scored) for (const p of [c.target, ...(c.optionsAs === 'korean' ? c.options : [])]) assert.ok(text.includes(squeeze(hangul(p))), `${id}: the record has ${p}`)
      assert.deepEqual(shown.flatMap(withheldIn), [], `${id} shows no withheld phrase`)
      for (const c of run.plan.challenges) for (const held of heldForNativeReview) assert.ok(![c.target, c.cue, ...c.options].includes(held), `${id} plans ${held}`)
      assert.equal((await plays(page)) > before, !quiet, quiet ? 'Quiet stayed silent' : 'its recordings played')
      if (id === 'cash-only') for (const target of ['insert-card-heard', 'card-ok', 'cash-only-heard', 'pay-cash']) assert.ok(scored.some((c) => c.target === target), `${target} is asked`)
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText(`${scored.length} of ${scored.length} correct`, { exact: true }).waitFor()
      const finish = (await w.dump(page))[LOOP].stores.finishes.find((f) => f.runId === run.id)
      assert.deepEqual([finish.lessonId, finish.passed, finish.total], [id, true, scored.length])
      await leave(page)
      const after = PATH[PATH.indexOf(map) + 1]
      if (!after) assert.equal(await page.locator('.home-hero h1').innerText() === map.title, false, 'no lesson is next')
      await toRoute(page)
      await lessonRow(page, map).getByText('Passed', { exact: true }).waitFor()
      if (after) await lessonRow(page, after).getByText('Next', { exact: true }).waitFor()
      await toHome(page)
    }
  } finally { await w.close() }
  return w.problems
}

// ---------- The live app's data, beside a preview ----------

const KEY_OF = {
  settings: 'id', introductions: 'expressionId', cards: 'key', answers: 'id', sessions: 'id', stars: 'topic', focus: 'expressionId',
  ignored: 'expressionId', foundations: 'id', conversationCards: 'conversationId', conversationRuns: 'id',
}
/** Everything the lesson could offer as a wrong option, and one phrase it teaches. */
const IGNORED = [...new Set(['thank-you', ...firstLesson.forms[0].checks.flatMap((c) => [...c.options, ...firstLesson.slots[c.slot].pool])])].filter((id) => id !== 'hello')
/** A row for every store of the live app at schema 8. */
const LIVE_ROWS = {
  settings: [{ id: 'settings', hangulFirst: true, echo: true }],
  focus: [{ expressionId: 'beer', at: 1 }],
  ignored: IGNORED.map((expressionId) => ({ expressionId, at: 2 })),
  introductions: [{ expressionId: 'sorry', at: 1 }],
  cards: [{ ...newDirectionCard('sorry', 'speak', 1), due: 1 }],
  answers: [{ id: 1, at: 1, sessionId: 's', expressionId: 'sorry', kind: 'speak', correct: true, grade: 'good' }],
  sessions: [{ id: 's', type: 'review', startedAt: 1, endedAt: 9, practiceMs: 8, lastInputAt: 9 }],
  stars: [{ topic: 'greetings', stars: 1 }],
  foundations: [{ id: 'greetings' }],
  conversationCards: [{ conversationId: 'ko-take-taxi', due: 1, reps: 1 }],
  conversationRuns: [{ id: 1, conversationId: 'ko-take-taxi', sessionId: 's', mode: 'free', startedAt: 1, endedAt: 2 }],
}
const LIVE_NAMES = [LIVE, 'lingo-lite.pack.lab', 'lingo-lite.pack.fr', 'korean-made-easy', 'lingo-lite-loop', 'lingo-lite-loop.ko']
const LIVE_KEYS = {
  'lingo-lite.started': '1', 'lingo-lite.pack': 'lab', 'lingo-lite.packs': '{"lab":{"state":"downloading","done":1,"total":2}}',
  'echo-lab.attempts': '[]', 'echo-lab.tester': '"live"', 'echo-lab.model': '"live"', 'echo-lab.on': '["live"]', 'echo-lab.clip-check': '[]',
}
const LIVE_CACHES = ['echo', 'lingo-lite-pack-lab-0']

/** Puts the live app's data on the preview's own address, as if both had been served there. */
async function seedLive(w) {
  const page = await w.context.newPage()
  await page.goto(w.site.base + 'apple-touch-icon.png')
  await page.evaluate(async ([names, keyOf, rows, keys, cacheNames]) => {
    for (const name of names) {
      const db = await new Promise((resolve, reject) => {
        const r = indexedDB.open(name, 80)
        r.onupgradeneeded = () => {
          for (const [s, keyPath] of Object.entries(keyOf)) {
            const made = r.result.createObjectStore(s, { keyPath })
            rows[s].forEach((row) => made.put(row))
          }
        }
        r.onsuccess = () => resolve(r.result)
        r.onerror = () => reject(r.error)
      })
      db.close()
    }
    for (const [k, v] of Object.entries(keys)) localStorage.setItem(k, v)
    for (const name of cacheNames) await (await caches.open(name)).put('/kept', new Response(name))
  }, [LIVE_NAMES, KEY_OF, LIVE_ROWS, LIVE_KEYS, LIVE_CACHES])
  await page.close()
}

const isPreviews = (name) => /^lingo-lite-preview(\.|-|$)/.test(name) || name.startsWith('lingo-lite-pack-preview.')

/** Everything stored on this address that isn't the preview's. Its service worker's precache is left out. */
async function outsidePreview(w) {
  const databases = await w.dump()
  const page = await w.context.newPage()
  await page.goto(w.site.base + 'apple-touch-icon.png')
  const rest = await page.evaluate(async () => {
    const kept = {}
    for (const name of await caches.keys()) {
      if (name.startsWith('workbox-')) continue
      const cache = await caches.open(name)
      kept[name] = await Promise.all((await cache.keys()).map(async (r) => [r.url, await (await cache.match(r)).text()]))
    }
    return { keys: { ...localStorage }, caches: kept }
  })
  await page.close()
  const others = (all) => Object.fromEntries(Object.entries(all).filter(([name]) => !isPreviews(name)).sort(([a], [b]) => a.localeCompare(b)))
  return { databases: others(databases), keys: others(rest.keys), caches: others(rest.caches) }
}

/** Uses every preview screen that saves something, and checks each one has no Ignore. */
async function everyScreen(w) {
  const page = await w.enter()
  const rows = (store) => page.evaluate(async ([name, s]) => {
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open(name); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    const all = await new Promise((resolve) => { const r = db.transaction(s).objectStore(s).getAll(); r.onsuccess = () => resolve(r.result) })
    db.close()
    return all
  }, [APP, store])
  const until = async (check, what) => {
    for (let i = 0; i < 100; i++) {
      if (await check()) return
      await page.waitForTimeout(50)
    }
    assert.fail(`timed out: ${what}`)
  }
  const noIgnore = async (where) => assert.ok(!/ignore/i.test(await page.locator('body').innerHTML()), `${where} shows no Ignore`)
  const tab = (name) => page.locator('nav.tabs').getByRole('button', { name, exact: true }).click()
  /** Answers whatever a session asks until something has been saved. */
  const work = async (where, saved) => {
    const next = button(page, 'Next')
    const said = button(page, 'I said it, show options')
    const option = page.locator('.options button:not(:disabled)')
    for (let i = 0; i < 150 && !(await saved()); i++) {
      await next.or(said).or(option).first().waitFor()
      await noIgnore(where)
      for (const control of [next, said, option]) {
        if (!(await control.count())) continue
        await control.first().click()
        break
      }
      await page.waitForTimeout(50)
    }
    assert.ok(await saved(), `${where} saved an answer`)
  }

  await noIgnore('Home')
  await tab('Phrasebook')
  await page.locator('.focus-pin').first().click()
  await page.locator('.focus-pin.on').first().waitFor()
  await noIgnore('Phrasebook')

  await tab('Settings')
  const hangul = page.locator('#hangul-first')
  await hangul.waitFor()
  assert.equal(await hangul.isChecked(), false, 'the live setting is not read')
  await hangul.click()
  await until(async () => (await rows('settings')).length === 1, 'the setting is saved')
  await page.getByRole('button', { name: /^Echo lab/ }).click()
  await page.getByPlaceholder('Your name').fill('preview')
  await noIgnore('Echo lab')
  await button(page, 'Back to Settings').click()

  await tab('Topics')
  await page.locator('.topic-learn').first().waitFor()
  await noIgnore('Topics')
  await page.locator('.topic-learn').first().click()
  await page.locator('.session').waitFor()
  await work('A Learn session', async () => (await rows('answers')).some((a) => a.kind === 'speak' || a.kind === 'listen'))
  await button(page, 'End session').click()

  await page.locator('nav.tabs').waitFor()
  await tab('Topics')
  await page.getByRole('button', { name: /^1\. Say these first/ }).click()
  await button(page, 'Try both checks').click()
  await button(page, 'Listen').click()
  const choice = (id) => page.locator('.options button.option').filter({ hasText: expression(id)[id === 'slowly-please' ? 'english' : 'hangul'] })
  await choice('slowly-please').click()
  await button(page, 'I said it').click()
  await choice('help-me-please').click()
  await page.getByRole('status').filter({ hasText: 'Lesson complete.' }).waitFor()
  await noIgnore('Start Here')

  await tab('Home')
  await toRoute(page)
  await button(page, 'Conversations').click()
  await page.locator('.conversation-row').first().click()
  await button(page, 'Play with hints').click()
  await work('A Conversation', async () => (await rows('answers')).some((a) => a.kind === 'reply' || a.kind === 'catch'))

  await page.reload()
  await page.locator('.home-hero h1').waitFor()
  const plan = await begin(w, page)
  assert.deepEqual(plan.challenges.map((c) => c.options), firstLesson.forms[0].checks.map((c) => c.options), 'the approved four options, whatever the live app ignores')
  assert.ok(plan.challenges.every((c) => c.options.length === 4))
  await noIgnore('The lesson')
  await lesson(page, plan, wrongAt())
  await seeResults(page)
  await heading(page, 'Lesson passed')

  const mine = await w.dump()
  for (const s of ['focus', 'settings', 'introductions', 'cards', 'answers', 'sessions', 'foundations']) assert.ok(mine[APP].stores[s].length, `the preview saved its own ${s}`)
  if (RELAUNCH) assert.ok(!('ignored' in mine[APP].stores), 'nothing can be Ignored')
  else assert.deepEqual(mine[APP].stores.ignored, [], 'nothing is Ignored')
  assert.deepEqual([mine[LOOP].stores.finishes.length, mine[SHARED].stores.days.length], [1, 1])
}

// ---------- Scenarios ----------

const scenarios = {
  /** M01: the whole journey with sound, 7 of 8, a pass. The screen shows exactly what the R01C map promises. */
  async sound(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      assert.equal(await page.locator('.badges').count(), 0)
      const before = await w.dump()
      const plan = await begin(w, page)
      assert.deepEqual(plan.teach, ['hello', 'help-me-please', 'thank-you'])
      const { checks } = firstLesson.forms[0]
      await teach(page)
      for (const [i, c] of plan.challenges.entries()) {
        const p = present(firstLesson, checks[i], 'sound')
        // Next saves before it moves, so the last question is still there for a moment.
        await page.locator('#question', { hasText: c.scene }).waitFor()
        assert.equal(await page.locator('.session-title').innerText(), `${i + 1} of 8`)
        assert.equal(flat(await page.locator('#question').innerText()), p.prompt)
        await focusOn(page, p.prompt, 'the question takes focus')
        const how = { wrong: i === 2, slow: i === 3 }
        await respond(page, c, how)
        await settled(page, c, how)
        await focusOn(page, how.wrong ? 'Not quite' : 'Correct', 'feedback takes focus')
        const shown = (await page.locator('.path-option').allInnerTexts()).map((t) => flat(t).replace(/ (Right|Your) answer$/, ''))
        assert.deepEqual(shown.map((t) => t.replaceAll(',', '')), p.options.map((o) => o.replaceAll(',', '')))
        if (i < 7) await button(page, 'Next').click()
      }
      assert.equal(await page.evaluate(() => window.plays), 2, 'nothing played by itself')
      assert.equal(await page.evaluate(() => window.ended), 2, 'both recordings really reached their end')
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await focusOn(page, 'Daily goal complete', 'the result takes focus')
      const text = flat(await page.locator('.session').innerText())
      assert.ok(text.includes('7 of 8 correct') && text.includes('First practice day.') && !text.includes('unlocks at'), text)
      assert.equal(await page.locator('.path-credit.celebrate').count(), 1)
      // Hello was only recognised, so it is due and is the one thing left to do.
      assert.deepEqual(await page.locator('.session button').allInnerTexts(), ['Done for today', 'Next lesson', 'Review due phrases'])
      assert.ok(text.includes('1 review still due.') && text.includes(`Next up: ${PATH[1].title}.`), text)
      await leave(page)
      await page.getByText('Daily goal complete').waitFor()
      await page.getByText('Streak: 1 day · Freezes: 0 of 5').waitFor()
      await page.reload()
      await movedOn(page)
      const counted = await w.dump()
      for (let i = 0; i < 2; i++) {
        await button(page, 'See today’s finish again').click()
        await heading(page, 'Daily goal complete')
        const again = flat(await page.locator('.reward').innerText())
        for (const part of ['day streak', '1 of 7 days to a freeze', 'First practice day.', 'Lesson passed', '7 of 8 correct']) assert.ok(again.includes(part), `${part} in ${again}`)
        await button(page, 'Back to Home').click()
      }

      const after = await w.dump()
      // Opening Home notes the time each time, to notice a clock that moves back. Nothing else may differ.
      const but = (dump) => ({ ...dump, [SHARED]: { stores: { ...dump[SHARED].stores, state: dump[SHARED].stores.state.map((s) => ({ ...s, last: { ...s.last, at: 0 } })) } } })
      assert.deepEqual(but(after), but(counted), 'seeing the finish again counts and claims nothing')
      assert.equal(appOf(after), appOf(before), 'a lesson leaves the other screens’ Progress alone')
      onlyOwn(after)
      const { responses, finishes, cards, introductions } = after[LOOP].stores
      assert.equal(responses.length, 8)
      assert.deepEqual(responses.map((r) => r.mode), Array(8).fill('sound'))
      assert.deepEqual([finishes.length, finishes[0].correct, finishes[0].total, finishes[0].passed], [1, 7, 8, true])
      assert.equal(introductions.length, 3)
      // Recall alone grades: Hello was never recalled, so its new card is unchanged. What was said joins Listen and See.
      assert.deepEqual(cards.map((c) => [c.key, c.reps]).sort(), CARDS_AFTER)
      for (const c of cards.filter((x) => x.direction !== 'speak')) {
        const said = responses.find((r) => plan.challenges[r.index].kind === 'recall' && plan.challenges[r.index].target === c.expressionId)
        assert.equal(c.due - said.at, (c.direction === 'listen' ? 24 : 72) * HOUR, `${c.key} waits its hours after the first correct answer`)
      }
      assert.equal(after[SHARED].stores.days.length, 1)
      // The relaunch's own journal does record that the transition is ready; the lesson adds no marker anywhere.
      const study = RELAUNCH ? { ...after, [JOURNAL]: undefined } : after
      assert.ok(!JSON.stringify(study).toLowerCase().includes('ready'), 'no launch marker is written')
    } finally { await w.close() }
    return w.problems
  },

  /** M02: the silent journey, 6 of 8. Daily credit is the same, the lesson isn't passed and no retest is offered. */
  async silent(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      const plan = await begin(w, page)
      await lesson(page, plan, wrongAt(0, 5))
      assert.equal(await page.evaluate(() => window.plays ?? 0), 0, 'no sound was needed')
      await quietIs(page, true)
      await seeResults(page)
      await heading(page, 'Lesson complete')
      const text = flat(await page.locator('.session').innerText())
      for (const part of ['6 of 8 correct', 'Next lesson unlocks at 80%. 7 of 8 needed to pass this lesson.', 'First practice day.']) assert.ok(text.includes(part), `${part} in ${text}`)
      assert.deepEqual(await page.locator('.session button').allInnerTexts(), ['Done for today', 'Review and retry', 'Review due phrases'])
      await leave(page)
      await page.getByText('6 of 8 last time. Get 7 to open the next lesson.').waitFor()
      assert.equal(await page.locator('.path-home .primary-action').count(), 1, 'one main action')
      await onRoute(page, 'Lesson complete: 6 of 8 correct. Next lesson unlocks at 80%.')
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.deepEqual(loop.stores.responses.filter((r) => r.mode === 'silent').map((r) => r.index), [2, 3])
      assert.equal(loop.stores.finishes[0].passed, false)
      assert.equal(shared.stores.days.length, 1)
    } finally { await w.close() }
    return w.problems
  },

  /** R04: a failed lesson is explained and retried on other forms as often as it takes, with one credit for the date. */
  async retest(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      const startRetry = async () => {
        await heading(page, 'Review before you retry')
        await button(page, 'Start new questions').click()
        await page.locator('#question').waitFor()
        return (await latestRun(w)).plan
      }
      let plan = await begin(w, page)
      const forms = [plan.formId]
      let firstFinish
      for (let attempt = 0; attempt < 4; attempt++) {
        assert.equal(plan.teach.length, attempt ? 0 : 3, 'only the first attempt teaches')
        await lesson(page, plan, wrongAt(0, 1, 2))
        await seeResults(page)
        await heading(page, 'Lesson complete')
        assert.equal(await page.locator('.path-credit.celebrate').count(), attempt ? 0 : 1)
        firstFinish ??= (await w.dump())[LOOP].stores.finishes[0]
        await button(page, 'Review and retry').click()
        const missed = [...new Set(plan.challenges.slice(0, 3).map((c) => c.target))]
        for (const id of missed) await page.getByRole('heading', { level: 2, name: expression(id).english, exact: true }).waitFor()
        assert.equal(await page.locator('.path-misses li').count(), missed.length)
        plan = await startRetry()
        forms.push(plan.formId)
      }
      // The fifth attempt is discarded half done, so the sixth must not ask the same questions.
      await respond(page, plan.challenges[0], { silent: true })
      await feedback(page).waitFor()
      await pause(page)
      assert.equal(await page.getByText(/last time/).count(), 0, 'only the open attempt can go on')
      await discard(page)
      await page.getByText('5 of 8 last time. Get 7 to open the next lesson.').waitFor()
      await button(page, 'Continue').click()
      plan = await startRetry()
      forms.push(plan.formId)
      assert.deepEqual(forms, ['primary', 'retest-1', 'retest-2', 'primary', 'retest-1', 'retest-2'])
      await lesson(page, plan, wrongAt())
      await seeResults(page)
      await heading(page, 'Lesson passed')
      assert.deepEqual(await page.locator('.session button').allInnerTexts(), ['Next lesson', 'Review due phrases', 'Done for now'])
      await page.getByText('8 of 8 correct', { exact: true }).waitFor()
      await leave(page)
      await movedOn(page)
      assert.equal(await page.getByText(/last time/).count(), 0)
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.equal(loop.stores.finishes.length, 5)
      assert.deepEqual(loop.stores.finishes.find((f) => f.runId === firstFinish.runId), firstFinish, 'an earlier score never changes')
      assert.deepEqual([shared.stores.days.length, shared.stores.counted.length], [1, 5])
    } finally { await w.close() }
    return w.problems
  },

  /** R04: revisiting a passed lesson and missing the mark keeps the pass. */
  async revisit(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      await lesson(page, await begin(w, page), wrongAt())
      await seeResults(page)
      await leave(page)
      await toRoute(page)
      await button(page, 'Revisit').click()
      await page.locator('#question').waitFor()
      const { plan } = await latestRun(w)
      assert.deepEqual([plan.formId, plan.teach], ['retest-1', []])
      await lesson(page, plan, wrongAt(0, 1, 2))
      await seeResults(page)
      await heading(page, 'Lesson complete')
      await page.getByText('Your earlier pass still counts.').waitFor()
      await page.getByText('5 of 8 correct', { exact: true }).waitFor()
      assert.deepEqual(await page.locator('.session button').allInnerTexts(), ['Next lesson', 'Review due phrases', 'Done for now'])
      await leave(page)
      await movedOn(page)
      assert.equal(await page.getByText(/last time/).count(), 0)
      await toRoute(page)
      await button(page, 'Revisit').waitFor()
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.deepEqual(loop.stores.finishes.map((f) => f.passed).sort(), [false, true])
      assert.equal(shared.stores.days.length, 1)
    } finally { await w.close() }
    return w.problems
  },

  /** A recording that can't be loaded becomes the written check, and a wrong device voice never stands in for it. */
  async brokenAudio(engine) {
    const w = await browser(engine, broken, { serviceWorkers: 'block' })
    try {
      const page = await w.enter()
      await page.evaluate(() => { window.spoken = 0; if (window.speechSynthesis) speechSynthesis.speak = () => window.spoken++ })
      const plan = await begin(w, page)
      await lesson(page, plan, () => ({ failing: true }))
      assert.equal(await page.evaluate(() => window.spoken), 0)
      await seeResults(page)
      await heading(page, 'Lesson passed')
      const { [LOOP]: loop } = await w.dump()
      assert.deepEqual(loop.stores.responses.filter((r) => r.mode === 'silent').map((r) => r.index), [2, 3])
      assert.equal(loop.stores.finishes[0].correct, 8)
    } finally { await w.close() }
    return w.problems
  },

  /** M07: two attempts finished on one date, credited at the same moment from two tabs, give one credited day and one celebration. */
  async twoRuns(engine) {
    const w = await browser(engine, app)
    try {
      const [a, b, home] = [await w.enter(), await w.enter(), await w.enter()]
      await button(home, 'Continue').waitFor()
      // The first finish is saved but not credited yet, so both are waiting for credit together.
      await lesson(a, await begin(w, a), wrongAt())
      await refuse(a, SHARED, 'counted')
      await seeResults(a)
      await button(a, 'Retry save').waitFor()
      await toRoute(b)
      await button(b, 'Revisit').click()
      await b.locator('#question').waitFor()
      await lesson(b, (await latestRun(w)).plan, wrongAt())
      assert.equal((await w.dump())[SHARED].stores.days.length, 0)
      await refuse(a, null)
      // If that tab looked again meanwhile, it offers the saved result instead of the retry.
      await Promise.all([button(a, 'Retry save').or(button(a, 'See results')).click(), seeResults(b)])
      for (const page of [a, b]) await heading(page, 'Lesson passed')
      const celebrations = (await Promise.all([a, b].map((p) => p.locator('.path-credit.celebrate').count()))).sort()
      assert.deepEqual(celebrations, [0, 1])
      // Whichever tab claims the day, its first achievement is celebrated there.
      const medals = (await Promise.all([a, b].map((p) => p.locator('.path-credit.celebrate .medals', { hasText: 'First practice day' }).count()))).sort()
      assert.deepEqual(medals, [0, 1])
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.deepEqual([loop.stores.runs.length, loop.stores.finishes.length], [2, 2])
      assert.deepEqual([shared.stores.days.length, shared.stores.counted.length], [1, 2])
      // A third tab's open Home moves on to the next lesson without a reload.
      await home.getByText('Daily goal complete').waitFor()
      await movedOn(home)
    } finally { await w.close() }
    return w.problems
  },

  /** M07: one run in two tabs, raced through the real storage module. */
  async oneRun(engine) {
    const w = await browser(engine, store)
    try {
      const pages = [await w.context.newPage(), await w.context.newPage()]
      for (const p of pages) await p.goto(store.base + 'apple-touch-icon.png')
      // The relaunch refuses writes until its transition is ready and the tab watches for a reset (src/cutover/entry.tsx).
      if (RELAUNCH) {
        for (const p of pages) {
          await p.evaluate(async () => {
            await import('/@vite/env')
            if (globalThis.__R12_ENABLED__ !== true) throw new Error('the storage module would not run as the relaunch')
            const { transition } = await import('/src/cutover/transition.ts')
            const { resumeReset, watchReset } = await import('/src/cutover/reset.ts')
            if ((await transition()) !== 'ready') throw new Error('the transition did not finish')
            watchReset(await resumeReset())
          })
        }
      }
      const call = (page, name, ...rest) => page.evaluate(async ([fn, values]) => {
        // This page isn't the app's, so it first needs what Vite's dev server gives every page: the build's constants.
        // Without them the storage module would think it is the live app and use the live names.
        await import('/@vite/env')
        if (globalThis.__LEARNING_LOOP__ !== true) throw new Error('the storage module would not run as the learning loop')
        const s = await import('/src/path/store.ts')
        return s[fn](...values)
      }, [name, rest])
      const [run, same] = await Promise.all(pages.map((p) => call(p, 'startRun')))
      assert.deepEqual(same, run, 'two tabs starting at once get one attempt')
      // Help was opened on the first question, then the app closed: the answer can't claim otherwise.
      await call(pages[0], 'mark', run.id, 0, { assisted: true })
      await assert.rejects(call(pages[0], 'answer', run.id, 0, 'not-an-option', { assisted: false, mode: 'sound' }), /Not an answer/)
      for (const [i, c] of run.plan.challenges.entries()) {
        const wrong = c.options.find((id) => id !== c.target)
        const sent = { assisted: false, mode: 'sound' }
        const [x, y] = await Promise.all([call(pages[i % 2], 'answer', run.id, i, c.target, sent), call(pages[(i + 1) % 2], 'answer', run.id, i, wrong, sent)])
        assert.deepEqual(x, y, 'both tabs get the one saved answer')
        assert.equal(x.assisted, i === 0, 'the saved mark counts, whatever the tab says')
        // A repeat after the acknowledgement was lost changes nothing.
        assert.deepEqual(await call(pages[1], 'answer', run.id, i, wrong, { assisted: true, mode: 'silent' }), x)
        if (i === 0) await assert.rejects(call(pages[0], 'finishRun', run.id), /not finished/)
      }
      const [f, g] = await Promise.all(pages.map((p) => call(p, 'finishRun', run.id)))
      assert.deepEqual(f, g, 'both tabs get the one saved finish')
      await Promise.all([...pages, ...pages].map((p) => call(p, 'creditFinishes')))
      const claims = await Promise.all([...pages, ...pages].map((p) => call(p, 'claimCelebration', f.date)))
      assert.equal(claims.filter((c) => c.celebrate).length, 1)
      const saved = await w.dump()
      onlyOwn(saved, 'only the build’s own databases exist')
      const { [LOOP]: loop, [SHARED]: shared } = saved
      assert.deepEqual([loop.stores.responses.length, loop.stores.finishes.length, shared.stores.days.length, shared.stores.counted.length], [8, 1, 1, 1])
      assert.equal(f.correct, loop.stores.responses.filter((r) => r.correct && !r.assisted).length, 'the score is the saved answers')
      assert.ok(loop.stores.cards.every((c) => c.reps === (c.direction === 'speak' ? 1 : 0)), 'each recall graded once')
    } finally { await w.close() }
    return w.problems
  },

  /** M07: the browser dies after the lesson's finish is saved and before the day is credited. */
  async crash(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      await lesson(page, await begin(w, page), wrongAt(0, 1))
      await refuse(page, SHARED, 'counted')
      await seeResults(page)
      await button(page, 'Retry save').waitFor()
      const between = await w.dump()
      assert.deepEqual([between[LOOP].stores.finishes.length, between[SHARED].stores.days.length], [1, 0], 'finish saved, day not credited')
      await w.kill()
      const again = await w.enter()
      await again.getByText('Daily goal complete').waitFor()
      await again.getByText('6 of 8 last time.').waitFor()
      await again.reload()
      await again.getByText('Daily goal complete').waitFor()
      const after = await w.dump()
      assert.deepEqual(after[LOOP].stores.finishes, between[LOOP].stores.finishes)
      assert.deepEqual([after[SHARED].stores.days.length, after[SHARED].stores.counted.length], [1, 1])
    } finally { await w.close() }
    return w.problems
  },

  /** A refused save keeps the learner's answer, and "Retry save" saves it once. */
  async retrySave(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      const plan = await begin(w, page)
      await refuse(page, LOOP, 'introductions')
      await button(page, 'Next').click()
      await page.getByRole('alert').filter({ hasText: 'Couldn’t save' }).waitFor()
      await refuse(page, null)
      await button(page, 'Retry save').click()
      await page.getByRole('heading', { name: 'Could you help me, please?', exact: true }).waitFor()
      await button(page, 'Next').click()
      await page.getByRole('heading', { name: 'Thank you', exact: true }).waitFor()
      await button(page, 'Next').click()
      // The answer and its Grade fail together, on the first recall check.
      for (const c of plan.challenges.slice(0, 4)) {
        await respond(page, c, { silent: true })
        await button(page, 'Next').click()
      }
      const before = await w.dump()
      await refuse(page, LOOP, 'cards')
      await respond(page, plan.challenges[4], { wrong: true, key: true })
      await button(page, 'Retry save').waitFor()
      assert.equal(await page.locator('.path-option input:not(:disabled)').count(), 0, 'the answer can’t change while unsaved')
      await focusOn(page, 'Retry save', 'keyboard focus stays on the button')
      const unsaved = (await w.dump())[LOOP].stores
      for (const s of ['responses', 'cards']) assert.deepEqual(unsaved[s], before[LOOP].stores[s], 'nothing is half saved')
      await refuse(page, null)
      await button(page, 'Retry save').click()
      await settled(page, plan.challenges[4], { wrong: true })
      const { responses, cards } = (await w.dump())[LOOP].stores
      assert.equal(responses.length, 5)
      assert.equal(cards.find((c) => c.key === 'help-me-please:speak').reps, 1)
    } finally { await w.close() }
    return w.problems
  },

  /** A finish refused at 23:59 and retried after midnight keeps the date it was finished on. */
  async midnight(engine) {
    const w = await browser(engine, app, { timezoneId: 'Asia/Seoul' })
    try {
      const page = await w.enter()
      await page.clock.setFixedTime(new Date('2027-01-04T23:59:30+09:00'))
      await lesson(page, await begin(w, page), wrongAt())
      await refuse(page, LOOP, 'finishes')
      await seeResults(page)
      await button(page, 'Retry save').waitFor()
      await page.clock.setFixedTime(new Date('2027-01-05T00:01:00+09:00'))
      await refuse(page, null)
      await button(page, 'Retry save').click()
      await heading(page, 'Lesson passed')
      await heading(page, 'Daily goal complete for 2027-01-04')
      await page.getByText('First practice day.').waitFor()
      await leave(page)
      await page.getByText('Today’s goal: one full lesson').waitFor()
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      const [f] = loop.stores.finishes
      assert.deepEqual([f.date, f.at, f.offset, f.timeZone], ['2027-01-04', Date.parse('2027-01-04T23:59:30+09:00'), 540, 'Asia/Seoul'])
      assert.deepEqual(shared.stores.days.map((d) => d.key), ['learning-loop-v1:2027-01-04'])
    } finally { await w.close() }
    return w.problems
  },

  /**
   * R02A: with the live app's data on the same address, Ignored marks included, every preview screen that saves something
   * leaves all of it exactly as it was, never asks for it by name, and has no Ignore.
   */
  async besideLiveData(engine) {
    const w = await browser(engine, app)
    try {
      await seedLive(w)
      const before = await outsidePreview(w)
      assert.deepEqual(Object.keys(before.databases), [...LIVE_NAMES].sort((a, b) => a.localeCompare(b)))
      assert.equal(before.databases[LIVE].stores.ignored.length, IGNORED.length)
      assert.deepEqual([Object.keys(before.keys).length, Object.keys(before.caches).length], [Object.keys(LIVE_KEYS).length, LIVE_CACHES.length])
      const names = await w.watch()
      await everyScreen(w)
      assert.deepEqual([...names].filter((n) => !isPreviews(n)), [], 'only the preview’s own names are touched')
      for (const name of [APP, LOOP, SHARED, 'lingo-lite-preview.started', 'lingo-lite-preview.pack', 'lingo-lite-preview.quiet', 'lingo-lite-preview.echo-lab.tester']) assert.ok(names.has(name), `${name} is used`)
      assert.ok([...names].some((n) => n.startsWith(HELD)), 'an open Phrasebook is announced')
      assert.deepEqual(await outsidePreview(w), before, 'the live app’s data is unchanged')
    } finally { await w.close() }
    return w.problems
  },

  /** R02A: on a fresh address the same screens create nothing under a live name. */
  async freshAddress(engine) {
    const w = await browser(engine, app)
    try {
      await everyScreen(w)
      if (RELAUNCH) {
        onlyOwn(await w.dump())
        const page = await w.context.newPage()
        await page.goto(w.site.base + 'apple-touch-icon.png')
        const { keys, stored } = await page.evaluate(async () => {
          const stored = {}
          for (const name of await caches.keys()) {
            if (!name.startsWith('workbox-')) stored[name] = (await (await caches.open(name)).keys()).map((r) => r.url)
          }
          return { keys: Object.keys(localStorage), stored }
        })
        assert.deepEqual(keys.filter((k) => !/^(lingo-lite|echo-lab)\./.test(k)), [], 'no key but the app’s own')
        // Settings looks for Echo’s files, which creates their cache. Nothing is in it until the learner turns Echo on.
        assert.deepEqual(stored, { echo: [] }, 'no cache but the offline copy and Echo’s, still empty')
      } else assert.deepEqual(await outsidePreview(w), { databases: {}, keys: {}, caches: {} })
    } finally { await w.close() }
    return w.problems
  },

  /**
   * R02A: on the live site's address the preview stores nothing and registers no service worker. Both addresses are
   * answered from the local build, so nothing is sent to either.
   */
  async publicAddress(engine) {
    const problems = []
    for (const [base, runs] of [['https://lingolite.turinglabs.online/', false], ['https://192.168.1.20/', true]]) {
      const w = await browser(engine, { base })
      try {
        await w.context.route('**/*', (route) => {
          const url = new URL(route.request().url())
          const file = join('.cache/loop-dist', url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname)
          return url.href.startsWith(base) && existsSync(file) ? route.fulfill({ path: file }) : route.abort()
        })
        const names = await w.watch()
        await w.context.exposeFunction('registered', () => { names.add('service worker') })
        await w.context.addInitScript(() => {
          if (globalThis.ServiceWorkerContainer) ServiceWorkerContainer.prototype.register = () => { window.registered(); return new Promise(() => {}) }
        })
        const page = await w.context.newPage()
        await page.goto(`${base}?start`)
        if (runs) {
          await page.locator('.home-hero h1').waitFor()
          for (let i = 0; i < 40 && !names.has('service worker'); i++) await page.waitForTimeout(50)
          assert.ok(names.has(APP) && names.has('service worker'), 'the same check sees a preview that does start')
        } else {
          await page.getByText('This private preview only runs on a private address.').waitFor()
          await page.waitForTimeout(1000)
          assert.deepEqual([...names], [], 'nothing is opened or registered')
          assert.deepEqual(await page.evaluate(async () => [(await indexedDB.databases()).length, localStorage.length]), [0, 0])
        }
      } finally { await w.close() }
      problems.push(...w.problems)
    }
    return problems
  },

  /** Seeded due reviews open the lesson, stay outside the score and can grade; Help removes a check's credit and Grade. */
  async reviewsAndHelp(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      const past = Date.now() - 1000
      await w.put(page, LOOP, 'cards', ['sorry', 'yes', 'no'].map((id, i) => ({ ...newDirectionCard(id, 'speak', past), due: past - i })))
      const plan = await begin(w, page)
      assert.deepEqual(plan.challenges.slice(0, 3).map((c) => [c.kind, c.target]), [['review', 'no'], ['review', 'yes'], ['recognition', 'hello']])
      // Both reviews wrong, one recall check after Help: 7 of 8.
      await lesson(page, plan, (c, i) => ({ silent: true, wrong: i < 0, help: i === 4 }))
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('7 of 8 correct').waitFor()
      const { cards, responses } = (await w.dump())[LOOP].stores
      const reps = Object.fromEntries(cards.map((c) => [c.key, c.reps]))
      assert.deepEqual([reps['no:speak'], reps['yes:speak'], reps['sorry:speak']], [1, 1, 0], 'two reviews fit beside eight checks')
      assert.deepEqual([reps['help-me-please:speak'], reps['thank-you:speak']], [0, 1], 'an assisted recall grades nothing')
      assert.deepEqual(responses.filter((r) => r.assisted).map((r) => r.index), [6])
    } finally { await w.close() }
    return w.problems
  },

  /** Pausing costs nothing, discarding is confirmed and earns nothing. Everything already published stays reachable. */
  async leaveAndRoutes(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      await begin(w, page)
      await pause(page)
      await page.getByText('Paused: 0 of 8 answered.').waitFor()
      assert.equal(await page.locator('.path-list').count(), 0, 'the path is not on Home')
      await toRoute(page)
      await focusOn(page, 'Your path', 'the path takes focus')
      await page.locator('.path-list').getByText('In progress', { exact: true }).waitFor()
      await button(page, 'Discard attempt').click()
      const dialog = page.getByRole('dialog', { name: 'Discard this attempt?' })
      await dialog.waitFor()
      await page.keyboard.press('Escape')
      await dialog.waitFor({ state: 'detached' })
      // The Home tab leads back as well as the button does.
      await openTab(page, 'Home')
      await resume(page)
      await page.getByRole('heading', { name: 'Hello', exact: true }).waitFor()
      await pause(page)
      await discard(page)
      await button(page, 'Continue').waitFor()
      assert.equal(await page.getByText(/^Paused:/).count(), 0)
      await page.getByText('Today’s goal: one full lesson').waitFor()
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.deepEqual([loop.stores.finishes.length, shared.stores.days.length], [0, 0])

      assert.deepEqual(await page.locator('nav.tabs button').allInnerTexts(), ['Home', 'Topics', 'Phrasebook', 'Stats', 'Settings'])
      const tab = (name) => page.locator('nav.tabs').getByRole('button', { name, exact: true }).click()
      await tab('Stats')
      await page.getByRole('heading', { name: 'Your practice' }).waitFor()
      await tab('Topics')
      await page.getByRole('heading', { name: 'All topics' }).waitFor()
      await tab('Phrasebook')
      await page.getByRole('searchbox').first().waitFor()
      await tab('Settings')
      await page.getByText('Show Hangul first').waitFor()
      if (RELAUNCH) assert.equal(await button(page, 'Reset').count(), 1, 'Settings offers Reset Progress')
      else assert.equal(await page.getByText('Reset Progress').count(), 0)
      await tab('Home')
      await toRoute(page)
      await button(page, 'Conversations').click()
      await page.getByRole('heading', { name: 'Essentials', exact: true }).waitFor()
    } finally { await w.close() }
    return w.problems
  },

  /** The whole lesson by keyboard, with text at 200% and reduced motion. */
  async keyboardLargeText(engine) {
    const w = await browser(engine, app, { reducedMotion: 'reduce' })
    try {
      const page = await w.enter()
      // At this size the language button gets its own row, so what is below moves when it arrives.
      await languageIs(page, 'Korean')
      await button(page, 'Continue').waitFor()
      await page.addStyleTag({ content: 'html { font-size: 200% }' })
      const tabKey = engine === 'webkit' ? 'Alt+Tab' : 'Tab'
      const fits = async (where) => {
        const wide = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        assert.ok(wide <= 0, `${where}: ${wide}px wider than the screen`)
      }
      /** Tabs until the control with this name has visible focus. */
      const reach = async (name, back = false) => {
        for (let i = 0; i < 30; i++) {
          const at = await page.evaluate(() => {
            const el = document.activeElement
            const ring = el.matches('input') && el.closest('.path-option') ? el.closest('.path-option') : el
            const box = el.getBoundingClientRect()
            return { name: el.getAttribute('aria-label') ?? el.textContent.trim(), radio: el.matches('input[type=radio]'), outline: getComputedStyle(ring).outlineStyle, seen: box.bottom > 0 && box.top < innerHeight }
          })
          if (name === 'radio' ? at.radio : at.name === name) {
            assert.notEqual(at.outline, 'none', `${name} shows its focus`)
            assert.ok(at.seen, `${name} is on screen when focused`)
            return
          }
          await page.keyboard.press(back ? `Shift+${tabKey}` : tabKey)
        }
        assert.fail(`${name} can't be reached by keyboard`)
      }
      const press = async (name, back) => {
        await reach(name, back)
        await page.keyboard.press('Enter')
      }
      await press('Continue')
      await page.locator('.session').waitFor()
      const { plan } = await latestRun(w)
      /** The two fixed buttons never cover the header, or each other. */
      const clear = async (where) => {
        const covered = await page.evaluate(() => {
          const box = (el) => el.getBoundingClientRect()
          const over = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
          const [quiet, help] = ['.quiet-button', '.help-button'].map((s) => document.querySelector(s))
          const header = [...document.querySelectorAll('.quit, .session-progress, .session-title, .app-header .brand, .language-button')]
          return [...header.flatMap((el) => [quiet, help].filter((b) => over(box(el), box(b))).map((b) => `${b.className} covers ${el.className}`)), ...(over(box(quiet), box(help)) ? ['they overlap'] : [])]
        })
        assert.deepEqual(covered, [], where)
      }
      /** The smallest phone at normal text, then a usual phone at 200%. */
      const layouts = async (where) => {
        for (const [width, size] of [[320, '100%'], [390, '200%']]) {
          await page.setViewportSize({ width, height: 844 })
          await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
          await fits(`${where} at ${width}px, ${size}`)
          await clear(`${where} at ${width}px, ${size}`)
        }
      }
      await quietSwitch(page).waitFor()
      await layouts('lesson')
      await press('Pause lesson', true)
      await isPaused(page)
      await layouts('Home')
      await press('Your path')
      await focusOn(page, 'Your path', 'the path is read out')
      await layouts('Your path')
      await press('Discard attempt')
      await press('Keep it')
      await page.getByRole('dialog').waitFor({ state: 'detached' })
      await press('Quiet')
      await quietIs(page, true)
      await press('Quiet')
      await quietIs(page, false)
      await press('Back to Home', true)
      await focusOn(page, await button(page, 'Your path').textContent(), 'focus returns to where the path was opened')
      await press('Continue', true)
      for (const { expressionId } of firstLesson.teach) {
        await page.getByRole('heading', { name: expression(expressionId).english, exact: true }).waitFor()
        await fits(expressionId)
        await press('Next')
      }
      for (const [i, c] of plan.challenges.entries()) {
        await page.locator('#question', { hasText: c.scene }).waitFor()
        if (c.kind === 'recall') await press('I’ve thought or said it')
        if (i === 2) await press('Can’t listen now · turn on Quiet')
        await page.locator('.path-option').first().waitFor()
        await fits(`check ${i + 1}`)
        await reach('radio')
        await page.keyboard.press('Space')
        for (let n = 0; n < c.options.indexOf(c.target); n++) await page.keyboard.press('ArrowDown')
        await press('Check')
        await feedback(page).waitFor()
        assert.equal(await feedback(page).innerText(), 'Correct')
        await fits(`feedback ${i + 1}`)
        await press(i < 7 ? 'Next' : 'See results')
      }
      await heading(page, 'Lesson passed')
      await fits('result')
      assert.equal(await page.evaluate(() => document.getAnimations().length), 0, 'nothing moves')
      await press('Done for today')
      await page.getByText('Daily goal complete').waitFor()
    } finally { await w.close() }
    return w.problems
  },

  /** Once installed for offline use, the whole lesson works with its server gone, sound included. */
  async offline(engine) {
    const site = await serve(TARGET.app)
    const w = await browser(engine, site)
    try {
      const page = await w.enter()
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await page.reload()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60_000 })
      await site.close()
      await assert.rejects(fetch(site.base), 'the server is really gone')
      await page.reload()
      await button(page, 'Continue').click()
      await page.locator('.session').waitFor()
      const { plan } = await page.evaluate(async (name) => {
        const db = await new Promise((resolve) => { const r = indexedDB.open(name); r.onsuccess = () => resolve(r.result) })
        const rows = await new Promise((resolve) => { const r = db.transaction('runs').objectStore('runs').getAll(); r.onsuccess = () => resolve(r.result) })
        db.close()
        return rows[0]
      }, LOOP)
      await lesson(page, plan)
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('8 of 8 correct', { exact: true }).waitFor()
      await page.reload()
      await movedOn(page)
    } finally { await w.close() }
    return w.problems
  },

  /** M06: offline, the browser is killed at every kind of step. Each time the same step returns, and everything counts once. */
  async resumeEverywhere(engine) {
    const site = await serve(TARGET.app)
    const w = await browser(engine, site)
    try {
      let page = await w.enter()
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await page.reload()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60_000 })
      await w.restart()
      await site.close()
      await assert.rejects(fetch(site.base), 'the server is really gone')
      page = await w.enter()
      const killed = async () => {
        await w.kill()
        page = await w.enter()
        await resume(page)
      }
      const shows = (c) => page.locator('#question', { hasText: c.scene }).waitFor()
      const forward = () => button(page, 'Next').click()

      await button(page, 'Continue').click()
      await page.getByRole('heading', { name: 'Hello', exact: true }).waitFor()
      const { plan } = await latestRun(w, page)
      const [q0, q1, q2, q3, q4, q5, q6, q7] = plan.challenges
      await killed()
      await page.getByRole('heading', { name: 'Hello', exact: true }).waitFor()
      await forward()
      await page.getByRole('heading', { name: 'Could you help me, please?', exact: true }).waitFor()
      await killed()
      await teach(page, 1)

      // A choice that was never checked is not kept, and closing the app is not help.
      await shows(q0)
      await page.locator('.path-option').first().click()
      await killed()
      await shows(q0)
      assert.equal(await page.locator('.path-option input:checked').count(), 0)
      assert.equal(await page.getByText(HELPED).count(), 0)
      // Killed the moment Help is on the screen: it still counts as opened.
      await button(page, 'Help').click()
      await page.locator('dialog.help').waitFor()
      await killed()
      await page.getByText(HELPED).waitFor()
      await choose(page, q0)
      await settled(page, q0)
      await killed()
      await settled(page, q0)
      await page.getByText('this one doesn’t count toward your score').waitFor()
      await noPhrases(page)
      await forward()

      await shows(q1)
      await killed()
      await respond(page, q1)
      await settled(page, q1)
      await forward()

      // Heard to the end: the choices stay open, and the Korean is still not written.
      await shows(q2)
      await button(page, 'Play').click()
      await page.locator('.path-option').first().waitFor()
      await killed()
      await page.locator('.path-option').first().waitFor()
      assert.ok(!(await page.locator('.session').innerText()).includes(hangul(q2.target)))
      await choose(page, q2)
      await settled(page, q2)
      await forward()

      // Written once, written for good, even with Quiet off again.
      await shows(q3)
      await quietSwitch(page).click()
      await reads(page, q3.target)
      await killed()
      await reads(page, q3.target)
      if ((await quietSwitch(page).getAttribute('aria-checked')) === 'true') await quietSwitch(page).click()
      await quietIs(page, false)
      assert.ok((await page.locator('.session').innerText()).includes(hangul(q3.target)))
      await choose(page, q3)
      await settled(page, q3)
      await forward()

      await shows(q4)
      await button(page, 'I’ve thought or said it').click()
      await page.locator('.path-option').first().waitFor()
      await killed()
      await choose(page, q4)
      await settled(page, q4)
      await killed()
      await settled(page, q4)
      await forward()
      for (const c of [q5, q6]) {
        await respond(page, c)
        await settled(page, c)
        await forward()
      }
      await respond(page, q7)
      await settled(page, q7)
      await killed()
      await settled(page, q7)
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('7 of 8 correct').waitFor()
      await w.kill()
      page = await w.enter()
      await movedOn(page)
      await page.getByText('Daily goal complete').waitFor()
      assert.equal(await page.getByText(/^Paused:/).count(), 0)

      const { [LOOP]: loop, [SHARED]: shared } = await w.dump(page)
      const { runs, responses, finishes, cards, introductions } = loop.stores
      assert.deepEqual([runs.length, responses.length, finishes.length, introductions.length, shared.stores.days.length], [1, 8, 1, 3, 1])
      const by = responses.sort((x, y) => x.index - y.index)
      assert.deepEqual(by.map((r) => r.assisted), [true, false, false, false, false, false, false, false])
      assert.deepEqual(by.map((r) => r.mode), ['sound', 'sound', 'sound', 'silent', 'sound', 'sound', 'sound', 'sound'])
      assert.deepEqual(cards.map((c) => [c.key, c.reps]).sort(), CARDS_AFTER)
    } finally { await w.close() }
    return w.problems
  },

  /** M03: a paused retest comes back with the same form and the same order of choices. */
  async resumeRetest(engine) {
    const w = await browser(engine, app)
    try {
      let page = await w.enter()
      await lesson(page, await begin(w, page), wrongAt(0, 1, 2))
      await seeResults(page)
      await button(page, 'Review and retry').click()
      await button(page, 'Start new questions').click()
      await page.locator('#question').waitFor()
      const { id, plan } = await latestRun(w)
      assert.equal(plan.formId, 'retest-1')
      for (const c of plan.challenges.slice(0, 2)) {
        await respond(page, c, { silent: true })
        await settled(page, c)
        await button(page, 'Next').click()
      }
      await page.locator('#question', { hasText: plan.challenges[2].scene }).waitFor()
      await w.kill()
      page = await w.enter()
      await page.getByText('Paused: 2 of 8 answered.').waitFor()
      assert.equal(await page.getByText(/last time/).count(), 0)
      await resume(page)
      const after = await latestRun(w)
      assert.deepEqual([after.id, after.plan], [id, plan])
      await lesson(page, plan, wrongAt(), 2)
      await seeResults(page)
      await heading(page, 'Lesson passed')
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.deepEqual([loop.stores.runs.length, loop.stores.finishes.length, shared.stores.days.length], [2, 2, 1])
    } finally { await w.close() }
    return w.problems
  },

  /** M07: one attempt in two tabs. The one behind catches up, and a discarded attempt takes nothing more. */
  async staleTab(engine) {
    const w = await browser(engine, app)
    try {
      const [a, b] = [await w.enter(), await w.enter()]
      const { challenges: [q0, q1] } = await begin(w, a)
      await resume(b)
      await b.getByRole('heading', { name: 'Hello', exact: true }).waitFor()
      await teach(a)
      await respond(a, q0)
      await settled(a, q0)
      // Back in the other tab, it shows where the attempt is now.
      await b.evaluate(() => window.dispatchEvent(new Event('focus')))
      await settled(b, q0)
      // From one step behind, Next goes to the saved step, never past it.
      await button(a, 'Next').click()
      await a.locator('#question', { hasText: q1.scene }).waitFor()
      await button(b, 'Next').click()
      await b.locator('#question', { hasText: q1.scene }).waitFor()
      await respond(a, q1, { wrong: true })
      await settled(a, q1, { wrong: true })
      await respond(b, q1)
      await settled(b, q1, { wrong: true })
      await pause(a)
      await discard(a)
      await button(a, 'Continue').waitFor()
      await button(b, 'Next').click()
      await b.getByText('This attempt was ended in another tab.').waitFor()
      await button(b, 'Continue').waitFor()
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.deepEqual([loop.stores.runs.length, loop.stores.runs[0].discarded, loop.stores.responses.length], [1, true, 2])
      assert.deepEqual([loop.stores.finishes.length, shared.stores.days.length], [0, 0])
      // The next attempt asks other questions.
      assert.equal((await begin(w, b)).formId, 'retest-1')
    } finally { await w.close() }
    return w.problems
  },

  /** Looking phrases up while paused costs the waiting question only. Pausing, Settings and closing the app cost nothing. */
  async pausedReference(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      const { challenges: [q0, q1, q2] } = await begin(w, page)
      await teach(page)
      await page.locator('#question', { hasText: q0.scene }).waitFor()
      await pause(page)
      await openTab(page, 'Phrasebook')
      await page.getByRole('searchbox').first().waitFor()
      await openTab(page, 'Home')
      await resume(page)
      await page.getByText(HELPED).waitFor()
      await choose(page, q0)
      await settled(page, q0)
      await button(page, 'Next').click()

      await page.locator('#question', { hasText: q1.scene }).waitFor()
      await pause(page)
      await openTab(page, 'Settings')
      await page.locator('#quiet').waitFor()
      await page.reload()
      await resume(page)
      await page.locator('#question', { hasText: q1.scene }).waitFor()
      assert.equal(await page.getByText(HELPED).count(), 0)
      await choose(page, q1)
      await settled(page, q1)
      await button(page, 'Next').click()

      await page.locator('#question', { hasText: q2.scene }).waitFor()
      await pause(page)
      await button(page, 'Help').click()
      await page.locator('dialog.help').waitFor()
      await page.keyboard.press('Escape')
      await page.locator('dialog.help').waitFor({ state: 'detached' })
      await resume(page)
      await page.getByText(HELPED).waitFor()
      await respond(page, q2)
      await settled(page, q2)
      const { responses } = (await w.dump())[LOOP].stores
      assert.deepEqual(responses.sort((x, y) => x.index - y.index).map((r) => r.assisted), [true, false, true])
    } finally { await w.close() }
    return w.problems
  },

  /**
   * Phrases on screen in another tab cost the question that waits or arrives meanwhile, and no other. A tab that comes
   * back with phrases open stays covered until that is saved.
   */
  async otherTab(engine) {
    const w = await browser(engine, app)
    try {
      const [a, b] = [await w.enter(), await w.enter()]
      const { id, challenges: [q0, q1, q2, q3, q4] } = { ...(await begin(w, a)), id: (await latestRun(w)).id }
      const STILL = 'still open in another tab or window'
      const marked = async (i) => !!(await latestRun(w, b)).marks?.[i]?.assisted
      const shows = (c) => a.locator('#question', { hasText: c.scene }).waitFor()
      const helped = () => a.getByText(HELPED).count()
      const go = async (c) => {
        await choose(a, c)
        await settled(a, c)
      }

      // Side by side: the Phrasebook was open before the first question existed.
      await openTab(b, 'Phrasebook')
      await b.getByRole('searchbox').first().waitFor()
      await teach(a)
      await shows(q0)
      await a.getByText(STILL).waitFor()
      assert.equal(await helped(), 1)
      assert.ok(await marked(0), 'saved with the step that showed it')
      await go(q0)

      // In the background it costs nothing.
      await inView(b, false)
      await noPhrases(a)
      await button(a, 'Next').click()
      await shows(q1)
      assert.equal(await helped(), 0)
      await go(q1)
      await button(a, 'Next').click()
      await shows(q2)

      // Back in view, with the save refused: still covered. Once it can be saved, it comes back by itself.
      await refuse(b, LOOP, 'runs')
      await inView(b, true)
      await b.getByRole('dialog', { name: 'Couldn’t save' }).waitFor()
      assert.equal(await rootOpacity(b), '0', 'its phrases can’t be seen')
      assert.equal(await marked(2), false)
      await refuse(b, null)
      await b.getByRole('dialog', { name: 'Couldn’t save' }).waitFor({ state: 'detached' })
      assert.equal(await rootOpacity(b), '1')
      assert.ok(await marked(2), 'saved before it was uncovered')
      await button(a, 'Can’t listen now · turn on Quiet').click()
      await go(q2)

      // Closed there, so the next question is independent again, until Help opens in that tab.
      await openTab(b, 'Home')
      await noPhrases(a)
      await button(a, 'Next').click()
      await shows(q3)
      assert.equal(await helped(), 0)
      await go(q3)
      await button(a, 'Next').click()
      await shows(q4)
      await button(b, 'Help').click()
      await b.locator('dialog.help').waitFor()
      assert.ok(await marked(4))
      await b.keyboard.press('Escape')
      await b.locator('dialog.help').waitFor({ state: 'detached' })
      await button(a, 'I’ve thought or said it').click()
      await go(q4)
      await a.getByText('this one doesn’t count toward your score').waitFor()

      const { responses, cards } = (await w.dump())[LOOP].stores
      assert.deepEqual(responses.sort((x, y) => x.index - y.index).map((r) => [r.runId, r.assisted]), [true, false, true, false, true].map((x) => [id, x]))
      assert.equal(cards.find((c) => c.key === `${q4.target}:speak`).reps, 0, 'an assisted recall grades nothing')
    } finally { await w.close() }
    return w.problems
  },

  /** Answers shown for review count as phrases too: a retest in another tab isn't independent beside them. */
  async otherTabReview(engine) {
    const w = await browser(engine, app)
    try {
      const [a, b] = [await w.enter(), await w.enter()]
      await lesson(a, await begin(w, a), wrongAt(0, 1, 2))
      await seeResults(a)
      await button(a, 'Review and retry').click()
      await heading(a, 'Review before you retry')
      await button(b, 'Continue').click()
      await heading(b, 'Review before you retry')
      await button(a, 'Start new questions').click()
      await a.getByText(HELPED).waitFor()
      const { plan: { challenges: [q0, q1] } } = await latestRun(w)
      await leave(b)
      await noPhrases(a)
      await respond(a, q0, { silent: true })
      await settled(a, q0)
      await button(a, 'Next').click()
      await a.locator('#question', { hasText: q1.scene }).waitFor()
      assert.equal(await a.getByText(HELPED).count(), 0)
    } finally { await w.close() }
    return w.problems
  },

  /** Quiet can be turned on and off inside Help and on a full-screen card, where the page behind can't be reached. */
  async quietFullScreen(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      /** Presses the dialog's own Quiet, and checks that nothing covers it at the smallest width and at large text. */
      const works = async (scope, where) => {
        const quiet = scope.getByRole('switch', { name: 'Quiet', exact: true })
        for (const [width, size] of [[320, '100%'], [390, '200%'], [390, '100%']]) {
          await page.setViewportSize({ width, height: 844 })
          await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
          const problems = await quiet.evaluate((el) => {
            const a = el.getBoundingClientRect()
            const others = [...el.closest('dialog').querySelectorAll('.help-button, .help-close, .help-head h2, .show .illustration, .show-hangul')]
            const over = others.filter((o) => { const b = o.getBoundingClientRect(); return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom })
            return [...over.map((o) => `over ${o.className || o.tagName}`), ...(a.left < 0 || a.right > innerWidth ? ['off screen'] : [])]
          })
          assert.deepEqual(problems, [], `${where} at ${width}px, ${size}`)
        }
        for (const on of [true, false]) {
          await quiet.click()
          await scope.locator(`.quiet-button[aria-checked="${on}"]`).waitFor()
        }
        assert.ok(await scope.evaluate((el) => el.closest('dialog').open), `${where} stays open`)
      }
      await button(page, 'Help').click()
      const help = page.locator('dialog.help')
      await help.waitFor()
      await works(help, 'Help')
      await help.getByRole('button', { name: /^Show .* full screen$/ }).first().click()
      await help.locator('.show').waitFor()
      await works(help, 'a card in Help')
      // It stops a recording from there as well.
      await help.getByRole('button', { name: 'Play slowly', exact: true }).click()
      await page.waitForFunction(() => window.playing && !window.playing.paused)
      await help.getByRole('switch', { name: 'Quiet', exact: true }).click()
      await page.waitForFunction(() => window.playing.paused)
      assert.equal(await page.evaluate(() => window.ended), 0, 'it was stopped, not finished')
      await help.getByRole('switch', { name: 'Quiet', exact: true }).click()
      await button(help, 'Back to Help').click()
      await button(help, 'Close').click()
      await help.waitFor({ state: 'detached' })

      await openTab(page, 'Topics')
      await page.getByRole('button', { name: /^1\. Say these first/ }).click()
      await page.getByRole('button', { name: /^Show .* full screen$/ }).first().click()
      const card = page.locator('dialog.foundation-show')
      await card.waitFor()
      await works(card, 'a Start Here card')
    } finally { await w.close() }
    return w.problems
  },

  /** M06: a refused step, mark, answer or finish keeps the learner where they are, and is saved once in the end. */
  async failedSaves(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      const plan = await begin(w, page)
      const [q0, q1] = plan.challenges
      const retry = async (storeName, action) => {
        await refuse(page, LOOP, storeName)
        await action()
        await button(page, 'Retry save').waitFor()
        await refuse(page, null)
        await button(page, 'Retry save').click()
      }
      await retry('runs', () => button(page, 'Next').click())
      await teach(page, 1)
      // While the mark is refused, no phrase is shown: not by Help, and not by the Phrasebook of a paused lesson.
      await page.locator('#question', { hasText: q0.scene }).waitFor()
      const refusedOpening = async (open) => {
        await refuse(page, LOOP, 'runs')
        await open()
        await page.getByRole('dialog', { name: 'Couldn’t save' }).waitFor()
        assert.equal(await page.locator('dialog.help, input[type=search]').count(), 0, 'nothing opened')
        assert.equal((await latestRun(w, page)).marks, undefined, 'the mark really was refused')
      }
      await refusedOpening(() => button(page, 'Help').click())
      await button(page, 'Retry save').click()
      await page.getByRole('dialog', { name: 'Couldn’t save' }).waitFor()
      assert.equal(await page.locator('dialog.help').count(), 0, 'a retry that fails opens nothing either')
      await button(page, 'Not now').click()
      await page.getByRole('dialog', { name: 'Couldn’t save' }).waitFor({ state: 'detached' })
      await pause(page)
      await refusedOpening(() => openTab(page, 'Phrasebook'))
      // Closed there and then: nothing was seen, so nothing is lost.
      await page.reload()
      await resume(page)
      await page.locator('#question', { hasText: q0.scene }).waitFor()
      assert.equal(await page.getByText(HELPED).count(), 0)
      await refusedOpening(() => button(page, 'Help').click())
      await refuse(page, null)
      await button(page, 'Retry save').click()
      await page.locator('dialog.help').waitFor()
      assert.equal((await latestRun(w, page)).marks[0].assisted, true, 'saved before Help shows')
      await page.keyboard.press('Escape')
      await page.locator('dialog.help').waitFor({ state: 'detached' })
      await page.getByText(HELPED).waitFor()
      await choose(page, q0)
      await settled(page, q0)
      await button(page, 'Next').click()
      await retry('responses', () => respond(page, q1))
      await settled(page, q1)
      await button(page, 'Next').click()

      // The written Korean and the choices of a recall check wait for their marks too.
      const [q2, q3, q4] = plan.challenges.slice(2)
      await page.locator('#question', { hasText: q2.scene }).waitFor()
      await retry('runs', async () => {
        await button(page, 'Can’t listen now · turn on Quiet').click()
        await button(page, 'Retry save').waitFor()
        assert.ok(!(await page.locator('.session').innerText()).includes(hangul(q2.target)), 'not written before it is saved')
      })
      await reads(page, q2.target)
      for (const c of [q2, q3]) {
        await page.locator('#question', { hasText: c.scene }).waitFor()
        await choose(page, c)
        await settled(page, c)
        await button(page, 'Next').click()
      }
      await page.locator('#question', { hasText: q4.scene }).waitFor()
      await retry('runs', async () => {
        await button(page, 'I’ve thought or said it').click()
        await button(page, 'Retry save').waitFor()
        assert.equal(await page.locator('.path-option').count(), 0, 'no choice before it is saved')
      })
      await choose(page, q4)
      await settled(page, q4)
      await button(page, 'Next').click()
      await lesson(page, plan, wrongAt(), 5)
      await retry('finishes', () => seeResults(page))
      await heading(page, 'Lesson passed')
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.deepEqual([loop.stores.responses.length, loop.stores.finishes.length, loop.stores.introductions.length, shared.stores.days.length], [8, 1, 3, 1])
      assert.equal(loop.stores.finishes[0].correct, 7, 'only the question Help was opened on is lost')
      assert.deepEqual(await page.evaluate((held) => Object.keys(localStorage).filter((k) => k.startsWith(held)), HELD), [], 'nothing is left behind')
    } finally { await w.close() }
    return w.problems
  },

  /** M06: content that may no longer be shown is replaced by an approved question, or blocks without counting as done. */
  async blockedContent(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      const plan = await begin(w, page)
      await teach(page)
      for (const c of plan.challenges.slice(0, 2)) {
        await respond(page, c)
        await settled(page, c)
        await button(page, 'Next').click()
      }
      /** Pauses on check `i`, changes its saved content, and resumes. Returns the attempt as it was. */
      const change = async (i, to) => {
        await page.locator('#question').waitFor()
        await pause(page)
        const run = await latestRun(w, page)
        await w.put(page, LOOP, 'runs', [{ ...run, plan: { ...run.plan, challenges: run.plan.challenges.map((c, n) => (n === i ? to(c) : c)) } }])
        await resume(page)
        return run
      }
      const unavailable = () => page.getByRole('heading', { name: 'This question isn’t available', exact: true }).waitFor()

      // One withheld option: the same skill, from another approved form.
      await change(2, (c) => ({ ...c, options: c.options.map((id) => (id === 'sorry' ? 'keep-up-good-work' : id)) }))
      const spare = firstLesson.forms[1].checks.find((c) => c.slot === 'listen-thanks')
      await page.locator('#question', { hasText: spare.scene }).waitFor()
      const swapped = (await latestRun(w, page)).plan.challenges[2]
      assert.deepEqual([swapped.scene, swapped.options, swapped.target], [spare.scene, spare.options, plan.challenges[2].target])
      await respond(page, swapped)
      await settled(page, swapped)
      await button(page, 'Next').click()

      // The answer itself is withheld: nothing can stand in. Pause, and it comes back once the content does.
      await page.locator('#question', { hasText: plan.challenges[3].scene }).waitFor()
      const withheld = (c) => ({ ...c, target: 'help', slot: 'gone', options: c.options.map((id) => (id === c.target ? 'help' : id)) })
      const before = await change(3, withheld)
      await unavailable()
      assert.equal(await page.locator('#question, .path-option').count(), 0, 'nothing of it is shown')
      await button(page, 'Try again').click()
      await unavailable()
      await button(page, 'Pause for now').click()
      await isPaused(page)
      await w.put(page, LOOP, 'runs', [before])
      await resume(page)
      await respond(page, plan.challenges[3])
      await settled(page, plan.challenges[3])
      await button(page, 'Next').click()

      await page.locator('#question', { hasText: plan.challenges[4].scene }).waitFor()
      await change(4, withheld)
      await unavailable()
      await discard(page)
      await button(page, 'Continue').waitFor()
      const { [LOOP]: loop, [SHARED]: shared } = await w.dump()
      assert.deepEqual([loop.stores.responses.length, loop.stores.finishes.length, shared.stores.days.length], [4, 0, 0])
    } finally { await w.close() }
    return w.problems
  },

  /** M05: a lesson in Quiet makes no sound by itself and earns the same. Turning it on or off never brings a written question's sound form back. */
  async quietLesson(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      await quietSwitch(page).click()
      await quietIs(page, true)
      const plan = await begin(w, page)
      const [q0, q1, q2, q3] = plan.challenges
      await teach(page)
      for (const c of [q0, q1]) {
        await respond(page, c)
        await settled(page, c)
        await button(page, 'Next').click()
      }
      await page.getByText('Quiet is on in the whole app').waitFor()
      const session = page.locator('.session')
      await reads(page, q2.target)
      assert.equal(await plays(page), 0, 'nothing played by itself')
      await button(page, 'Play').click()
      await page.waitForFunction(() => window.plays === 1)
      await button(page, 'Turn Quiet off').click()
      await quietIs(page, false)
      assert.ok((await session.innerText()).includes(hangul(q2.target)), 'it stays written')
      await choose(page, q2)
      await settled(page, q2)
      await button(page, 'Next').click()

      // Sound is back for the next one. Quiet turned on halfway writes it out.
      await page.locator('#question', { hasText: q3.scene }).waitFor()
      assert.ok(!(await session.innerText()).includes(hangul(q3.target)))
      await button(page, 'Play').click()
      await page.locator('.path-option').first().waitFor()
      await quietSwitch(page).click()
      await reads(page, q3.target)
      await choose(page, q3)
      await settled(page, q3)
      await quietSwitch(page).click()
      await quietIs(page, false)
      await settled(page, q3)
      await quietSwitch(page).click()
      await button(page, 'Next').click()
      await lesson(page, plan, () => ({}), 4)
      assert.equal(await plays(page), 2, 'only the two pressed recordings played')
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('8 of 8 correct').waitFor()
      const { responses, cards } = (await w.dump())[LOOP].stores
      assert.deepEqual(responses.filter((r) => r.mode === 'silent').map((r) => r.index).sort(), [2, 3])
      assert.ok(cards.every((c) => c.direction === 'speak' || c.reps === 0), 'reading grades no Listen')
      await page.reload()
      await quietIs(page, true)
      await openTab(page, 'Settings')
      assert.equal(await page.locator('#quiet').isChecked(), true, 'Settings shows the same Quiet')
    } finally { await w.close() }
    return w.problems
  },

  /**
   * M05: Learn, Start Here, a Conversation and Watch in Quiet, with Echo turned on. The speech model is held at loading:
   * that already shows the microphone button, and needs no 241 MB file.
   */
  async quietEverywhere(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      await w.put(page, APP, 'settings', [{ id: 'settings', hangulFirst: false, echo: true }])
      await page.reload()
      await page.locator('.home-hero h1').waitFor()
      await page.evaluate((echo) => {
        const open = CacheStorage.prototype.open
        CacheStorage.prototype.open = function (name) { return name === echo ? new Promise(() => {}) : open.call(this, name) }
        window.mics = 0
        new MutationObserver(() => { if (document.querySelector('.echo-bar')) window.mics++ }).observe(document.body, { childList: true, subtree: true })
        window.asked = 0
        if (navigator.mediaDevices) navigator.mediaDevices.getUserMedia = () => { window.asked++; return Promise.reject(new Error('no microphone in this test')) }
      }, named('echo'))
      await quietSwitch(page).click()
      await quietIs(page, true)
      const next = button(page, 'Next')
      const said = button(page, 'I said it, show options')
      const option = page.locator('.options button:not(:disabled)')
      /** Presses on through a session until `done`. */
      const walk = async (done, what) => {
        for (let i = 0; i < 200; i++) {
          if (await done()) return
          for (const control of [next, said, option]) {
            if (!(await control.count())) continue
            await control.first().click()
            break
          }
          await page.waitForTimeout(50)
        }
        assert.fail(`never reached ${what}`)
      }
      const written = async (selector) => /[가-힣]/.test(await page.locator(selector).last().innerText())

      await openTab(page, 'Topics')
      await page.locator('.topic-learn').first().click()
      await page.locator('.session').waitFor()
      await walk(async () => (await page.getByText('What does it mean?').count()) > 0 && (await option.count()) > 0, 'a listening question')
      assert.ok(await written('.session .prompt'), 'the listening question is written')
      await option.first().click()
      await next.waitFor()
      assert.equal(await plays(page), 0, 'Learn made no sound')
      await button(page, 'End session').click()

      await openTab(page, 'Topics')
      await page.getByRole('button', { name: /^1\. Say these first/ }).click()
      await button(page, 'Try both checks').click()
      assert.equal(await plays(page), 0)
      await button(page, 'Listen').click()
      const choice = (id) => page.locator('.options button.option').filter({ hasText: expression(id)[id === 'slowly-please' ? 'english' : 'hangul'] })
      await choice('slowly-please').click()
      await button(page, 'I said it').click()
      await choice('help-me-please').click()
      await page.getByRole('status').filter({ hasText: 'Lesson complete.' }).waitFor()
      assert.equal(await plays(page), 1, 'Start Here played only what was pressed')

      await openTab(page, 'Home')
      await toRoute(page)
      await button(page, 'Conversations').click()
      await page.locator('.conversation-row').first().click()
      await button(page, 'Play with hints').click()
      const lines = page.locator('.bubble.them')
      await walk(async () => (await lines.count()) > 0, 'a line')
      assert.ok(await written('.bubble.them'), 'their line is written')
      const count = await lines.count()
      await page.locator('.repair-chips .chip').first().click()
      await page.waitForFunction((n) => document.querySelectorAll('.bubble.them').length > n, count)
      const finish = button(page, 'Finish')
      await walk(async () => (await finish.count()) > 0, 'the end')
      await finish.click()
      await button(page, 'Done').click()
      await button(page, 'Watch').waitFor()
      assert.equal(await plays(page), 1, 'the Conversation made no sound')
      const { conversationRuns, conversationCards } = (await w.dump())[APP].stores
      assert.deepEqual([conversationRuns.length, conversationCards.length], [1, 0], 'the run is kept and schedules nothing')

      await button(page, 'Watch').click()
      await button(page, 'Play all').waitFor()
      assert.equal(await plays(page), 1)
      await button(page, 'Play all').click()
      await page.waitForFunction(() => window.plays > 1)
      // Turning Quiet on stops it: off first, because pressing Play all is allowed in Quiet.
      await quietSwitch(page).click()
      await quietIs(page, false)
      await quietSwitch(page).click()
      await button(page, 'Play all').waitFor()
      const stopped = await plays(page)
      await page.waitForTimeout(1000)
      assert.equal(await plays(page), stopped)
      assert.deepEqual(await page.evaluate(() => [window.mics, window.asked]), [0, 0], 'no session offered the microphone')

      await quietSwitch(page).click()
      await quietIs(page, false)
      await button(page, 'Back').click()
      await button(page, 'Back to Conversations').click()
      await button(page, 'Back to Home').click()
      await openTab(page, 'Topics')
      await page.locator('.topic-learn').first().click()
      await page.waitForFunction((n) => window.plays > n, stopped)
      // With Quiet off the same screen does offer it, so the check above could have failed.
      await page.locator('.echo-bar').waitFor()
      assert.ok(await page.evaluate(() => window.mics > 0))
      await quietSwitch(page).click()
      await page.locator('.echo-bar').waitFor({ state: 'detached' })
    } finally { await w.close() }
    return w.problems
  },

  /** M05: Quiet follows the learner to another language and back. The paused Korean lesson is exactly as it was. */
  async quietTwoPacks(engine) {
    const w = await browser(engine, packs)
    try {
      const page = await w.enter()
      await begin(w, page)
      await button(page, 'Next').click()
      await page.getByRole('heading', { name: 'Could you help me, please?', exact: true }).waitFor()
      await quietSwitch(page).click()
      await pause(page)
      const korean = (await w.dump(page))[LOOP]
      await getPack(page, LAB)
      await switchTo(page, LAB)
      await quietIs(page, true)

      const run = await beginPack(w, page, 'lab')
      await walk(page, run.plan)
      await seeResults(page)
      await heading(page, 'Lesson passed')
      assert.equal(await plays(page), 0, 'the Lab lesson made no sound')
      const { responses, cards } = (await w.dump(page))[loopOf('lab')].stores
      assert.deepEqual([...new Set(responses.filter((r) => run.plan.challenges[r.index].kind === 'listening').map((r) => r.mode))], ['silent'])
      assert.ok(cards.every((c) => c.direction !== 'listen' || c.reps === 0), 'reading leaves every Listen as it was')
      await leave(page)

      await switchTo(page, 'Korean')
      await isPaused(page)
      await quietIs(page, true)
      assert.deepEqual((await w.dump(page))[LOOP], korean, 'the paused lesson is untouched')
      await resume(page)
      await page.getByRole('heading', { name: 'Could you help me, please?', exact: true }).waitFor()
    } finally { await w.close() }
    return w.problems
  },

  /**
   * R06 (M08, M10): three languages with clashing phrase ids, switched from inside a lesson. Each keeps its own attempt,
   * path and schedule, and they share the date: two lessons finished at once in two languages are one day.
   */
  async threeLanguages(engine) {
    const w = await browser(engine, packs)
    try {
      const page = await w.enter()
      const korean = await beginPack(w, page, 'ko')
      await button(page, 'Next').click()
      await page.getByRole('heading', { name: 'Could you help me, please?', exact: true }).waitFor()
      const paused = (await w.dump(page))[LOOP]
      await getPack(page, LAB)
      await getPack(page, MOCK)
      assert.equal(await page.locator('.session').count(), 1, 'a download changes nothing on screen')

      await switchTo(page, LAB)
      await page.getByRole('heading', { level: 1, name: 'Lab courtesy lesson', exact: true }).waitFor()
      assert.deepEqual((await w.dump(page))[LOOP], paused, 'the Korean place is exactly as it was left')
      const lab = await beginPack(w, page, 'lab')
      assert.deepEqual([lab.plan.lessonId, lab.plan.teach], ['lab-courtesy', ['hello', 'thank-you', 'where-to-heard']])
      await page.locator('.session').getByText('LAB·HELLO').first().waitFor()
      await button(page, 'Next').click()
      await page.locator('.session').getByText('LAB·THANKS').first().waitFor()

      await switchTo(page, MOCK)
      await page.getByRole('heading', { level: 1, name: 'Mock paying lesson', exact: true }).waitFor()
      const mock = await beginPack(w, page, 'mock')
      assert.deepEqual(mock.plan.teach, ['how-much', 'card-ok'])
      // This language has no recordings: nothing offers to play one, or to turn Quiet off.
      assert.equal(await button(page, 'Play').count(), 0)
      await walk(page, mock.plan)
      await refuse(page, SHARED, 'counted')
      await seeResults(page)
      await button(page, 'Retry save').waitFor()

      // The Korean lesson goes on in a second tab, and both wait for the same date.
      await page.evaluate((key) => localStorage.removeItem(key), named('lingo-lite.pack'))
      const other = await w.enter()
      await languageIs(other, 'Korean')
      await resume(other)
      await other.getByRole('heading', { name: 'Could you help me, please?', exact: true }).waitFor()
      await teach(other, 1)
      await walk(other, korean.plan, () => ({}), { taught: true })
      await refuse(page, null)
      await Promise.all([seeResults(other), button(page, 'Retry save').or(button(page, 'See results')).click()])
      for (const p of [page, other]) await heading(p, 'Lesson passed')
      const celebrations = (await Promise.all([page, other].map((p) => p.locator('.path-credit.celebrate').count()))).sort()
      assert.deepEqual(celebrations, [0, 1], 'one celebration for the date')
      const after = await w.dump(page)
      assert.deepEqual([after[SHARED].stores.days.length, after[SHARED].stores.counted.length], [1, 2])
      assert.equal(after[SHARED].stores.journal.filter((e) => e.type === 'practised').length, 1)

      // Passing opens the next lesson of this language only.
      await button(page, 'Next lesson').click()
      assert.equal((await latestRun(w, page, loopOf('mock'))).plan.lessonId, 'mock-greeting')
      await leave(other)
      await switchTo(other, LAB)
      await isPaused(other)
      await resume(other)
      await other.locator('.session').getByText('LAB·THANKS').first().waitFor()
      for (const [pack, ids] of [['ko', ['hello', 'help-me-please', 'thank-you']], ['lab', ['hello']], ['mock', ['card-ok', 'how-much']]]) {
        assert.deepEqual(after[loopOf(pack)].stores.introductions.map((i) => i.expressionId).sort(), ids, `${pack} has only its own phrases`)
      }
    } finally { await w.close() }
    return w.problems
  },

  /** R06 (M08): a download that is left, or cut off, never changes the language. Nothing switches while a place can't be saved. */
  async languageDownloads(engine) {
    let held = []
    let hold = true
    const site = await serve(TARGET.packs, [{
      name: 'slow-packs',
      configurePreviewServer(s) {
        s.middlewares.use((req, res, next) => {
          if (hold && /\/packs\/.*\/audio\/|mock\/.*content/.test(req.url)) held.push(next)
          else next()
        })
      },
    }])
    const release = () => {
      hold = false
      held.forEach((go) => go())
      held = []
    }
    const w = await browser(engine, site)
    try {
      const page = await w.enter()
      let picker = await openPicker(page)
      await button(picker, `Download ${LAB}`).click()
      await picker.locator('li[data-pack="lab"]').getByText(/^Downloading · \d+ of \d+ files$/).waitFor()
      assert.equal(await button(picker, `Switch to ${LAB}`).count(), 0)
      await button(picker, 'Stay in Korean').click()
      await picker.waitFor({ state: 'detached' })
      release()
      await page.waitForFunction((key) => JSON.parse(localStorage.getItem(key)).lab.state === 'ready', named('lingo-lite.packs'), { timeout: 90_000 })
      await languageIs(page, 'Korean')
      assert.equal(await chosenPack(page), null, 'a finished download is only ready')

      hold = true
      picker = await openPicker(page)
      await button(picker, `Download ${MOCK}`).click()
      await picker.locator('li[data-pack="mock"]').getByText(/^Downloading/).waitFor()
      await page.reload()
      await languageIs(page, 'Korean')
      picker = await openPicker(page)
      await picker.locator('li[data-pack="mock"]').getByText(/^Unavailable · The download (was interrupted|stopped)/).waitFor()
      release()
      await button(picker, `Retry ${MOCK}`).click()
      await button(picker, `Switch to ${MOCK}`).waitFor({ timeout: 90_000 })
      await page.keyboard.press('Escape')

      await begin(w, page)
      await refuse(page, LOOP, 'runs')
      picker = await openPicker(page)
      await button(picker, `Switch to ${LAB}`).click()
      await picker.getByRole('alert').filter({ hasText: 'Couldn’t save your place, so nothing changed.' }).waitFor()
      assert.equal(await chosenPack(page), null)
      await button(picker, 'Stay in Korean').click()
      await page.getByRole('heading', { name: 'Hello', exact: true }).waitFor()
      await refuse(page, null)
      await switchTo(page, LAB)
      assert.equal(await chosenPack(page), 'lab')
    } finally {
      release()
      await w.close()
      await site.close()
    }
    return w.problems
  },

  /** R06 (M08): offline, a language whose files are gone says so under its own name. It never turns into Korean by itself. */
  async missingFiles(engine) {
    const site = await serve(TARGET.packs)
    const w = await browser(engine, site)
    try {
      const page = await w.enter()
      await getPack(page, LAB)
      await switchTo(page, LAB)
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await page.reload()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60_000 })
      // Leaving while it still loads would break off its own imports, which WebKit reports as an error.
      await languageIs(page, LAB)
      await button(page, 'Continue').waitFor()
      await site.close()
      await assert.rejects(fetch(site.base), 'the server is really gone')
      // Whole, it opens offline.
      await page.reload()
      await languageIs(page, LAB)
      await button(page, 'Continue').waitFor()
      const before = await w.dump(page)
      await page.evaluate(async (prefix) => {
        const name = (await caches.keys()).find((k) => k.startsWith(prefix))
        const cache = await caches.open(name)
        await cache.delete((await cache.keys()).find((r) => r.url.endsWith('.wav')))
      }, packCache('lab'))
      await page.reload()
      await heading(page, `${LAB} can’t open`)
      await focusOn(page, `${LAB} can’t open`, 'the problem is read out')
      assert.equal(await chosenPack(page), 'lab', 'it is still the chosen language')
      await button(page, `Retry ${LAB}`).click()
      await page.getByRole('alert').filter({ hasText: `${LAB} still can’t open.` }).waitFor()
      assert.equal(await chosenPack(page), 'lab')
      assert.deepEqual(await w.dump(page), before, 'nothing saved has changed')
      await button(page, 'Switch to Korean').click()
      await languageIs(page, 'Korean')
      await button(page, 'Continue').waitFor()
    } finally { await w.close() }
    return w.problems
  },

  /** R07 (M04): 34 due. One set of ten, oldest first, killed halfway, some self-rated. Counts are the saved queue's. */
  async recallFull(engine) {
    const now = Date.now()
    const ids = APART.slice(0, 32)
    // The oldest is remembered for weeks, so it is self-rated. The next two are a Listen and a See.
    const cards = [
      ...known(ids[0], now - 90 * DAY, { stability: 30 }),
      learned(ids[1], 'speak', now + 90 * DAY), learned(ids[1], 'listen', now - 80 * DAY),
      learned(ids[2], 'speak', now + 90 * DAY), learned(ids[2], 'see', now - 70 * DAY),
      ...ids.slice(3).flatMap((id, i) => known(id, now - (60 - i) * HOUR)),
    ]
    const started = await reviewing(engine, cards)
    const { w } = started
    let { page } = started
    try {
      await toRoute(page)
      await page.getByText('32 reviews are due.').waitFor()
      await page.getByText('A full lesson: 10 phrases.').waitFor()
      await languageIs(page, 'Korean')
      await w.shot(page, 'home-reviews')
      const run = await beginPack(w, page, 'ko', 'Review due phrases')
      const { challenges } = run.plan
      assert.deepEqual([run.plan.kind, challenges.length, challenges.some((c) => c.extra)], ['recall', 10, false])
      assert.deepEqual(challenges.map((c) => c.target), ids.slice(0, 10), 'oldest first')
      assert.deepEqual(challenges.slice(0, 4).map((c) => [c.direction, !!c.selfRated]), [['speak', true], ['listen', false], ['see', false], ['speak', false]])
      const how = (_, i) => ({ wrong: i === 4 || i === 5 })
      // The app closes between the answer being shown and the rating: the answer stays shown, and nothing is graded yet.
      await button(page, 'I’ve thought or said it').click()
      await button(page, 'I recalled it').waitFor()
      await w.shot(page, 'self-rating')
      await page.reload()
      await resume(page)
      await button(page, 'I needed help').waitFor()
      assert.equal((await w.dump(page))[LOOP].stores.responses.length, 0)
      await button(page, 'I recalled it').click()
      await feedback(page).waitFor()
      await button(page, 'Next').click()
      await walk(page, run.plan, how, { from: 1, to: 5 })
      await w.kill()
      page = await w.enter()
      await page.getByText('Paused: 5 of 10 answered.').waitFor()
      await resume(page)
      await button(page, 'Next').click()
      await walk(page, run.plan, how, { from: 5 })
      await seeResults(page)
      await heading(page, 'Review complete')
      await w.shot(page, 'review-result')
      const text = flat(await page.locator('.session').innerText())
      // The two missed ones are due again in ten minutes, so nothing of this set is due now.
      for (const part of ['7 of 9 correct', 'You rated 1 yourself: 1 recalled.', 'Due reviews done: 10 of 10.', '22 reviews still due.', 'Daily goal complete']) assert.ok(text.includes(part), `${part} in ${text}`)
      const saved = await w.dump()
      const { finishes, responses } = saved[LOOP].stores
      const finish = finishes.find((f) => f.runId === run.id)
      assert.deepEqual([finish.kind, finish.passed, finish.correct, finish.total], ['recall', false, 7, 10], 'a rating is never a score, and nothing is passed')
      assert.equal(responses.length, 10)
      const reps = Object.fromEntries(saved[LOOP].stores.cards.map((c) => [c.key, c.reps]))
      assert.deepEqual([reps[`${ids[0]}:speak`], reps[`${ids[1]}:listen`], reps[`${ids[2]}:see`], reps[`${ids[1]}:speak`]], [4, 4, 4, 3], 'each grades its own Direction only')
      assert.equal(saved[LOOP].stores.cards.filter((c) => c.due <= Date.now()).length, 22, 'the count shown is the saved queue')
      await leave(page)
      await onRoute(page, '22 reviews are due.')
      assert.equal(datesOf(saved)[finish.date], 'practised')
    } finally { await w.close() }
    return w.problems
  },

  /** R07 (M04): three due are topped up to six with extra practice, labelled as such and never counted as due work. */
  async recallToppedUp(engine) {
    const now = Date.now()
    const { w, page } = await reviewing(engine, [
      ...APART.slice(0, 3).flatMap((id, i) => known(id, now - (9 - i) * HOUR)),
      ...APART.slice(3, 12).flatMap((id) => known(id, now + 20 * DAY)),
    ])
    try {
      await toRoute(page)
      await page.getByText('A full lesson: 3 due and 3 for extra practice.').waitFor()
      const { plan } = await beginPack(w, page, 'ko', 'Review due phrases')
      assert.deepEqual(plan.challenges.map((c) => !!c.extra), [false, false, false, true, true, true])
      await page.getByText('Due review', { exact: true }).waitFor()
      await walk(page, plan)
      await page.getByText('Extra practice', { exact: true }).waitFor()
      await seeResults(page)
      await page.getByText('Due reviews done: 3 of 3.').waitFor()
      await page.getByText('Extra practice: 3. It doesn’t count as due work.').waitFor()
      await page.getByText('Caught up.').waitFor()
      await page.getByText('Daily goal complete').waitFor()
    } finally { await w.close() }
    return w.problems
  },

  /** R07 (M04, M11): too few phrases for a full set. The reviews count, the date doesn't, and nothing is padded. */
  async recallShort(engine) {
    const { w, page } = await reviewing(engine, APART.slice(0, 2).flatMap((id, i) => known(id, Date.now() - (9 - i) * HOUR)))
    try {
      await toRoute(page)
      await page.getByText('A short review: 2 phrases. Too short for the daily goal.').waitFor()
      const { id, plan } = await beginPack(w, page, 'ko', 'Review due phrases')
      assert.deepEqual([plan.kind, plan.challenges.length], ['short', 2])
      await walk(page, plan)
      await seeResults(page)
      await page.getByText('A short review doesn’t complete the daily goal.').waitFor()
      assert.equal(await page.locator('.path-credit').count(), 0)
      await leave(page)
      await page.getByText('Today’s goal: one full lesson').waitFor()
      const dump = await w.dump(page)
      const finish = dump[LOOP].stores.finishes.find((f) => f.runId === id)
      assert.equal(finish.kind, 'short')
      assert.equal(datesOf(dump)[finish.date], undefined)
    } finally { await w.close() }
    return w.problems
  },

  /** R07 (M11): caught up, a full set by choice earns the date even with every answer wrong. */
  async recallCaughtUp(engine) {
    const { w, page } = await reviewing(engine, APART.slice(0, 9).flatMap((id) => known(id, Date.now() + 20 * DAY)))
    try {
      await toRoute(page)
      await page.getByText('Caught up. No reviews are due.').waitFor()
      assert.equal(await button(page, 'Review due phrases').count(), 0)
      // Focus phrases have a set of their own, for seven of the nine.
      const focus = APART.slice(2, 9)
      await w.put(page, APP, 'focus', focus.map((expressionId, at) => ({ expressionId, at })))
      await page.reload()
      const chosen = await beginPack(w, page, 'ko', 'Practise Focus phrases')
      assert.ok(chosen.plan.challenges.length === 6 && chosen.plan.challenges.every((c) => focus.includes(c.target)))
      await button(page, 'Pause review').click()
      await isPaused(page)
      await discard(page)
      const { id, plan } = await beginPack(w, page, 'ko', 'Practise learned phrases')
      assert.deepEqual([plan.kind, plan.challenges.length, plan.challenges.every((c) => c.extra)], ['recall', 6, true])
      await walk(page, plan, () => ({ wrong: true }))
      await seeResults(page)
      await page.getByText('0 of 6 correct').waitFor()
      await page.getByText('Daily goal complete').waitFor()
      const dump = await w.dump(page)
      assert.equal(datesOf(dump)[dump[LOOP].stores.finishes.find((f) => f.runId === id).date], 'practised')
    } finally { await w.close() }
    return w.problems
  },

  /** R07A: a stale Home rechecks the queue. Two tabs share the same full review, including after offline reload. */
  async adaptiveContinue(engine) {
    const site = await serve(TARGET.app)
    const w = await browser(engine, site, { timezoneId: 'UTC' })
    try {
      const now = Date.parse('2027-04-04T12:00:00Z')
      let page = await w.enter(now)
      const card = (id, direction, due = now - DAY) => newDirectionCard(id, direction, due)
      const pathNext = `Learn ${firstLesson.teach.length} new phrases and use them.`
      const recallNext = 'Review 6 due phrases before the next lesson.'
      await button(page, 'Continue').waitFor()
      await w.put(page, LOOP, 'cards', [
        ...APART.slice(0, 5).map((id) => card(id, 'speak')),
        card(APART[0], 'see'), // duplicate phrase
        card(APART[5], 'listen', now + HOUR),
        ...APART.slice(6, 8).map((id) => learned(id, 'speak', now + DAY, { now })),
        card(APART[6], 'listen', now + DAY), // makes the learned phrase available as extra
      ])
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await page.reload()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller)
      await onRoute(page, 'A full lesson: 5 due and 1 for extra practice.')
      await page.getByText(pathNext, { exact: true }).waitFor()
      await w.put(page, LOOP, 'cards', [card(APART[5], 'listen', now)])
      const other = await w.enter(now)
      await other.getByText(recallNext, { exact: true }).waitFor()
      await quietSwitch(other).click()
      await other.getByText(pathNext, { exact: true }).waitFor()
      await onRoute(other, '1 listening review waits until you turn Quiet off.')
      await quietIs(page, true)
      await quietSwitch(other).click()
      await other.getByText(recallNext, { exact: true }).waitFor()
      await quietIs(page, false)

      const holder = await w.context.newPage()
      await holder.goto(site.base + 'apple-touch-icon.png')
      // Give one tab a stale view without advancing a browser clock or changing the other tab's view.
      await w.put(page, LOOP, 'cards', [card(APART[5], 'listen', now + HOUR)])
      await page.reload()
      await page.getByText(pathNext, { exact: true }).waitFor()
      await w.put(page, LOOP, 'cards', [card(APART[5], 'listen', now)])
      assert.equal(await page.getByText(pathNext, { exact: true }).count(), 1)
      const seen = await Promise.all([page, other].map(watchClicks))
      const actions = await Promise.all([page, other].map((p) => button(p, 'Continue').elementHandle()))
      // Two clicks sent together can still land one after the other. Then the first tab's run reaches the second, whose
      // Continue resumes it. So neither start can save until both are under way.
      await holdStore(holder, LOOP, 'runs')
      try {
        await Promise.all(actions.map((action) => action.dispatchEvent('click')))
        for (const [i, p] of [page, other].entries()) await p.waitForFunction((e) => e.getAttribute('aria-disabled') === 'true', actions[i])
        for (const action of actions) assert.deepEqual(await action.evaluate((e) => [e.isConnected, e.getAttribute('aria-disabled')]), [true, 'true'], 'both starts are under way at once')
        await holder.close()
        for (const p of [page, other]) await button(p, 'Pause review').waitFor()
      } catch (err) {
        await holder.close()
        const [stale, fresh] = await Promise.all([page, other].map((p, i) => tabState(p, actions[i], seen[i])))
        const saved = (await w.dump())[LOOP].stores.runs.map((r) => ({ id: r.id, kind: r.plan.kind }))
        err.stack += `\nafter Continue in two tabs: ${JSON.stringify({ stale, fresh, saved }, null, 1)}`
        throw err
      }
      const { runs } = (await w.dump(page))[LOOP].stores
      assert.equal(runs.length, 1)
      const [run] = runs
      const { plan } = run
      assert.equal(run.recallBefore, firstLesson.id)
      assert.deepEqual([plan.kind, plan.teach, plan.challenges.length], ['recall', [], 6])
      assert.deepEqual(new Set(plan.challenges.map((c) => c.target)), new Set(APART.slice(0, 6)))
      assert.ok(plan.challenges.every((c) => !c.extra))
      assert.ok(plan.challenges.some((c) => c.direction === 'listen'))
      await other.close()
      await walk(page, plan, () => ({ wrong: true }), { to: 1 })
      await button(page, 'Next').click()
      await page.locator('.session-title', { hasText: '2 of 6' }).waitFor()
      await page.reload()
      await page.getByText('Paused: 1 of 6 answered.').waitFor()
      await site.close()
      await assert.rejects(fetch(site.base))
      await page.reload()
      await resume(page)
      await page.locator('.session-title', { hasText: '2 of 6' }).waitFor()
      assert.equal((await latestRun(w, page)).id, run.id)
      await walk(page, plan, () => ({ wrong: true }), { from: 1 })
      assert.ok(await plays(page) > 0, 'the due Listen recording played')
      // More work has fallen due during the saved review. It cannot change the saved questions.
      await w.put(page, LOOP, 'cards', APART.slice(8, 20).map((id) => card(id, 'speak')))
      await seeResults(page)
      await page.getByText('0 of 6 correct').waitFor()
      await page.getByText('First practice day.').waitFor()
      await page.getByText(`Next up: ${firstLesson.title}.`, { exact: true }).waitFor()
      assert.ok(await page.getByText(/reviews still due/).count())
      const dump = await w.dump(page)
      assert.deepEqual(dump[LOOP].stores.finishes.map((f) => [f.kind, f.passed, f.recallBefore]), [['recall', false, firstLesson.id]])
      assert.equal(datesOf(dump)['2027-04-04'], 'practised')
      await leave(page)
      await page.getByText(pathNext, { exact: true }).waitFor()
      await quietSwitch(page).click()
      const primary = await beginPack(w, page, 'ko')
      assert.equal(primary.plan.formId, 'primary')
      let missed = 0
      await walk(page, primary.plan, (c) => ({ wrong: c.kind !== 'review' && ++missed <= 2 }))
      await seeResults(page)
      await page.getByText('6 of 8 correct', { exact: true }).waitFor()
      await button(page, 'Review and retry').click()
      await heading(page, 'Review before you retry')
      const retest = await beginPack(w, page, 'ko', 'Start new questions')
      assert.notEqual(retest.plan.formId, 'primary')
      missed = 0
      await walk(page, retest.plan, (c) => ({ wrong: c.kind !== 'review' && ++missed === 1 }))
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('7 of 8 correct', { exact: true }).waitFor()
    } finally { await w.close(); await site.close().catch(() => {}) }
    return w.problems
  },

  /** R07A: result and Home pick the same detour for lesson two. A shortened finish uses its turn without credit. */
  async adaptiveNextLesson(engine) {
    const w = await browser(engine, packs, { timezoneId: 'UTC' })
    try {
      const now = Date.parse('2027-04-04T12:00:00Z')
      const page = await w.enter(now)
      await getPack(page, LAB)
      await switchTo(page, LAB)
      await page.clock.setFixedTime(new Date(now))
      await quietSwitch(page).click()
      const first = await beginPack(w, page, 'lab')
      await walk(page, first.plan)
      const db = loopOf('lab')
      const [firstMap, nextMap] = labContent.path
      const eligible = labContent.expressions.filter((e) => !e.heard)
      const cards = eligible.map(({ id }, i) => newDirectionCard(id, 'speak', now - DAY + i))
      await w.put(page, db, 'cards', cards.map((c, i) => i < 6 ? c : { ...c, due: now + DAY }))
      await seeResults(page)
      await heading(page, 'Lesson passed')
      const reviewNext = 'Review 6 due phrases before the next lesson.'
      await page.getByText(reviewNext, { exact: true }).waitFor()
      const home = await w.enter(now)
      await home.getByText(reviewNext, { exact: true }).waitFor()
      await home.close()

      // Start on a new date, with just the six planned. Then more cards fall due and one question is withdrawn.
      await page.clock.setFixedTime(new Date(now + DAY / 2))
      const recall = await beginPack(w, page, 'lab')
      assert.deepEqual([recall.recallBefore, recall.plan.challenges.length], [nextMap.id, 6])
      const labLabel = (id, as) => {
        const phrase = labContent.expressions.find((e) => e.id === id)
        return as === 'korean' ? phrase.text : phrase.english
      }
      await walk(page, recall.plan, () => ({}), { to: 5, reviewLabel: labLabel })
      await button(page, 'Pause review').click()
      await isPaused(page)
      const saved = await latestRun(w, page, db)
      saved.plan.challenges[5].target = 'withdrawn-fixture-phrase'
      await w.put(page, db, 'runs', [saved])
      await page.clock.setFixedTime(new Date(now + DAY))
      await resume(page)
      await button(page, 'Next').click()
      await page.getByRole('heading', { name: 'This question is no longer available', exact: true }).waitFor()
      await seeResults(page)
      await page.getByText('A short review doesn’t complete the daily goal.').waitFor()
      await page.getByText(`Next up: ${nextMap.title}.`, { exact: true }).waitFor()
      await page.getByText(/reviews still due/).waitFor()
      const dump = await w.dump(page)
      assert.equal(datesOf(dump)['2027-04-05'], undefined)
      assert.deepEqual(dump[db].stores.finishes.sort((a, b) => a.at - b.at).map((f) => [f.lessonId, f.kind, f.recallBefore, f.total]), [
        [firstMap.id, undefined, undefined, 8], [recall.plan.lessonId, 'short', nextMap.id, 5],
      ])

      // The recall marker is pack-local. Korean still gets its own choice, and Lab still offers lesson two.
      await leave(page)
      await switchTo(page, 'Korean')
      await w.put(page, LOOP, 'cards', APART.slice(0, 6).map((id) => newDirectionCard(id, 'speak', now - DAY)))
      await page.reload()
      await page.getByText(reviewNext, { exact: true }).waitFor()
      await switchTo(page, LAB)
      await offers(page, nextMap.title)
      const second = await beginPack(w, page, 'lab')
      assert.deepEqual([second.plan.lessonId, second.plan.formId], [nextMap.id, 'primary'])
    } finally { await w.close() }
    return w.problems
  },

  /** R07 (M04, M05): Listen and See open to the minute, and a Listen review waits out Quiet without being lost. */
  async listenAndSee(engine) {
    const w = await browser(engine, app, { timezoneId: 'UTC' })
    try {
      const said = Date.parse('2027-02-01T10:00:00Z')
      const [a, b] = APART
      const card = (id, direction, due) => ({ ...newDirectionCard(id, direction, said), due })
      let page = await w.enter(said)
      await w.put(page, LOOP, 'finishes', passed('2027-01-31'))
      await w.put(page, LOOP, 'cards', [
        learned(a, 'speak', said + 90 * DAY, { now: said }), card(a, 'listen', said + 24 * HOUR),
        learned(b, 'speak', said + 90 * DAY, { now: said }), card(b, 'see', said + 72 * HOUR),
      ])
      const at = async (time) => {
        await page.close()
        page = await w.enter(time)
        await toRoute(page)
        await page.locator('.path-reviews').waitFor()
      }
      await at(said + 24 * HOUR - 60_000)
      await page.getByText('Caught up.').waitFor()
      await at(said + 24 * HOUR)
      await page.getByText('1 review is due.').waitFor()
      await quietSwitch(page).click()
      await page.getByText('1 listening review waits until you turn Quiet off.').waitFor()
      await page.getByText('Caught up.').waitFor()
      await quietSwitch(page).click()
      await page.getByText('1 review is due.').waitFor()
      // Started with sound, then Quiet: it is read instead, and stays due.
      const read = await beginPack(w, page, 'ko', 'Review due phrases')
      await quietSwitch(page).click()
      await page.getByText('This listening review stays due.').waitFor()
      await walk(page, read.plan)
      await seeResults(page)
      await page.getByText('Due reviews done: 0 of 1.').waitFor()
      await leave(page)
      await quietSwitch(page).click()
      // The clock still stands: this attempt starts in the same millisecond as the one just finished.
      const heard = await beginPack(w, page, 'ko', 'Review due phrases')
      assert.deepEqual([heard.id === read.id, heard.startedAt === read.startedAt], [false, true])
      assert.deepEqual(heard.plan.challenges.map((c) => [c.target, c.direction]), [[a, 'listen']])
      await walk(page, heard.plan)
      await seeResults(page)
      await page.getByText('Due reviews done: 1 of 1.').waitFor()
      const listen = (await w.dump(page))[LOOP].stores.cards.find((c) => c.key === `${a}:listen`)
      assert.equal(listen.reps, 1, 'only the heard one graded')
      await w.put(page, LOOP, 'cards', [{ ...listen, due: said + 90 * DAY }])
      await at(said + 72 * HOUR - 60_000)
      await page.getByText('Caught up.').waitFor()
      await at(said + 72 * HOUR)
      const see = await beginPack(w, page, 'ko', 'Review due phrases')
      assert.deepEqual(see.plan.challenges.map((c) => [c.target, c.direction]), [[b, 'see']])
      await walk(page, see.plan)
    } finally { await w.close() }
    return w.problems
  },

  /** R08 (M09): seven days earn a freeze, a missed one spends it by itself, and late practice gives it back. Once each. */
  async freezes(engine) {
    const w = await browser(engine, app, { timezoneId: 'UTC' })
    try {
      const noon = (date) => `${date}T12:00:00Z`
      let page = await w.enter(noon('2027-02-28'))
      const dates = Array.from({ length: 7 }, (_, i) => dateOf(Date.parse(noon('2027-02-28')) + i * DAY))
      await w.put(page, LOOP, 'finishes', dates.map((d) => finishOn(d)))
      const on = async (date, says) => {
        await page.close()
        page = await w.enter(noon(date))
        await page.getByText(says).waitFor()
      }
      await on('2027-03-06', 'Streak: 7 days · Freezes: 1 of 5')
      await on('2027-03-08', 'Streak: 7 days · Freezes: 0 of 5')
      const days = (name) => page.locator(`td.is-${name}:not(.is-outside)`)
      await openTab(page, 'Stats')
      await page.getByText('Streak frozen: 7 March').waitFor()
      assert.deepEqual([await days('frozen').count(), await days('practised').count()], [1, 6])
      assert.ok(await page.locator('td.is-frozen.joins-before').count(), 'the streak runs through it')
      await button(page, 'Previous month').click()
      await page.getByRole('heading', { name: 'February 2027' }).waitFor()
      assert.equal(await days('practised').count(), 1)

      // A finish of that date turns up late: saved on a flight, or in a language that was closed.
      await w.put(page, LOOP, 'finishes', [finishOn('2027-03-07', { at: Date.parse('2027-03-07T20:00:00Z') })])
      const [one, two] = await Promise.all([w.enter(noon('2027-03-08')), w.enter(noon('2027-03-08'))])
      for (const p of [one, two]) await p.getByText('Streak: 8 days · Freezes: 1 of 5').waitFor()
      const journal = (await w.dump())[SHARED].stores.journal.map((e) => e.type)
      assert.deepEqual(['practised', 'grant', 'spend', 'return'].map((t) => journal.filter((x) => x === t).length), [8, 1, 1, 1])
      await two.reload()
      await two.getByText('Streak: 8 days · Freezes: 1 of 5').waitFor()
      assert.equal((await w.dump())[SHARED].stores.journal.length, journal.length, 'opening again applies nothing twice')
      // Two dates missed with one freeze: the streak ends, the longest one stays.
      await Promise.all([one.close(), two.close()])
      await on('2027-03-10', 'Streak: 0 days · Freezes: 0 of 5')
      await openTab(page, 'Stats')
      assert.match(flat(await page.locator('.calendar-facts').innerText()), /Longest streak 8 days/)
      assert.equal(await days('missed').count(), 1)
    } finally { await w.close() }
    return w.problems
  },

  /** R08 (M10): flying from New York to Seoul skips a date. It costs no freeze and no streak. */
  async travel(engine) {
    const options = { timezoneId: 'America/New_York' }
    const w = await browser(engine, app, options)
    try {
      let page = await w.enter('2027-01-04T20:00:00-05:00')
      await w.put(page, LOOP, 'finishes', [finishOn('2027-01-04', { at: Date.parse('2027-01-04T19:00:00-05:00'), offset: -300 })])
      await page.reload()
      await page.getByText('Streak: 1 day · Freezes: 0 of 5').waitFor()
      options.timezoneId = 'Asia/Seoul'
      await w.restart()
      page = await w.enter('2027-01-06T02:00:00+09:00')
      await page.getByText('Streak: 1 day · Freezes: 0 of 5').waitFor()
      await page.getByText('Today’s goal: one full lesson').waitFor()
      assert.deepEqual(datesOf(await w.dump(page)), { '2027-01-04': 'practised', '2027-01-05': 'travel' })
      await openTab(page, 'Stats')
      await page.locator('.calendar-table').waitFor()
      assert.equal(await page.locator('td.is-travel').count(), 1)
    } finally { await w.close() }
    return w.problems
  },

  /** R08 (M10): the clock is moved back. The lesson and its pass stay, the date waits, and it counts once the clock is right. */
  async clockBack(engine) {
    const w = await browser(engine, app, { timezoneId: 'UTC' })
    try {
      let page = await w.enter('2027-03-10T12:00:00Z')
      await w.put(page, loopOf('ko'), 'finishes', [finishOn('2027-03-10', { lessonId: 'an-older-lesson', at: Date.parse('2027-03-10T11:00:00Z') })])
      await page.reload()
      await page.getByText('Streak: 1 day · Freezes: 0 of 5').waitFor()
      await page.close()
      page = await w.enter('2027-03-07T12:00:00Z')
      await page.getByText('Check your device date.').waitFor()
      await page.getByText('Streak: 1 day · Freezes: 0 of 5').waitFor()
      const run = await beginPack(w, page, 'ko')
      await walk(page, run.plan)
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('Check your device date.').waitFor()
      assert.equal(await page.locator('.path-credit').count(), 0)
      await page.getByText('8 of 8 correct', { exact: true }).waitFor()
      await leave(page)
      await movedOn(page)
      assert.deepEqual(datesOf(await w.dump(page)), { '2027-03-10': 'practised' })
      await openTab(page, 'Stats')
      await page.getByText('Your lessons and passes are safe.').waitFor()
      await page.close()
      page = await w.enter('2027-03-10T13:00:00Z')
      await page.getByText('Streak: 1 day · Freezes: 0 of 5').waitFor()
      assert.equal(await page.getByText('Check your device date.').count(), 0)
      const after = await w.dump(page)
      assert.deepEqual(datesOf(after), { '2027-03-07': 'practised', '2027-03-10': 'practised' })
      assert.equal(after[SHARED].stores.counted.length, 2)
    } finally { await w.close() }
    return w.problems
  },

  /** R08 (M09, M13): the calendar on the smallest phone, at 200% text and in forced colours, by keyboard and in words. */
  async calendarLayouts(engine) {
    const options = { timezoneId: 'UTC' }
    const w = await browser(engine, app, options)
    try {
      const today = '2027-03-09T12:00:00Z'
      const open = async () => {
        const page = await w.enter(today)
        await openTab(page, 'Stats')
        await page.locator('.calendar-table').waitFor()
        return page
      }
      let page = await w.enter(today)
      await w.put(page, LOOP, 'finishes', Array.from({ length: 7 }, (_, i) => finishOn(dateOf(Date.parse('2027-02-28T12:00:00Z') + i * DAY))))
      await page.close()
      for (const forcedColors of ['none', 'active']) {
        options.forcedColors = forcedColors
        await w.restart()
        page = await open()
        for (const [width, size] of [[320, '100%'], [390, '200%'], [320, '200%']]) {
          await page.setViewportSize({ width, height: 844 })
          await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
          const problems = await page.evaluate(() => {
            const wide = document.documentElement.scrollWidth - innerWidth
            const cut = [...document.querySelectorAll('.calendar-dot')].filter((d) => d.scrollWidth > d.clientWidth + 1).length
            const seen = (s) => { const b = document.querySelector(s)?.getBoundingClientRect(); return !!b && b.width > 4 && b.height > 4 }
            return [...(wide > 0 ? [`${wide}px too wide`] : []), ...(cut ? [`${cut} dates cut off`] : []), ...['td .calendar-frozen-mark', 'td .calendar-missed-mark'].filter((s) => !seen(s))]
          })
          assert.deepEqual(problems, [], `${forcedColors} at ${width}px, ${size}`)
        }
      }
      const frozen = page.locator('td.is-frozen:not(.is-outside)')
      assert.equal(flat(await frozen.locator('.calendar-sr').textContent()), 'Sunday 7 March, Streak frozen, streak continues')
      await button(page, 'Previous month').press('Enter')
      await page.getByRole('heading', { name: 'February 2027' }).waitFor()
      assert.equal(await page.evaluate(() => document.activeElement.textContent), 'Previous month', 'focus stays on the button')
      assert.equal(await button(page, 'Previous month').getAttribute('aria-disabled'), 'true')
    } finally { await w.close() }
    return w.problems
  },

  /** R09: one lesson of each slice A to E, each opened by the pass before it. The first with sound, the rest in turn. */
  async coreEarly(engine) {
    return slices(engine, ['ask-again', 'numbers-1-to-3', 'opening-times', 'months', 'booking-dates', 'useful-sentences'])
  },

  /** R09: the same for F to K. The pharmacy never shows a withheld phrase, and the shop has both ways to pay. */
  async coreLate(engine) {
    return slices(engine, ['here-or-to-go', 'cash-only', 'directions', 'find-the-station', 'taxi-time-and-stop', 'hotel-room', 'pharmacy-since-when'])
  },

  /** R09: a staff line is heard before the Reply, and written in Quiet. Neither gives that line a Grade. */
  async staffLine(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      const run = await openLesson(w, page, 'here-or-to-go')
      const cueAt = run.plan.challenges.findIndex((c) => c.cue)
      const c = run.plan.challenges[cueAt]
      await walk(page, run.plan, () => ({}), { to: cueAt })
      await button(page, 'Next').click()
      await page.locator('#question', { hasText: c.scene }).waitFor()
      const session = page.locator('.session')
      assert.equal(await page.locator('.path-option').count(), 0, 'no reply is shown before the line was heard')
      assert.ok(!(await session.innerText()).includes(hangul(c.cue)), 'the line is not written beside its recording')
      await button(page, 'Play').click()
      await page.getByText('Now choose your answer.').waitFor()
      await choose(page, c)
      await settled(page, c)
      const said = `What they said means “${expression(c.cue).english}”`
      assert.ok(flat(await page.locator('.path-feedback').innerText()).includes(said))
      await button(page, 'Next').click()
      await walk(page, run.plan, () => ({}), { from: cueAt + 1 })
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await leave(page)

      // The same lesson again, in Quiet: another form, and the line is written at once.
      await quietSwitch(page).click()
      await quietIs(page, true)
      const before = await plays(page)
      await toRoute(page)
      await lessonRow(page, lessonOf('here-or-to-go')).getByRole('button', { name: 'Revisit', exact: true }).click()
      await page.locator('#question').waitFor()
      const again = (await latestRun(w, page)).plan
      assert.equal(again.formId, 'retest-1')
      const quietAt = again.challenges.findIndex((x) => x.cue)
      await walk(page, again, () => ({}), { to: quietAt })
      await button(page, 'Next').click()
      await reads(page, again.challenges[quietAt].cue)
      await choose(page, again.challenges[quietAt])
      await settled(page, again.challenges[quietAt])
      await button(page, 'Next').click()
      await walk(page, again, () => ({}), { from: quietAt + 1 })
      await seeResults(page)
      await heading(page, 'Lesson passed')
      assert.equal(await plays(page), before, 'Quiet stayed silent')

      const { responses, cards } = (await w.dump(page))[LOOP].stores
      const modeOf = (plan, i, id) => responses.find((r) => r.runId === id && r.index === i).mode
      assert.deepEqual([modeOf(run.plan, cueAt, run.id), modeOf(again, quietAt, (await latestRun(w, page)).id)], ['sound', 'silent'])
      // Only its own listening check may grade the line, once, while it was heard.
      const heardOnce = run.plan.challenges.filter((x) => x.kind === 'listening' && x.target === c.cue).length
      assert.ok((cards.find((x) => x.key === `${c.cue}:listen`)?.reps ?? 0) <= heardOnce, 'answering a line is not a listening result')
    } finally { await w.close() }
    return w.problems
  },

  /**
   * Home shows its title before it has opened its storage. `enter` must not count that as ready, or whatever a scenario
   * reads or seeds next finds no database. Storage is held back here for as long as the title stands alone.
   */
  async homeBeforeStorage(engine) {
    const w = await browser(engine, app)
    try {
      // Asks for the lesson's database only once released, then passes every event of the real request on.
      await w.context.addInitScript((held) => {
        if (location.pathname !== '/' || sessionStorage.getItem('storage-held')) return
        const real = IDBFactory.prototype.open
        const go = new Promise((resolve) => { window.letGo = resolve })
        IDBFactory.prototype.open = function (name, ...rest) {
          if (name !== held) return real.call(this, name, ...rest)
          window.holding = true
          const late = {}
          void go.then(() => {
            const request = real.call(this, name, ...rest)
            for (const key of ['result', 'error', 'transaction']) Object.defineProperty(late, key, { get: () => request[key] })
            for (const on of ['onsuccess', 'onerror', 'onblocked', 'onupgradeneeded']) request[on] = (event) => late[on]?.(event)
          })
          return late
        }
      }, LOOP)
      const opened = w.context.waitForEvent('page')
      let entered = false
      const entering = w.enter().then((page) => { entered = true; return page })
      entering.catch(() => {})
      const page = await opened
      await page.waitForFunction(() => window.holding)
      await page.locator('.home-hero h1').waitFor()
      assert.equal((await w.dump())[LOOP], undefined, 'the title is up and the database does not exist yet')
      await page.waitForTimeout(500)
      assert.equal(entered, false, 'enter() waits for the saved data, not only for the title')
      await page.evaluate(() => { sessionStorage.setItem('storage-held', '1'); window.letGo() })
      await seedUpTo(w, await entering, 'booking-dates')
    } finally { await w.close() }
    return w.problems
  },

  /** R09: the booking lesson plays its published clips offline and its newly eligible cards return in review. */
  async startHereOffline(engine) {
    const site = await serve(TARGET.app)
    const w = await browser(engine, site)
    try {
      const now = Date.parse('2027-04-04T10:00:00Z')
      const page = await w.enter(now)
      await seedUpTo(w, page, 'booking-dates')
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await page.reload()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60_000 })
      await site.close()
      await assert.rejects(fetch(site.base), 'the server is really gone')
      await page.reload()
      const { plan } = await beginPack(w, page, 'ko')
      assert.equal(plan.lessonId, 'booking-dates')
      assert.ok(plan.teach.every((id) => !learnCatalog.some((e) => e.id === id)), 'the lesson teaches only from Start Here')
      await walk(page, plan)
      const listening = plan.challenges.filter((c) => c.kind === 'listening').length
      assert.deepEqual(await page.evaluate(() => [window.plays, window.ended]), [listening, listening], 'every recording played to its end')
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('8 of 8 correct', { exact: true }).waitFor()
      await leave(page)
      await movedOn(page, lessonOf('booking-dates'))
      await page.clock.setFixedTime(new Date(now + DAY))
      await page.reload()
      const { plan: review } = await beginPack(w, page, 'ko', 'Review due phrases')
      assert.ok(review.challenges.some((c) => c.target === 'july-arrival' && c.direction === 'speak'))
      assert.ok(review.challenges.every((c) => plan.teach.includes(c.target)))
      await walk(page, review)
      await seeResults(page)
      const { introductions, cards } = (await w.dump(page))[LOOP].stores
      assert.deepEqual(introductions.map((i) => i.expressionId).sort(), [...plan.teach].sort())
      assert.equal(cards.find((c) => c.key === 'july-arrival:speak').reps, 2, 'the due review graded the original card')
    } finally { await w.close(); await site.close().catch(() => {}) }
    return w.problems
  },

  /** R09: the numbers checkpoint teaches nothing. 7 of 10 isn't a pass, 8 of 10 on other questions is. */
  async numbersCheckpoint(engine) {
    const w = await browser(engine, app)
    try {
      const page = await w.enter()
      await quietSwitch(page).click()
      const map = lessonOf('numbers-checkpoint')
      const first = await openLesson(w, page, map.id)
      assert.deepEqual([first.plan.teach, first.plan.challenges.length], [[], 10], 'ten checks leave no room for reviews')
      await walk(page, first.plan, (_, i) => ({ wrong: i < 3 }))
      await seeResults(page)
      await heading(page, 'Lesson complete')
      await page.getByText('7 of 10 correct', { exact: true }).waitFor()
      await page.getByText('Next lesson unlocks at 80%. 8 of 10 needed to pass this lesson.').waitFor()
      await button(page, 'Review and retry').click()
      await heading(page, 'Review before you retry')
      const retest = await beginPack(w, page, 'ko', 'Start new questions')
      assert.equal(retest.plan.formId, 'retest-1')
      await walk(page, retest.plan, (_, i) => ({ wrong: i > 7 }))
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('8 of 10 correct', { exact: true }).waitFor()
      await leave(page)
      await movedOn(page, map)
    } finally { await w.close() }
    return w.problems
  },

  /** R09: a passed path still offers its last lesson, and a weaker revisit keeps the pass. Nothing further is promised. */
  async wholePath(engine) {
    const { w, page } = await reviewing(engine, [])
    try {
      const last = PATH.at(-1)
      assert.equal(await button(page, 'Continue').count(), 0, 'nothing further is offered')
      await toRoute(page)
      assert.equal(await page.locator('.path-list li').count(), PATH.length)
      assert.equal(await button(page, 'Revisit').count(), PATH.length)
      await quietSwitch(page).click()
      await lessonRow(page, last).getByRole('button', { name: 'Revisit', exact: true }).click()
      await page.locator('#question').waitFor()
      const { plan } = await latestRun(w, page)
      const scored = plan.challenges.length
      await walk(page, plan, (_, i) => ({ wrong: i < 3 }))
      await seeResults(page)
      await page.getByText('Your earlier pass still counts.').waitFor()
      await leave(page)
      await onRoute(page, `Revisit: ${scored - 3} of ${scored} correct. Your pass still counts.`)
      await page.getByText(ALL_PASSED, { exact: true }).waitFor()
    } finally { await w.close() }
    return w.problems
  },

  /**
   * R10 (M11): the last lesson of a whole path, passed in Quiet with no Conversation played. It is completed once, a large
   * backlog is worked off in bounded sets until Caught up, and a second language on that date adds its own path only.
   */
  async pathComplete(engine) {
    const w = await browser(engine, packs, { timezoneId: 'UTC' })
    try {
      const now = Date.parse('2027-04-04T12:00:00Z')
      const page = await w.enter(now)
      await getPack(page, LAB)
      await getPack(page, MOCK)
      await switchTo(page, LAB)
      await quietSwitch(page).click()
      await quietIs(page, true)
      const lab = await lastLesson(w, page, 'lab', now)
      assert.equal(lab.plan.lessonId, 'lab-ride')
      await walk(page, lab.plan, (_, i) => ({ wrong: i === 0 }))
      // Everything learned is due by now, and one Listen that Quiet has to leave.
      const spoken = labContent.expressions.filter((e) => !e.heard).map((e) => e.id)
      await w.put(page, loopOf('lab'), 'cards', [...spoken.map((id, i) => learned(id, 'speak', now - DAY + i, { now })), learned('hello', 'listen', now - DAY, { now })])
      await seeResults(page)
      await page.locator('.reward').waitFor()
      const { places, travel, ended, moving } = await friendMoves(page)
      assert.ok(places >= 10 && travel >= 15, `Flap moves: ${travel}px over ${places} places`)
      assert.deepEqual([ended, moving], [true, 0], 'and then everything rests')
      await heading(page, 'Lesson passed')
      const both = page.locator('.path-credit.celebrate')
      await both.waitFor()
      assert.equal(await page.locator('.path-credit').count(), 1, 'the date and the path are one celebration')
      for (const part of ['Daily goal complete', 'day streak', 'Path complete: Lab test pack, edition 1.', 'You passed every lesson in this path.']) assert.ok(flat(await both.innerText()).includes(part), part)
      await w.shot(page, 'path-complete')
      assert.equal(await page.locator('.primary-action').count(), 1, 'one main action')

      const labels = (id, as) => { const e = labContent.expressions.find((x) => x.id === id); return as === 'korean' ? e.text : e.english }
      let left = spoken.length
      for (const size of [10, spoken.length - 10]) {
        const run = await beginPack(w, page, 'lab', 'Review due phrases')
        assert.deepEqual([run.plan.kind, run.plan.challenges.length, run.plan.teach.length, run.recallBefore], ['recall', size, 0, undefined])
        await walk(page, run.plan, () => ({}), { reviewLabel: labels })
        await seeResults(page)
        await heading(page, 'Review complete')
        left -= size
        if (left) await page.getByText(`${left} reviews still due.`).waitFor()
        assert.equal(await page.locator('.path-award, .path-credit.celebrate').count(), 0, 'a review repeats no achievement')
      }
      await page.getByText('Caught up. No reviews are due.').waitFor()
      await page.getByText('1 listening review waits until you turn Quiet off.').waitFor()
      assert.equal(await plays(page), 0, 'Quiet stayed silent')
      await leave(page)
      await page.locator('.home-hero h1', { hasText: /^Caught up$/ }).waitFor()
      await page.getByText('You’ve passed every lesson in this path.', { exact: true }).waitFor()
      assert.equal(await page.locator('.primary-action').count(), 0, 'nothing has to be done')
      await w.shot(page, 'home-after-path')

      await switchTo(page, MOCK)
      await walk(page, (await lastLesson(w, page, 'mock', now)).plan)
      await seeResults(page)
      await page.getByText('Path complete: Mock test pack, edition 1.').waitFor()
      assert.equal(flat(await page.locator('.path-credit:not(.celebrate)').innerText()), '✓ Daily goal complete', 'the date isn’t celebrated again')
      assert.equal(await page.locator('.path-credit.celebrate').count(), 1)
      const { [SHARED]: shared, [APP]: other } = await w.dump(page)
      assert.deepEqual(shared.stores.awards.map((a) => a.id).sort(), ['first-day', 'path:lab:1', 'path:mock:1'])
      assert.deepEqual(shared.stores.days.map((d) => [d.date, d.status]).sort(), [['2027-04-03', 'practised'], ['2027-04-04', 'practised']])
      assert.deepEqual([shared.stores.state[0].practised, shared.stores.journal.filter((e) => e.type === 'practised').length], [2, 2])
      assert.equal(other.stores.conversationRuns.length, 0, 'no Conversation was needed')

      // They follow the learner into any language.
      await leave(page)
      await switchTo(page, 'Korean')
      assert.deepEqual(await achievements(page), ['First practice day', 'Path complete: Lab test pack, edition 1', 'Path complete: Mock test pack, edition 1'])
      await page.locator('.calendar-facts', { hasText: 'Longest streak 2 days' }).waitFor()
      await w.shot(page, 'achievements')
      for (const [width, size] of [[320, '100%'], [390, '200%'], [320, '200%']]) {
        await page.setViewportSize({ width, height: 844 })
        await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
        assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, `fits ${width}px at ${size}`)
      }
    } finally { await w.close() }
    return w.problems
  },

  /** R10 (M11): an update adds a lesson. The old award stays, a paused attempt comes first, and the new lesson is next. */
  async appendedLesson(engine) {
    const w = await browser(engine, packs, { timezoneId: 'UTC' })
    try {
      const now = Date.parse('2027-04-04T12:00:00Z')
      const page = await w.enter(now)
      await getPack(page, LAB)
      await switchTo(page, LAB)
      await quietSwitch(page).click()
      await walk(page, (await lastLesson(w, page, 'lab', now)).plan)
      await seeResults(page)
      await page.getByText('Path complete: Lab test pack, edition 1.').waitFor()
      await leave(page)
      const row = (title) => page.locator('.path-list li', { hasText: title })
      await toRoute(page)
      await button(row('Lab courtesy lesson'), 'Revisit').click()
      await page.locator('#question').waitFor()
      const { plan } = await openRun(w, page, 'lab')
      await pause(page)
      const before = (await w.dump(page))[SHARED].stores.awards

      // The update, put straight into this browser's own copy of the pack.
      await page.evaluate(async (prefix) => {
        const [name] = (await caches.keys()).filter((n) => n.startsWith(prefix))
        const cache = await caches.open(name)
        const request = (await cache.keys()).find((r) => r.url.endsWith('/content.json'))
        const content = await (await cache.match(request)).json()
        content.path.push({ ...structuredClone(content.path[1]), id: 'lab-added', title: 'Lab added lesson', teach: [] })
        content.edition = '2'
        await cache.put(request, new Response(JSON.stringify(content), { headers: { 'Content-Type': 'application/json' } }))
      }, packCache('lab'))
      await page.reload()
      await toRoute(page)
      await row('Lab added lesson').getByText('Next', { exact: true }).waitFor()
      await toHome(page)
      await offers(page, 'Lab courtesy lesson')
      await resume(page)
      await walk(page, plan, () => ({}), { taught: true })
      await seeResults(page)
      await page.getByText('Next up: Lab added lesson.', { exact: true }).waitFor()
      assert.equal(await page.locator('.path-award').count(), 0, 'a revisit completes nothing')
      assert.deepEqual((await w.dump(page))[SHARED].stores.awards, before, 'the earlier award is untouched')

      const added = await beginPack(w, page, 'lab', 'Next lesson')
      assert.equal(added.plan.lessonId, 'lab-added')
      await walk(page, added.plan)
      await seeResults(page)
      await page.getByText('Path complete: Lab test pack, edition 2.').waitFor()
      await leave(page)
      assert.deepEqual(await achievements(page), ['First practice day', 'Path complete: Lab test pack, edition 1', 'Path complete: Lab test pack, edition 2'])
    } finally { await w.close() }
    return w.problems
  },

  /** R10: finish the actual Korean edition, recall in Quiet and retain the award through a restart. */
  async koreanCompletion(engine) {
    const w = await browser(engine, app, { timezoneId: 'UTC' })
    try {
      const now = Date.parse('2027-04-04T12:00:00Z')
      let page = await w.enter(now)
      await quietSwitch(page).click()
      const run = await openLesson(w, page, PATH.at(-1).id)
      assert.equal(run.plan.lessonId, 'pharmacy-since-when')
      await walk(page, run.plan, (_, i) => ({ wrong: i === 0 }))
      await w.put(page, LOOP, 'cards', [
        ...APART.slice(0, 10).map((id, i) => learned(id, 'speak', now - DAY + i, { now })),
        learned('exit-six-heard', 'listen', now - DAY, { now }),
      ])
      await seeResults(page)
      await heading(page, 'Lesson passed')
      await page.getByText('7 of 8 correct', { exact: true }).waitFor()
      const both = page.locator('.path-credit.celebrate')
      const award = `Path complete: Korean, edition ${EDITION}`
      await both.waitFor()
      for (const part of ['Daily goal complete', award, 'You passed every lesson in this path.']) assert.ok(flat(await both.innerText()).includes(part), part)
      assert.equal(await page.locator('.primary-action').count(), 1)
      const firstReview = await beginPack(w, page, 'ko', 'Review due phrases')
      assert.deepEqual([firstReview.plan.kind, firstReview.plan.challenges.length, firstReview.plan.teach.length], ['recall', 10, 0])
      await walk(page, firstReview.plan)
      await seeResults(page)
      await heading(page, 'Review complete')
      await page.getByText('Caught up. No reviews are due.').or(button(page, 'Review due phrases')).first().waitFor()
      if (await button(page, 'Review due phrases').count()) {
        const lastReview = await beginPack(w, page, 'ko', 'Review due phrases')
        assert.ok(lastReview.plan.challenges.length <= 10)
        await walk(page, lastReview.plan)
        await seeResults(page)
      }
      await page.getByText('Caught up. No reviews are due.').waitFor()
      await page.getByText(/listening reviews? waits? until you turn Quiet off/).waitFor()
      assert.equal(await page.locator('.path-credit.celebrate').count(), 0)
      assert.equal(await plays(page), 0)
      await leave(page)
      await w.restart()
      page = await w.enter(now)
      await page.locator('.home-hero h1', { hasText: /^Caught up$/ }).waitFor()
      await page.getByText(ALL_PASSED, { exact: true }).waitFor()
      assert.equal(await button(page, 'Continue').count(), 0)
      assert.deepEqual(await achievements(page), ['First practice day', award])
      const { [LOOP]: loop, [SHARED]: shared, [APP]: manual } = await w.dump(page)
      assert.deepEqual(loop.stores.finishes.filter((f) => f.completes).map((f) => [f.runId, f.completes]), [[run.id, { edition: EDITION, packName: 'Korean' }]])
      assert.deepEqual(new Set(loop.stores.finishes.filter((f) => f.passed).map((f) => f.lessonId)), new Set(PATH.map((l) => l.id)))
      assert.deepEqual(shared.stores.awards.map((a) => a.id), ['first-day', `path:ko:${EDITION}`])
      assert.equal(shared.stores.journal.filter((day) => day.date === dateOf(now) && day.type === 'practised').length, 1)
      assert.equal(manual.stores.conversationRuns.length, 0)
    } finally { await w.close() }
    return w.problems
  },

  /** R10: a refused save, a killed browser and two tabs. Each path is earned once and celebrated once, with or without motion. */
  async awardRecovery(engine) {
    const w = await browser(engine, packs)
    try {
      let page = await w.enter()
      await getPack(page, LAB)
      await getPack(page, MOCK)
      await switchTo(page, LAB)
      await quietSwitch(page).click()
      await walk(page, (await lastLesson(w, page, 'lab')).plan)
      await w.restart()
      page = await w.enter()
      await resume(page)
      await refuse(page, SHARED, 'awards')
      await seeResults(page)
      await button(page, 'Retry save').waitFor()
      assert.equal(await page.locator('.path-credit').count(), 0, 'nothing is claimed before it is saved')
      let dump = await w.dump(page)
      const [saved] = dump[loopOf('lab')].stores.finishes.filter((f) => f.completes)
      assert.deepEqual(saved.completes, { edition: '1', packName: LAB })
      assert.equal(datesOf(dump)[saved.date], undefined, 'the date and the award are saved together or not at all')
      await w.kill()
      page = await w.enter()
      await languageIs(page, LAB)
      await page.getByText('Daily goal complete').waitFor()
      assert.deepEqual(await achievements(page), ['First practice day', 'Path complete: Lab test pack, edition 1'])

      // The same last lesson, finished in two tabs at once.
      await openTab(page, 'Home')
      await switchTo(page, MOCK)
      await walk(page, (await lastLesson(w, page, 'mock')).plan)
      const other = await w.enter()
      await resume(other)
      await Promise.all([page, other].map(seeResults))
      for (const p of [page, other]) await p.getByText('Path complete: Mock test pack, edition 1.').waitFor()
      const fresh = await Promise.all([page, other].map((p) => p.locator('.path-credit.celebrate', { has: p.locator('.path-award') }).count()))
      assert.deepEqual(fresh.sort(), [0, 1], 'one of the two celebrates it')
      const all = await Promise.all([page, other].map((p) => p.locator('.path-credit.celebrate').count()))
      assert.deepEqual(all.sort(), [0, 1], 'and the date with it, which no result has shown yet')
      const winner = (await page.locator('.path-credit.celebrate', { has: page.locator('.path-award') }).count()) ? page : other
      const block = winner.locator('.path-credit.celebrate', { has: winner.locator('.path-award') })
      // As it is read out: a turning flap briefly has the old and new letter on it, which only shows.
      const words = await block.ariaSnapshot()
      for (const said of ['Daily goal complete', '2 day streak', 'Path complete: Mock test pack, edition 1.']) assert.ok(words.replace(/\s+/g, ' ').includes(said), `it says ${said}: ${words}`)
      await winner.emulateMedia({ reducedMotion: 'reduce' })
      assert.deepEqual([await winner.evaluate(() => document.getAnimations().length), await block.ariaSnapshot()], [0, words], 'without motion it says the same')
      await focusOn(winner, 'Daily goal complete', 'the result is read out from its heading')

      await w.restart()
      page = await w.enter()
      dump = await w.dump(page)
      assert.deepEqual(dump[SHARED].stores.awards.map((a) => a.id).sort(), ['first-day', 'path:lab:1', 'path:mock:1'])
      assert.deepEqual([dump[SHARED].stores.days.length, dump[SHARED].stores.journal.filter((e) => e.type === 'practised').length], [2, 2])
    } finally { await w.close() }
    return w.problems
  },

  /**
   * R11 (M12, M15): offline on a fresh, locked path, the four trip phrases are found through Help and the Phrasebook, by
   * touch at normal size and by keyboard at 200%. Nothing withheld is found, and looking up saves nothing.
   */
  async tripLookup(engine) {
    const site = await serve(TARGET.app)
    const w = await browser(engine, site)
    try {
      const page = await w.enter()
      for (const address of ['?lesson=hotel-room', '#/lesson/hotel-room', '?start#hotel-room']) {
        await page.goto('about:blank')
        await page.goto(site.base + address)
        await page.locator('.home-hero h1', { hasText: new RegExp(`^${firstLesson.title}$`) }).waitFor()
        await toRoute(page)
        await lessonRow(page, lessonOf('hotel-room')).getByText('Locked. Pass', { exact: false }).waitFor()
        assert.equal(await page.locator('.session').count() + await button(page, 'Revisit').count(), 0, `${address} opens nothing`)
      }
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await page.reload()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60_000 })
      await site.close()
      await assert.rejects(fetch(site.base), 'the server is really gone')
      await page.reload()
      await button(page, 'Continue').waitFor()

      const routes = {
        Help: { open: (press) => press(button(page, 'Help')), box: 'Search all quick phrases', back: 'Back to Help', close: (press) => press(page.locator('dialog.help').getByRole('button', { name: 'Close', exact: true })) },
        Phrasebook: { open: (press) => press(page.locator('nav.tabs').getByRole('button', { name: 'Phrasebook', exact: true })), box: 'Search phrases', back: 'Back to Phrasebook', close: (press) => press(page.locator('nav.tabs').getByRole('button', { name: 'Home', exact: true })) },
      }
      const tap = (control) => control.click()
      const key = (control) => control.press('Enter')
      for (const [press, width, size] of [[tap, 390, '100%'], [key, 320, '200%']]) {
        await page.setViewportSize({ width, height: 844 })
        await page.evaluate((s) => { document.documentElement.style.fontSize = s }, size)
        for (const [name, route] of Object.entries(routes)) {
          await route.open(press)
          const where = name === 'Help' ? page.locator('dialog.help') : page.locator('main')
          const box = where.getByRole('searchbox', { name: route.box, exact: true })
          await box.waitFor()
          assert.deepEqual(withheldIn(await where.innerText()), [], `${name} lists nothing withheld`)
          for (const [query, id] of [['restroom', 'bathroom-where'], ['card payment', 'card-ok'], ['station', 'station-where'], ['repeat', 'once-more']]) {
            await box.fill(query)
            const top = where.locator('.row-main').first()
            assert.equal(await top.getAttribute('aria-label'), `Show ${expression(id).english} full screen`, `${name}: ${query}`)
            await press(top)
            const card = where.locator('.show')
            await card.waitFor()
            assert.deepEqual([await card.locator('.show-hangul').innerText(), await card.locator('.show-rom').innerText(), await card.locator('.show-en').innerText()], [hangul(id), expression(id).romanization, expression(id).english])
            const cut = await card.locator('.show-hangul, .show-rom, .show-en, button').evaluateAll((all) => all.filter((el) => { const b = el.getBoundingClientRect(); return b.left < 0 || b.right > innerWidth + 1 || el.scrollWidth > el.clientWidth + 1 }).map((el) => { const b = el.getBoundingClientRect(); return `${el.className} ${Math.round(b.left)}–${Math.round(b.right)}, ${el.scrollWidth} in ${el.clientWidth}` }))
            assert.deepEqual(cut, [],`${name}: ${query} is whole at ${width}px, ${size}`)
            const ended = await page.evaluate(() => window.ended)
            await press(button(card, 'Play'))
            await page.waitForFunction((n) => window.ended > n, ended)
            assert.equal(await button(card, 'Play slowly').count(), 1)
            if (name === 'Help' && query === 'restroom') await w.shot(page, `lookup-${width}`)
            await press(button(where, route.back))
            await box.waitFor()
          }
          for (const query of ['allergy', 'ambulance']) {
            await box.fill(query)
            await where.getByText(`Nothing matches “${query}”.`).waitFor()
          }
          await route.close(press)
          await button(page, 'Continue').waitFor()
        }
      }

      // The one required line that no search has is in a Conversation, and that needs no lesson either.
      await page.setViewportSize({ width: 390, height: 844 })
      await page.evaluate(() => { document.documentElement.style.fontSize = '' })
      const talk = publicConversations.find((c) => JSON.stringify(c.turns).includes('"price-12000-heard"'))
      await toRoute(page)
      await button(page, 'Conversations').click()
      await page.locator('.conversation-row', { hasText: talk.title }).click()
      await button(page, 'Watch').waitFor()
      assert.ok(squeeze(await page.locator('.conversation-page').innerText()).includes(squeeze(hangul('price-12000-heard'))))
      for (const mode of ['Play with hints', 'Play without hints', 'Watch']) assert.equal(await button(page, mode).isEnabled(), true, mode)

      const { [LOOP]: loop, [APP]: progress } = await w.dump(page)
      for (const s of ['runs', 'responses', 'finishes', 'introductions', 'cards']) assert.equal(loop.stores[s].length, 0, `looking up saved no ${s}`)
      for (const s of ['introductions', 'cards', 'answers', 'sessions']) assert.equal(progress.stores[s].length, 0, `looking up saved no ${s}`)
    } finally { await w.close(); await site.close().catch(() => {}) }
    return w.problems
  },

  /**
   * R11: a show card is found from every kind of step, through Help or by pausing for the Phrasebook, and the step comes
   * back exactly. Only a question still waiting for its answer is marked, and then it scores and grades nothing.
   */
  async lookupReturn(engine) {
    const site = await serve(TARGET.app)
    const w = await browser(engine, site)
    try {
      const page = await w.enter()
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
      await page.reload()
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 60_000 })
      await site.close()
      await assert.rejects(fetch(site.base), 'the server is really gone')
      const past = Date.now() - HOUR
      const due = APART.slice(0, 2)
      await w.put(page, LOOP, 'cards', due.map((id, i) => newDirectionCard(id, 'speak', past + i)))
      const run = await openLesson(w, page, 'here-or-to-go')
      const { challenges, teach: phrases } = run.plan
      const reviews = challenges.filter((c) => c.kind === 'review').length
      assert.equal(reviews, 2)

      /** All of the step on screen: its words, what is open and what is chosen. The note about Help is checked apart. */
      const now = () => page.evaluate(() => {
        const s = document.querySelector('.session')
        return {
          words: s.innerText.replace(/\s+/g, ' ').replace(/You opened Help or other phrases, so this one won’t [^.]*\. ?/, '').trim(),
          chosen: [...s.querySelectorAll('input')].map((i) => [i.checked, i.disabled]),
        }
      })
      const card = async (where, id = 'bathroom-where') => {
        await where.getByRole('searchbox').fill('restroom')
        await where.locator('.row-main').first().click()
        await where.locator('.show-hangul', { hasText: hangul(id) }).waitFor()
      }
      const help = async () => {
        await button(page, 'Help').click()
        await card(page.locator('dialog.help'))
        await button(page, 'Back to Help').click()
        await page.locator('dialog.help').getByRole('button', { name: 'Close', exact: true }).click()
        await page.locator('dialog.help').waitFor({ state: 'detached' })
      }
      const phrasebook = async () => {
        await pause(page)
        await openTab(page, 'Phrasebook')
        await card(page.locator('main'))
        await button(page, 'Back to Phrasebook').click()
        await openTab(page, 'Home')
        await resume(page)
      }
      const done = new Set()
      /** Looks a phrase up here, once per kind of step and way, and checks the way back. True if it was done now. */
      const lookUp = async (kind, look, waiting) => {
        const id = `${kind} ${look.name}`
        if (done.has(id)) return false
        done.add(id)
        const before = await now()
        await look()
        const note = page.getByText('You opened Help or other phrases, so this one won’t')
        if (waiting) await note.waitFor()
        for (let i = 0; i < 40 && JSON.stringify(await now()) !== JSON.stringify(before); i++) await page.waitForTimeout(50)
        assert.deepEqual(await now(), before, `${id}: exactly as it was left`)
        assert.equal(await note.count(), waiting ? 1 : 0, `${id}: ${waiting ? 'marked' : 'costs nothing'}`)
        return true
      }

      const assisted = new Set()
      for (const [i, c] of challenges.entries()) {
        if (i === reviews) {
          for (const n of phrases.keys()) {
            await page.locator('.session-title', { hasText: `New phrase ${n + 1} of ${phrases.length}` }).waitFor()
            await lookUp('teaching', n ? phrasebook : help, false)
            await button(page, 'Next').click()
          }
        }
        await page.locator('#question', { hasText: c.scene }).waitFor()
        const options = page.locator('.path-option')
        const think = button(page, 'I’ve thought or said it')
        const play = page.locator('.play-buttons.large').getByRole('button', { name: 'Play', exact: true })
        await options.or(think).or(play).first().waitFor()
        const kind = c.kind === 'review' ? 'review' : c.cue ? 'staff line' : await play.count() ? 'listening' : await think.count() ? 'recall' : 'written question'
        // By turns: as the question arrives, and once it has been heard or thought about.
        const early = !done.has(`${kind} ${help.name}`)
        if (kind === 'written question' && early) await options.first().click()
        if (early && await lookUp(kind, help, true)) assisted.add(i)
        if (await think.count()) await think.click()
        else if (await play.count()) await play.click()
        await options.first().waitFor()
        if (!early && await lookUp(`${kind}, open`, phrasebook, true)) assisted.add(i)
        await options.nth(c.options.indexOf(c.target)).click()
        await button(page, 'Check').click()
        await feedback(page).waitFor()
        await lookUp('feedback', i ? phrasebook : help, false)
        if (i < challenges.length - 1) await button(page, 'Next').click()
      }
      for (const kind of ['teaching', 'review', 'staff line', 'listening', 'recall', 'feedback']) assert.ok([...done].some((d) => d.startsWith(kind)), `${kind} was looked up from`)
      for (const kind of ['teaching phrasebook', 'feedback phrasebook']) assert.ok(done.has(kind), kind)
      assert.ok([...done].some((d) => d.includes('open phrasebook')))

      await seeResults(page)
      const scored = challenges.length - reviews
      const right = scored - [...assisted].filter((i) => i >= reviews).length
      await page.getByText(`${right} of ${scored} correct`, { exact: true }).waitFor()
      await lookUp('result', help, false)
      const { responses, cards, finishes } = (await w.dump(page))[LOOP].stores
      assert.deepEqual(responses.filter((r) => r.assisted).map((r) => r.index).sort((a, b) => a - b), [...assisted].sort((a, b) => a - b), 'exactly the questions that waited')
      assert.equal(finishes.find((f) => f.runId === run.id).correct, right)
      for (const [i, c] of challenges.slice(0, reviews).entries()) assert.equal(cards.find((x) => x.key === `${c.target}:speak`).reps, assisted.has(i) ? 0 : 1, 'an assisted review grades nothing')
      console.log(`     ${engine} lookupReturn: ${[...done].join(' · ')}`)
    } finally { await w.close(); await site.close().catch(() => {}) }
    return w.problems
  },
}

// ---------- Run ----------

for (const name of wanted) assert.ok(name in scenarios, `unknown scenario ${name}`)
const applies = (name) => !(RELAUNCH && name in NOT_ON_RELAUNCH)
const times = existsSync(TIMES) ? JSON.parse(readFileSync(TIMES, 'utf8')) : {}
const lasted = ({ name, engine }) => times[`${engine} ${name}`] ?? Infinity
// A name given several times runs that often, to repeat what failed only once.
const jobs = (wanted.length ? wanted : Object.keys(scenarios)).filter(applies).flatMap((name) => engines.map((engine) => ({ name, engine })))
  .sort((a, b) => (lasted(b) > lasted(a)) - (lasted(b) < lasted(a)))
const total = jobs.length
assert.ok(total, 'every scenario asked for is one that doesn’t run on the relaunch build')
let failed = 0
const began = Date.now()
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const from = Date.now()
    const label = `${job.engine} ${job.name}`
    const trace = []
    try {
      assert.deepEqual(await traces.run(trace, () => scenarios[job.name](job.engine)), [], 'no page error and no outside request')
      times[label] = Date.now() - from
      console.log(`ok   ${label} (${(times[label] / 1000).toFixed(1)}s)`)
    } catch (err) {
      failed++
      console.log(`FAIL ${label}\n${err.stack}\n  what its pages did (ms since each load):\n${trace.map((line) => `    ${line}`).join('\n')}`)
    }
  }
}))
await Promise.all([app, broken, packs, store].map((s) => s.close()))
writeFileSync(TIMES, JSON.stringify(times, null, 1))
console.log(`${total - failed} of ${total} passed in ${((Date.now() - began) / 1000).toFixed(0)}s, ${AT_ONCE} at a time`)
process.exit(failed ? 1 : 0)
