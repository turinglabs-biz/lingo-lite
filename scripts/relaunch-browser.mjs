// What a release ships (npm run build, build:packs and build:recovery), as someone would open it. What it deletes, fences
// and survives is proved by scripts/r12-fixture-browser.mjs --frozen on the same source.
//   node scripts/relaunch-browser.mjs [chromium|webkit] [scenario…]
// Disposable only: throwaway profiles, invented rows, a loopback server. Not covered: a real iPhone or the installed app.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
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

/** `address`: a site that is only pretended. The caller answers its requests. */
async function open(engine, which, address) {
  const server = address ? null : await preview({ logLevel: 'error', build: { outDir: DIRS[which] }, preview: { port: 0, host: '127.0.0.1', open: false } })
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
