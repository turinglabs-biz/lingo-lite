// What a release ships (npm run build, build:packs and build:recovery), as someone would open it. What it deletes, fences
// and survives is proved by scripts/r12-fixture-browser.mjs --frozen on the same source.
//   node scripts/relaunch-browser.mjs [chromium|webkit] [scenario…]
// Disposable only: throwaway profiles, invented rows, a loopback server. Not covered: a real iPhone or the installed app.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import * as playwright from 'playwright'
import { preview } from 'vite'
// Before lesson.ts, which reads them once: the Start Here lines the build puts into the app.
import './start-here-terms.ts'
import { PATH } from '../src/path/lesson.ts'
import { asked, button, home, readAll, scenarios as shared, seedLive, watchPage } from './relaunch-scenarios.mjs'

const args = process.argv.slice(2)
const engines = ['chromium', 'webkit'].filter((e) => !args.some((a) => a === 'chromium' || a === 'webkit') || args.includes(e))
const wanted = args.filter((a) => !['chromium', 'webkit'].includes(a))
const DIRS = { app: 'dist', packs: '.cache/release-packs-dist', recovery: '.cache/release-recovery-dist' }
for (const dir of Object.values(DIRS)) {
  assert.ok(existsSync(`${dir}/index.html`), `${dir} is missing: use npm run build, build:packs and build:recovery`)
  for (const file of ['index.html', 'sw.js']) console.log(`${createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')}  ${dir}/${file}`)
}

/**
 * Serves the build, but lets the test decide when three things finish: the worker's install, its activation, and the
 * second page's registration code. Each is only held back. The worker is the shipped one with two listeners before it.
 */
function heldWorker(dir) {
  const gate = () => { const g = Promise.withResolvers(); return { ...g, reached: Promise.withResolvers() } }
  const gates = { install: gate(), activate: gate(), register: gate() }
  const held = async (name) => { gates[name].reached.resolve(); await gates[name].promise }
  let registering = 0
  return {
    reached: (name) => gates[name].reached.promise,
    release: (name) => gates[name].resolve(),
    releaseAll: () => { for (const g of Object.values(gates)) g.resolve() },
    plugin: {
      name: 'held-worker',
      configurePreviewServer(s) {
        s.middlewares.use(async (req, res, next) => {
          const path = new URL(req.url, 'http://localhost').pathname
          const send = (type, body) => res.writeHead(200, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(body)
          if (path === '/sw.js') {
            const holds = `for (const type of ['install', 'activate']) self.addEventListener(type, (e) => e.waitUntil(fetch('/held/' + type, { cache: 'no-store' })));\n`
            return send('text/javascript', holds + readFileSync(join(dir, 'sw.js'), 'utf8'))
          }
          if (path.startsWith('/held/')) {
            await held(path.slice('/held/'.length))
            return send('text/plain', 'go on')
          }
          if (path.startsWith('/assets/workbox-window')) {
            if (++registering === 2) await held('register')
            return send('text/javascript', readFileSync(join(dir, path)))
          }
          next()
        })
      },
    },
  }
}

/**
 * Serves another build at the same address once `swap()` is called, as a release does. `lateClaim`: its worker takes the
 * open pages 3 seconds after it asked to. Workbox doesn't wait for that, so the worker is activated first.
 */
function updatedSite(dir, lateClaim) {
  const late = `const claim = Clients.prototype.claim; Clients.prototype.claim = function () { return new Promise((r) => setTimeout(r, 3000)).then(() => claim.call(this)) };\n`
  let swapped = false
  const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml', png: 'image/png', ico: 'image/x-icon', mp3: 'audio/mpeg', woff2: 'font/woff2', woff: 'font/woff', webmanifest: 'application/manifest+json' }
  return {
    swap: () => { swapped = true },
    plugin: {
      name: 'updated-site',
      configurePreviewServer(s) {
        s.middlewares.use((req, res, next) => {
          if (!swapped) return next()
          const path = new URL(req.url, 'http://localhost').pathname
          const file = join(dir, path.endsWith('/') ? `${path}index.html` : path)
          if (!existsSync(file)) return res.writeHead(404).end()
          res.writeHead(200, { 'Content-Type': types[file.split('.').at(-1)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(lateClaim && path === '/sw.js' ? late + readFileSync(file, 'utf8') : readFileSync(file))
        })
      },
    },
  }
}

/** Counts how often a page is replaced from now on, by itself or not. */
function watchLoads(page) {
  const seen = { loads: 0 }
  page.on('framenavigated', (frame) => { if (frame === page.mainFrame()) seen.loads++ })
  return seen
}

/** Waits until the site's worker is activated. In the page, because waitForFunction doesn't wait for a promise's value. */
const activated = (page) => page.evaluate(async () => {
  const state = async () => (await navigator.serviceWorker.getRegistration())?.active?.state
  for (const from = performance.now(); (await state()) !== 'activated'; await new Promise((r) => setTimeout(r, 100))) {
    if (performance.now() - from > 60_000) throw new Error(`the worker is ${await state()} after a minute`)
  }
})

async function updateReloads(engine, lateClaim = false) {
  const site = updatedSite(DIRS.recovery, lateClaim)
  const w = await open(engine, 'app', undefined, [site.plugin])
  try {
    const page = await w.page()
    await page.goto(w.base + '?start')
    await home(page)
    // Only then does every engine give the next load to the worker.
    await activated(page)
    await page.reload()
    await home(page)
    const states = await page.evaluate(async () => [navigator.serviceWorker.controller?.state, (await navigator.serviceWorker.getRegistration()).active?.state])
    assert.deepEqual(states, ['activated', 'activated'], 'the page starts under the first worker')
    const loads = watchLoads(page)
    site.swap()
    await page.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()).then(() => undefined))
    await page.getByRole('heading', { name: 'Lingo Lite recovery' }).waitFor({ timeout: 40_000 })
    await page.waitForTimeout(1000)
    assert.equal(loads.loads, 1, 'it restarts once')
    return w.problems
  } finally { await w.close() }
}

/** `address`: a site that is only pretended. The caller answers its requests. */
async function open(engine, which, address, plugins = []) {
  const server = address ? null : await preview({ logLevel: 'error', build: { outDir: DIRS[which] }, preview: { port: 0, host: '127.0.0.1', open: false }, plugins })
  const base = address ?? `http://127.0.0.1:${server.httpServer.address().port}/`
  const instance = await playwright[engine].launch()
  const context = await instance.newContext({ viewport: { width: 390, height: 844 } })
  await context.addInitScript(watchPage)
  const problems = []
  context.on('weberror', (e) => problems.push(e.error().message))
  return {
    base, context, problems,
    page: () => context.newPage(),
    /** A page on this address that isn't the app. */
    bare: async () => { const page = await context.newPage(); await page.goto(base + 'apple-touch-icon.png'); return page },
    close: async () => {
      await instance.close()
      server?.httpServer.closeAllConnections()
      await server?.close()
    },
  }
}

const scenarios = {
  ...Object.fromEntries(Object.entries(shared).map(([name, run]) => [name, (engine) => run((which) => open(engine, which))])),

  /**
   * At the live address, and a private one, the release shows the notice and deletes nothing before it is accepted. The
   * recovery build changes nothing there at all.
   */
  async publicAddress(engine) {
    const live = 'https://lingolite.turinglabs.online/'
    for (const [base, which] of [[live, 'app'], [live, 'recovery'], ['https://192.168.1.20/', 'app']]) {
      const w = await open(engine, which, base)
      try {
        // Every request is answered here, so nothing reaches the real site.
        await w.context.route('**/*', (route) => {
          const url = new URL(route.request().url())
          const file = join(DIRS[which], url.pathname.endsWith('/') ? `${url.pathname}index.html` : url.pathname)
          return url.href.startsWith(base) && existsSync(file) ? route.fulfill({ path: file }) : route.abort()
        })
        await w.context.addInitScript(() => {
          if (globalThis.ServiceWorkerContainer) ServiceWorkerContainer.prototype.register = () => { window.asked.workers++; return new Promise(() => {}) }
        })
        const bare = await w.bare()
        await seedLive(bare)
        const before = await bare.evaluate(readAll)
        const page = await w.page()
        await page.goto(`${base}?start`)
        await page.getByRole('heading', { name: which === 'app' ? 'A new learning path' : 'Lingo Lite recovery' }).waitFor()
        await page.waitForFunction(() => window.asked.workers === 1)
        await page.waitForTimeout(1000)
        const now = await bare.evaluate(readAll)
        if (which === 'app') assert.deepEqual(now['lingo-lite'], before['lingo-lite'], 'nothing is deleted before the notice is accepted')
        else assert.deepEqual(now, before, 'recovery changes nothing')
        assert.deepEqual(w.problems, [])
        if (which === 'recovery') continue
        await button(page, 'Continue to the new path').click()
        await home(page)
        const after = await bare.evaluate(readAll)
        assert.deepEqual(after['lingo-lite'], { version: 1_000_000, stores: {} }, 'and it works there once it is')
        assert.deepEqual(after['lingo-lite-manual'].stores.focus, before['lingo-lite'].stores.focus)
        assert.deepEqual(w.problems, [])
      } finally { await w.close() }
    }
    return []
  },

  /**
   * The first worker takes over a page that was opened while it was still installing. The page already runs this very
   * build, so it stays, with its lesson. The page registers after the worker claimed it and before it is activated,
   * which is the moment a first install looks like an update.
   */
  async firstInstallKeepsPage(engine) {
    const site = heldWorker(DIRS.app)
    const w = await open(engine, 'app', undefined, [site.plugin])
    try {
      await w.context.addInitScript(() => {
        // Chromium's blank page, before the first address, has none.
        if (!globalThis.ServiceWorkerContainer) return
        const register = ServiceWorkerContainer.prototype.register
        ServiceWorkerContainer.prototype.register = function (...rest) {
          window.controllerAtRegister = this.controller?.state ?? 'none'
          const done = register.apply(this, rest)
          done.then(() => { window.registered = true })
          return done
        }
      })
      const first = await w.page()
      await first.goto(w.base + '?start')
      await home(first)
      await site.reached('install')
      const firstLoads = watchLoads(first)

      const page = await w.page()
      await page.goto(w.base)
      await home(page)
      await site.reached('register')
      assert.equal(await page.evaluate(() => navigator.serviceWorker.controller), null, 'opened before the worker took over')
      // A question with an answer chosen and not yet checked: the only thing here that isn't saved.
      await page.getByRole('switch', { name: 'Quiet', exact: true }).click()
      await button(page, 'Continue').click()
      const { teach } = PATH[0]
      for (const n of teach.keys()) {
        await page.locator('.session-title', { hasText: `New phrase ${n + 1} of ${teach.length}` }).waitFor()
        await button(page, 'Next').click()
      }
      await page.locator('#question').waitFor()
      const think = button(page, 'I’ve thought or said it')
      const option = page.locator('.path-option')
      await think.or(option).first().waitFor()
      if (await think.count()) await think.click()
      await option.first().click()
      const chosen = page.locator('.path-option input:checked')
      assert.equal(await chosen.count(), 1)
      const { runs } = (await page.evaluate(readAll))['lingo-lite-loop.ko'].stores
      assert.equal(runs.length, 1)

      const loads = watchLoads(page)
      site.release('install')
      await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activating', null, { timeout: 90_000 })
      await site.reached('activate')
      site.release('register')
      await page.waitForFunction(() => window.registered)
      assert.equal(await page.evaluate(() => window.controllerAtRegister), 'activating')
      await page.waitForTimeout(200)
      assert.equal(loads.loads, 0, 'nothing happens before the worker is activated')
      site.release('activate')
      await activated(first)
      await page.waitForTimeout(2000)

      if (loads.loads) {
        await page.getByText(/^Paused: \d+ of \d+ answered\.$/).waitFor()
        const after = (await page.evaluate(readAll))['lingo-lite-loop.ko'].stores.runs
        assert.fail(`the page reloaded by itself ${loads.loads} time(s) on the first install. The lesson is paused; the saved run is ${isDeepStrictEqual(after, runs) ? 'unchanged' : 'different'}`)
      }
      assert.equal(await chosen.count(), 1, 'the unchecked answer is still chosen')
      assert.equal(firstLoads.loads, 0, 'the page that installed the worker stays too')
      return w.problems
    } finally {
      site.releaseAll()
      await w.close()
    }
  },

  /** A real update, to a build with other code: an open page restarts in it by itself, once. */
  updateReloadsPage: (engine) => updateReloads(engine),

  /** The same when the new worker claims pages late: activation alone already gives it this one, so it answers for the update. */
  lateClaimReloadsPage: (engine) => updateReloads(engine, true),

  /** With the private test packs: download each, switch to it, and back to Korean. */
  async testPacks(engine) {
    const w = await open(engine, 'packs')
    try {
      const page = await w.page()
      await page.goto(w.base + '?start')
      await home(page)
      for (const name of ['Lab test pack', 'Mock test pack']) {
        await page.locator('.language-button').click()
        await page.getByRole('button', { name: new RegExp(`Download ${name}`) }).click()
        await button(page, `Switch to ${name}`).click()
        await button(page, `Language, ${name}`).waitFor()
      }
      await page.locator('.language-button').click()
      await button(page, 'Switch to Korean').click()
      await button(page, 'Language, Korean').waitFor()
      const names = Object.keys(await page.evaluate(readAll))
      assert.ok(names.includes('lingo-lite-manual.pack.lab') && !names.some((n) => n.startsWith('lingo-lite-preview')), names.join())
      return w.problems
    } finally { await w.close() }
  },
}

/** Every build has the whole learning loop and no leftovers of the test fixture or the private preview. */
function contents() {
  const code = (dir) => readdirSync(`${dir}/assets`).filter((f) => /\.(js|css)$/.test(f)).map((f) => readFileSync(`${dir}/assets/${f}`, 'utf8')).join('\n')
  for (const dir of Object.values(DIRS)) {
    const manifest = JSON.parse(readFileSync(`${dir}/manifest.webmanifest`, 'utf8'))
    assert.deepEqual([manifest.name, manifest.short_name], ['Lingo Lite', 'Lingo Lite'], dir)
    assert.doesNotMatch(code(dir), /Disposable R12 fixture|isolated disposable browser session|lingo-r12-fixture|only runs on a private address/, dir)
    // Another language is only ever downloaded: no build saves one with the app.
    assert.doesNotMatch(readFileSync(`${dir}/sw.js`, 'utf8'), /packs\/(lab|mock)/, dir)
  }
  const text = code(DIRS.app) + readFileSync(`${DIRS.app}/sw.js`, 'utf8')
  // Every lesson by its first question, since an id such as "directions" is a word other screens use too.
  for (const marker of ['Now choose your answer', ...PATH.map((l) => l.forms[0].checks[0].scene), 'Continue to the new path', 'lingo-lite-loop', 'greet-and-ask', 'path-credit', 'assets/Loop-', 'quiet-button',
    'assets/QuietButton-', 'reference-notice', 'assets/ReferenceNotice-', 'data-reference-covered', 'lingo-lite.reference', 'language-button', 'assets/recovery-', 'path-reviews', 'calendar-table', 'Choose a language',
    'Streak frozen']) assert.ok(text.includes(marker), `dist lacks ${marker}`)
  assert.ok(!existsSync(`${DIRS.app}/packs`), 'a release has no packs folder')
  assert.doesNotMatch(text, /Lab test pack|Mock test pack|packs\/lab\/|packs\/mock\/|LAB·/, 'Korean is the only language')
  assert.ok(code(DIRS.packs).includes('packs/lab/manifest.json'), 'the test build does list the Lab pack, so its absence above means something')
}

const from = Date.now()
contents()
console.log('ok   contents')
const jobs = engines.flatMap((engine) => Object.keys(scenarios).filter((s) => !wanted.length || wanted.includes(s)).map((s) => [engine, s]))
assert.ok(jobs.length, 'no such scenario')
let failed = 0
const total = jobs.length
await Promise.all(Array.from({ length: 4 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const [engine, name] = job
    const began = Date.now()
    try {
      assert.deepEqual(await scenarios[name](engine), [], 'page errors')
      console.log(`ok   ${engine} ${name} (${((Date.now() - began) / 1000).toFixed(1)}s)`)
    } catch (err) {
      failed++
      console.log(`FAIL ${engine} ${name}\n${err.stack}`)
    }
  }
}))
console.log(`${total - failed} of ${total} passed in ${((Date.now() - from) / 1000).toFixed(0)}s`)
process.exit(failed ? 1 : 0)
