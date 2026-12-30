// R01A / M17: can any shipped copy of the app write or recreate legacy learning history behind the candidate fence
// (scripts/fence-proof.mjs)? Runs the real old builds (scripts/legacy-shells.mjs) from the learner's entry point.
//
//   node scripts/fence-browser.mjs <chromium|webkit> [scenario ...]
//
// Disposable only: every profile is a new temp directory, every row is synthetic, and the server is loopback.
// Playwright's WebKit is not iOS Safari: a pass here says nothing about an iPhone or the installed PWA.
import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join } from 'node:path'
import * as playwright from 'playwright'
import { dexieAttempts, killBrowser, openTabs, pressEverything, watchWrites } from './fence-browser-process.mjs'
import { installFence } from './fence-proof.mjs'
import { distOf, shells, shellsDir } from './legacy-shells.mjs'

const [engine, ...only] = process.argv.slice(2)
assert.ok(['chromium', 'webkit'].includes(engine), 'usage: node scripts/fence-browser.mjs <chromium|webkit> [scenario ...]')
const shell = (name) => shells.find((s) => s.name === name)
for (const s of shells) assert.ok(existsSync(join(distOf(s), 'index.html')), `run node scripts/legacy-shells.mjs first (${s.name})`)
/** The Dexie that v1.0.0 was built with, from its own lockfile. */
const dexieSource = readFileSync(join(shellsDir, 'v1.0.0/node_modules/dexie/dist/dexie.min.js'), 'utf8')

const KNOWN = ['lingo-lite', 'lingo-lite.pack.lab', 'lingo-lite.pack.fr', 'lingo-lite.pack.fr-test', 'korean-made-easy']
const EMPTY = { version: 1_000_000, stores: {} }
const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

/** One origin whose served build can be swapped, overridden by path, or switched off. */
async function serve(dir) {
  const state = { dir, off: false, overrides: {} }
  const server = createServer((req, res) => {
    if (state.off) return req.socket.destroy()
    const url = decodeURIComponent(new URL(req.url, 'http://x').pathname)
    let path = join(state.dir, url)
    if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html')
    const override = state.overrides[url === '/' ? '/index.html' : url]
    if (override === undefined && !existsSync(path)) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' }).end(override ?? readFileSync(path))
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  return Object.assign(state, {
    base: `http://127.0.0.1:${server.address().port}/`,
    close: () => { server.closeAllConnections(); server.close() },
  })
}

/** A throwaway browser on one origin, with the actions a learner takes in an old shell. */
async function world(name) {
  const s = shell(name)
  const site = await serve(distOf(s))
  const profile = mkdtempSync(join(tmpdir(), 'lingo-fence-'))
  const w = { shell: s, site, base: site.base }
  w.start = async () => {
    w.outside = []
    w.context = await playwright[engine].launchPersistentContext(profile, { viewport: { width: 390, height: 844 } })
    await w.context.addInitScript(watchWrites)
    w.context.on('request', (r) => { if (r.url().startsWith('http') && !r.url().startsWith(site.base)) w.outside.push(r.url()) })
  }
  w.restart = async () => {
    await w.context.close()
    await w.start()
  }
  w.kill = async () => {
    const closed = new Promise((resolve) => w.context.once('close', resolve))
    killBrowser(profile)
    await closed
    await w.start()
  }
  w.close = async () => {
    await w.context.close().catch(() => {})
    site.close()
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    assert.deepEqual(w.outside, [], 'no request left the loopback server')
  }
  /** Opens the app as a learner does: from the address, through the landing page when the shell shows it. */
  w.enter = async () => {
    const page = await w.context.newPage()
    page.setDefaultTimeout(15_000)
    await page.goto(site.base)
    const start = page.getByRole('link', { name: 'Start learning', exact: true })
    await page.locator('.home-hero h1').or(start).first().waitFor()
    if (await start.count()) await start.first().click()
    await page.locator('.home-hero h1').waitFor()
    return page
  }
  /** Into a Learn session, up to the first question that would record an answer. */
  w.study = async (page) => {
    await page.getByRole('button', { name: /^Continue · learn/ }).click()
    const next = page.getByRole('button', { name: 'Next', exact: true })
    const option = page.locator('.options button').first()
    for (let i = 0; i < 5; i++) {
      await next.or(option).first().waitFor()
      if (await option.count()) break
      await next.click()
    }
    await option.waitFor()
  }
  w.tab = (page, label) => page.locator('nav.tabs').getByRole('button', { name: label, exact: true }).click()
  /** A same-origin page that runs no app code: an image that every old build ships and precaches. */
  w.bare = async () => {
    const page = await w.context.newPage()
    await page.goto(site.base + 'apple-touch-icon.png')
    assert.equal(await page.locator('#root').count(), 0, 'the bare page runs no app code')
    return page
  }
  w.fencePage = async () => {
    const page = await w.bare()
    await page.evaluate(`(${installFence})()`)
    return page
  }
  w.fence = async (options) => {
    const page = await w.fencePage()
    const result = await page.evaluate((o) => window.lingoFence.run(o), options)
    await page.close()
    return result
  }
  w.inPage = async (fn, arg) => {
    const page = await w.bare()
    try {
      return await page.evaluate(fn, arg)
    } finally {
      await page.close()
    }
  }
  /** Every IndexedDB database on the origin: version, stores and rows. Read directly, not through any shell. */
  w.dump = () => w.inPage(async () => {
    const done = (r) => new Promise((resolve, reject) => { r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    const out = {}
    for (const { name } of await indexedDB.databases()) {
      const db = await done(indexedDB.open(name))
      out[name] = { version: db.version, stores: {} }
      for (const s of db.objectStoreNames) out[name].stores[s] = await done(db.transaction(s).objectStore(s).getAll())
      db.close()
    }
    return out
  })
  w.put = (name, seed) => w.inPage(async ([name, seed]) => {
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open(name); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    const tx = db.transaction(Object.keys(seed), 'readwrite')
    for (const [s, rows] of Object.entries(seed)) for (const row of rows) tx.objectStore(s).put(row)
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onabort = () => reject(tx.error) })
    db.close()
  }, [name, seed])
  /** The epoch's own state, as a fresh reader sees it. */
  w.ready = async () => (await w.dump())['lingo-lite-loop']?.stores.transition[0]?.ready ?? false
  /** Whether this browser cached the shell for offline use; waits for its service worker. */
  w.cached = (page) => page.evaluate(async () => {
    if (!navigator.serviceWorker) return false
    for (let i = 0; i < 160; i++) {
      if ((await navigator.serviceWorker.getRegistration())?.active?.state === 'activated') return true
      await new Promise((r) => setTimeout(r, 250))
    }
    return false
  })
  await w.start()
  return w
}

const count = (db, store) => db?.stores[store]?.length ?? 0
const learning = (db) => ['introductions', 'cards', 'answers', 'sessions'].reduce((n, s) => n + count(db, s), 0)
const text = async (page) => JSON.stringify((await page.locator('body').innerText()).trim().replace(/\s+/g, ' ').slice(0, 40))

const DAY = 86_400_000
/** Rows for every legacy store at schema 8, so deletion is checked on all of them. */
const seed = (now) => ({
  settings: [{ id: 'settings', hangulFirst: true, echo: true }],
  focus: [{ expressionId: 'thank-you', at: now - DAY }],
  ignored: [{ expressionId: 'beer', at: now - 2 * DAY }],
  introductions: [{ expressionId: 'hello', at: now - DAY }],
  cards: [{ key: 'hello:speak', expressionId: 'hello', direction: 'speak', due: now, stability: 1, difficulty: 5, scheduledDays: 1, learningSteps: 0, reps: 1, lapses: 0, state: 2 }],
  answers: [{ id: 1, at: now - DAY, sessionId: 's', expressionId: 'hello', kind: 'speak', correct: true, grade: 'good' }],
  sessions: [{ id: 's', type: 'review', startedAt: now - DAY, endedAt: now - DAY + 9, practiceMs: 9, lastInputAt: now - DAY }],
  stars: [{ topic: 'greetings', stars: 1 }],
  foundations: [{ id: 'greetings' }],
  conversationCards: [{ conversationId: 'ko-take-taxi', due: now, stability: 1, difficulty: 5, scheduledDays: 1, learningSteps: 0, reps: 1, lapses: 0, state: 2 }],
  conversationRuns: [{ id: 1, conversationId: 'ko-take-taxi', sessionId: 's', mode: 'free', startedAt: 1, endedAt: 2, missed: 0, textShown: false, repairs: 0 }],
})
const kept = (db) => Object.fromEntries(['settings', 'focus', 'ignored'].map((s) => [s, db?.stores[s] ?? []]))

/** New-epoch progress written after Ready; it must survive everything the old shells do afterwards (F12). */
const NEW_RUN = { runs: [{ id: 'new-epoch-run', at: 1 }] }
async function startNewEpoch(w) {
  await w.put('lingo-lite-loop.ko', NEW_RUN)
  const all = await w.dump()
  const mine = Object.fromEntries(Object.entries(all).filter(([n]) => n.startsWith('lingo-lite-loop')))
  return async (why) => {
    const now = await w.dump()
    for (const name of KNOWN) assert.deepEqual(now[name], EMPTY, `${w.shell.name}: ${name} changed (${why})`)
    assert.deepEqual(Object.fromEntries(Object.entries(now).filter(([n]) => n.startsWith('lingo-lite-loop'))), mine, `new-epoch data changed (${why})`)
    assert.deepEqual(now['lingo-lite-loop.ko'].stores.runs, NEW_RUN.runs)
  }
}

const main = shells.filter((s) => !s.script)
const scenarios = {
  // F1. Two naive fences must be caught failing, or this harness proves nothing.
  async controls() {
    const out = {}
    for (const kind of ['version bump', 'stores deleted']) {
      const w = await world('v1.0.0')
      try {
        const lesson = await w.enter()
        await w.study(lesson)
        await w.inPage((kind) => new Promise((resolve, reject) => {
          const r = indexedDB.open('lingo-lite', 1_000_000)
          r.onupgradeneeded = () => {
            if (kind === 'stores deleted') for (const s of ['introductions', 'cards', 'answers', 'sessions', 'stars', 'foundations', 'conversationCards', 'conversationRuns']) r.result.deleteObjectStore(s)
          }
          r.onsuccess = () => { r.result.close(); resolve() }
          r.onerror = () => reject(r.error)
        }), kind)
        const before = (await w.dump())['lingo-lite']
        await lesson.locator('.options button').first().click()
        await lesson.waitForTimeout(500)
        await (await w.enter()).waitForTimeout(500)
        const after = (await w.dump())['lingo-lite']
        assert.ok(count(after, 'answers') > count(before, 'answers'), `${kind}: the old shell should have written an answer`)
        if (kind === 'stores deleted') assert.ok(!before.stores.answers && after.stores.answers && after.version > 1_000_000, 'the old shell should have recreated its stores')
        out[kind] = `NOT a fence: the old shell wrote ${count(after, 'answers')} answer; version ${before.version} -> ${after.version}`
      } finally {
        await w.close()
      }
    }
    return out
  },

  // F3. The shipped Dexie writes to every legacy name without pause while the fence runs.
  async racing() {
    const w = await world('v1.0.0')
    try {
      const writer = await w.bare()
      await writer.evaluate(dexieSource)
      await writer.evaluate((names) => {
        window.race = { landed: 0, refused: 0 }
        for (const name of names) {
          const db = new Dexie(name)
          db.version(8).stores({ answers: '++id, at', focus: 'expressionId, at' })
          ;(async () => {
            for (;;) {
              await db.table('answers').bulkPut([{ at: Date.now() }, { at: Date.now() }]).then(() => window.race.landed++, () => window.race.refused++)
              await new Promise((r) => setTimeout(r, Math.random() * 4))
            }
          })()
        }
      }, KNOWN)
      await writer.waitForFunction(() => window.race.landed > 50)
      const result = await w.fence()
      assert.equal(result.ready, true, JSON.stringify(result))
      const at = await writer.evaluate(() => ({ ...window.race }))
      await writer.waitForFunction((n) => window.race.refused > n + 50, at.refused)
      const after = await writer.evaluate(() => ({ ...window.race }))
      assert.equal(after.landed, at.landed, 'no write landed after Ready')
      const all = await w.dump()
      for (const name of KNOWN) assert.deepEqual(all[name], EMPTY, name)
      return { landedBeforeReady: at.landed, landedAfterReady: after.landed - at.landed, refused: after.refused }
    } finally {
      await w.close()
    }
  },

  // F6. The shipped Dexie, used directly: declared at schema 8, unversioned, and opened before the fence.
  async dexie() {
    const w = await world('v1.0.0')
    try {
      const page = await w.bare()
      await page.evaluate(dexieSource)
      const control = await dexieAttempts(page, KNOWN)
      assert.equal(control.refused.length, 0, `before the fence every attempt lands: ${control.refused}`)
      // A job queued before the fence, on a connection opened before it.
      await page.evaluate(() => {
        const db = new Dexie('lingo-lite')
        db.version(8).stores({ answers: '++id, at' })
        window.delayed = db.open().then(() => new Promise((resolve) => { window.fire = () => resolve(db.table('answers').bulkPut([{ at: 1 }]).then(() => 'landed', (e) => e.name)) }))
      })
      await page.waitForFunction(() => window.fire)
      assert.equal((await w.fence()).ready, true)
      const same = await startNewEpoch(w)
      const delayed = await page.evaluate(() => { window.fire(); return window.delayed })
      assert.notEqual(delayed, 'landed')
      const after = await dexieAttempts(page, KNOWN)
      assert.deepEqual(after.landed, [])
      await same('direct Dexie')
      return { control: `${control.landed.length} landed before`, after: `${after.refused.length} refused after (${[...new Set(after.refused)]})`, delayed }
    } finally {
      await w.close()
    }
  },

  // F7. A Lab pack studied in the private build, a pack no build lists, and names that never existed.
  async dormant() {
    const w = await world('v1.0.0-lab')
    const out = {}
    try {
      const page = await w.enter()
      await w.tab(page, 'Settings')
      await page.getByRole('button', { name: 'Download Lab test pack' }).click()
      await page.getByRole('button', { name: 'Use Lab test pack' }).click({ timeout: 40_000 })
      await page.locator('.home-hero h1').waitFor()
      await w.study(page)
      await page.locator('.options button').first().click()
      await page.waitForTimeout(400)
      const unlisted = await w.bare()
      await unlisted.evaluate(dexieSource)
      await dexieAttempts(unlisted, ['lingo-lite.pack.unlisted'])
      await unlisted.close()
      const before = await w.dump()
      assert.ok(count(before['lingo-lite.pack.lab'], 'answers') > 0, 'the Lab pack was studied')
      assert.ok(learning(before['lingo-lite.pack.unlisted']) > 0)
      assert.equal(before['lingo-lite.pack.fr'], undefined)
      const result = await w.fence()
      assert.equal(result.ready, true, JSON.stringify(result))
      assert.ok(result.fenced.includes('lingo-lite.pack.unlisted'), 'found by listing the databases')
      const same = await startNewEpoch(w)
      await page.goto(w.base)
      await page.waitForTimeout(1200)
      assert.deepEqual((await w.dump())['lingo-lite.pack.unlisted'], EMPTY)
      await same('Lab shell reopened in the Lab pack')
      out.studied = `Lab pack had ${count(before['lingo-lite.pack.lab'], 'answers')} answer; fenced ${result.fenced.length} names`
      out.reopened = await text(page)
    } finally {
      await w.close()
    }
    // The Lab database never existed on this device; the fence goes up first and the Lab build arrives later.
    const later = await world('v1.0.0')
    try {
      await (await later.enter()).close()
      assert.equal((await later.dump())['lingo-lite.pack.lab'], undefined)
      assert.equal((await later.fence()).ready, true)
      const same = await startNewEpoch(later)
      await later.inPage(async () => {
        for (const r of (await navigator.serviceWorker?.getRegistrations()) ?? []) await r.unregister()
        for (const c of await caches.keys()) await caches.delete(c)
      })
      later.site.dir = distOf(shell('v1.0.0-lab'))
      const page = await later.context.newPage()
      await page.goto(later.base)
      await page.waitForFunction(() => window.writes.opened.includes('lingo-lite.pack.lab'), null, { timeout: 10_000 })
      await page.waitForTimeout(800)
      await same('Lab build arriving after the fence')
      out.neverExisted = 'the Lab build opened the fenced name and created nothing'
    } finally {
      await later.close()
    }
    return out
  },

  // F8. Settings, Focus and Ignored survive exactly, including a pin pressed in an old tab after the copy was taken.
  async protected() {
    const w = await world('v1.0.0')
    try {
      const old = await w.enter()
      assert.ok(await w.cached(old), 'the shell finished caching itself')
      await w.put('lingo-lite', seed(Date.now()))
      await old.reload()
      await w.tab(old, 'Phrasebook')
      await old.locator('.focus-pin').first().waitFor()
      const outsideIdb = () => w.inPage(async () => {
        const names = {}
        for (const n of (await caches.keys()).sort()) names[n] = (await (await caches.open(n)).keys()).map((r) => r.url).sort()
        return { local: Object.entries(localStorage).sort(), names }
      })
      await w.inPage(async () => {
        localStorage.setItem('echo-lab.on', 'true')
        localStorage.setItem('lingo-lite.packs', '{"lab":{"state":"failed","error":"x"}}')
        await (await caches.open('lingo-lite-pack-lab-1')).put('/packs/lab/1/content.json', new Response('{}'))
      })
      const outsideBefore = await outsideIdb()
      const before = (await w.dump())['lingo-lite']
      for (const [s, rows] of Object.entries(before.stores)) assert.ok(rows.length > 0, `${s} has rows to delete or keep`)
      const page = await w.fencePage()
      let presses = 0
      await page.exposeFunction('pressPin', async (name) => {
        if (name !== 'lingo-lite' || presses++) return
        await old.locator('.focus-pin:not(.on)').first().click()
        await old.waitForTimeout(400)
      })
      const result = await page.evaluate(() => window.lingoFence.run({ afterCopy: window.pressPin }))
      assert.deepEqual([result.ready, result.recopied], [true, 1], 'the stale copy was noticed and redone')
      const after = await w.dump()
      const copy = kept(after['lingo-lite-loop.ko'])
      assert.deepEqual(copy.settings, before.stores.settings)
      assert.deepEqual(copy.ignored, before.stores.ignored)
      assert.equal(copy.focus.length, before.stores.focus.length + 1, 'the late pin is kept')
      for (const row of before.stores.focus) assert.ok(copy.focus.some((r) => JSON.stringify(r) === JSON.stringify(row)))
      assert.deepEqual(after['lingo-lite'], EMPTY)
      assert.deepEqual(await outsideIdb(), outsideBefore, 'localStorage and every cache are as they were')
      return { deletedStores: Object.keys(before.stores).length, kept: Object.entries(copy).map(([s, r]) => `${s} ${r.length}`).join(', '), caches: Object.entries(outsideBefore.names).map(([n, u]) => `${n.replace(w.base, '/')}: ${u.length}`), recopied: result.recopied }
    } finally {
      await w.close()
    }
  },

  // F9. The browser is killed at each step in turn, each time resuming from what the last kill left behind.
  async interrupted() {
    const w = await world('v1.0.0-lab')
    try {
      await (await w.enter()).close()
      const now = Date.now()
      await w.put('lingo-lite', seed(now))
      await w.put('lingo-lite.pack.lab', { ...seed(now), focus: [{ expressionId: 'lab-only', at: 5 }] })
      const before = await w.dump()
      const points = ['acknowledged', 'copied:lingo-lite', 'mid-delete:lingo-lite', 'fenced:lingo-lite', 'copied:lingo-lite.pack.lab', 'mid-delete:lingo-lite.pack.lab', 'fenced:lingo-lite.pack.lab', 'copied:korean-made-easy', 'fenced:korean-made-easy', 'before-ready']
      const seen = []
      for (const point of points) {
        const page = await w.fencePage()
        const reached = page.waitForEvent('console', { predicate: (m) => m.text() === `fence:${point}`, timeout: 15_000 })
        page.evaluate((pauseAt) => { window.lingoFence.run({ pauseAt }) }, point).catch(() => {})
        await reached
        await w.kill()
        const state = await w.dump()
        assert.equal(state['lingo-lite-loop'].stores.transition[0].ready, false, `${point}: not Ready`)
        // A killed deletion leaves the database whole; a finished one leaves it empty. Never anything between.
        const at = points.indexOf(point)
        for (const [name, fencedAt] of [['lingo-lite', 3], ['lingo-lite.pack.lab', 6]]) {
          assert.deepEqual(state[name], at >= fencedAt ? EMPTY : before[name], `${name} after a kill at ${point}`)
        }
        seen.push(point)
      }
      const result = await w.fence()
      assert.equal(result.ready, true, JSON.stringify(result))
      const same = await startNewEpoch(w)
      const after = await w.dump()
      assert.deepEqual(kept(after['lingo-lite-loop.ko']), kept(before['lingo-lite']))
      assert.deepEqual(kept(after['lingo-lite-loop.lab']), kept(before['lingo-lite.pack.lab']))
      // Running it again, also after a kill and in two tabs at once, clears nothing.
      await w.kill()
      const again = await Promise.all([w.fence(), w.fence()])
      assert.ok(again.every((r) => r.already))
      await same('run again after Ready')
      return { killedAt: seen, then: 'completed; protected rows exact; later runs changed nothing' }
    } finally {
      await w.close()
    }
  },

  // F10. A connection that ignores the request to close.
  async blocked() {
    const w = await world('v1.0.0')
    try {
      await (await w.enter()).close()
      await w.put('lingo-lite', seed(Date.now()))
      const before = (await w.dump())['lingo-lite']
      const holder = await w.bare()
      await holder.evaluate(() => new Promise((resolve) => { const r = indexedDB.open('lingo-lite'); r.onsuccess = () => { window.held = r.result; resolve() } }))
      const first = await w.fence()
      assert.deepEqual(first, { ready: false, blocked: 'lingo-lite' })
      await holder.evaluate(() => window.held.close())
      assert.equal(await w.ready(), false)
      const held = (await w.dump())['lingo-lite']
      // The refused request may complete once the holder lets go; either way it is all or nothing.
      assert.ok([JSON.stringify(before), JSON.stringify(EMPTY)].includes(JSON.stringify(held)))
      const retry = await w.fence()
      assert.equal(retry.ready, true, JSON.stringify(retry))
      const after = await w.dump()
      assert.deepEqual(after['lingo-lite'], EMPTY)
      assert.deepEqual(kept(after['lingo-lite-loop.ko']), kept(before))
      return { first, retry: 'ready' }
    } finally {
      await w.close()
    }
  },
}

for (const s of main) {
  // F2, F4, F12. Tabs open mid-lesson, on Settings, on Reset and on the Phrasebook while the fence runs; then reopened.
  scenarios[`tabs:${s.name}`] = async () => {
    const w = await world(s.name)
    try {
      const tabs = await openTabs(w)
      const before = (await w.dump())[s.db]
      assert.ok(learning(before) > 0, 'the old shell wrote learning history before the fence')
      assert.ok((await tabs.lesson.evaluate(() => window.writes.landed)) > 0)
      const result = await w.fence()
      assert.equal(result.ready, true, JSON.stringify(result))
      const same = await startNewEpoch(w)
      const landed = async () => Object.fromEntries(await Promise.all(Object.entries(tabs).map(async ([k, p]) => [k, await p.evaluate(() => window.writes.landed)])))
      const start = await landed()
      const pressed = await pressEverything(tabs)
      assert.deepEqual(await landed(), start, 'no write landed from any old tab')
      const refused = (await Promise.all(Object.values(tabs).map((p) => p.evaluate(() => window.writes.refused)))).flat()
      assert.ok(refused.length > 0, `no old tab even tried to write (${pressed})`)
      await same('open old tabs')
      const reopened = {}
      for (const how of ['reload', 'restart']) {
        if (how === 'restart') await w.restart()
        const page = how === 'reload' ? tabs.lesson : await w.context.newPage()
        await page.goto(w.base)
        await page.waitForTimeout(1200)
        assert.equal(await page.evaluate(() => window.writes.landed), 0)
        reopened[how] = await text(page)
        await same(how)
      }
      return { schema: s.schema, pressed: pressed.join(', '), refused: `${refused.length} (${[...new Set(refused)]})`, reopened }
    } finally {
      await w.close()
    }
  }

  // F5, F11. The shell's own service worker serves it with the server off; then the server returns with a newer build.
  scenarios[`offline:${s.name}`] = async () => {
    const w = await world(s.name)
    try {
      const page = await w.enter()
      if (!(await w.cached(page))) return { unproven: 'no service worker became active in this engine' }
      await w.study(page)
      await w.restart()
      w.site.off = true
      const stale = await w.enter()
      const control = await text(stale)
      await stale.close()
      w.site.off = false
      const result = await w.fence()
      assert.equal(result.ready, true, JSON.stringify(result))
      const same = await startNewEpoch(w)
      w.site.off = true
      await w.restart()
      const offline = await w.context.newPage()
      await offline.goto(w.base)
      await offline.waitForTimeout(1200)
      assert.ok(await offline.locator('#root').count(), 'the cached shell itself was served')
      assert.ok((await offline.evaluate(() => window.writes.opened)).includes(s.db), 'the cached shell ran and opened its database')
      assert.equal(await offline.evaluate(() => window.writes.landed), 0)
      const fenced = await text(offline)
      await same('stale offline shell')
      // As configured since the landing page (injectRegister: false), the worker has no skipWaiting: a newer build
      // installs but waits, through reloads, until every copy of the app is closed.
      publishNewer(w, { takeover: false })
      await offline.goto(w.base)
      await offline.waitForFunction(async () => !!(await navigator.serviceWorker.getRegistration())?.waiting, null, { timeout: 45_000, polling: 500 })
      await offline.reload()
      await offline.waitForTimeout(800)
      assert.equal(await offline.locator('#newer').count(), 0, 'documents a limit: a reload alone keeps the old shell')
      await same('newer build waiting')
      // Which kind of close lets it in is the engine's choice, so it is measured: quit and relaunch, then closing every
      // tab while the browser keeps running.
      const tried = []
      let newer = false
      // The hand-over after the last tab closes takes the engine a varying time, so each try leaves it longer.
      for (const how of ['relaunch', 'relaunch', 'close tabs 2 s', 'close tabs 5 s', 'close tabs 15 s', 'close tabs 40 s']) {
        if (how === 'relaunch') await w.restart()
        else {
          const idle = await w.context.newPage()
          for (const p of w.context.pages()) if (p !== idle) await p.close()
          await idle.waitForTimeout(Number(/\d+/.exec(how)[0]) * 1000)
        }
        const reopened = await w.context.newPage()
        await reopened.goto(w.base)
        await reopened.waitForTimeout(1200)
        newer = (await reopened.locator('#newer').count()) > 0
        tried.push(`${how}: ${newer ? 'newer' : 'old'}`)
        await same(`reopened by ${how}`)
        if (newer) break
      }
      assert.ok(newer, `the waiting build never loaded (${tried})`)
      return { offlineBeforeFence: control, offlineAfterFence: fenced, newerBuild: `reload: old; ${tried.join('; ')}` }
    } finally {
      await w.close()
    }
  }

  // F11. A newer build whose worker takes over at once replaces a stuck old shell with nothing closed (R12 needs this).
  scenarios[`takeover:${s.name}`] = async () => {
    const w = await world(s.name)
    try {
      const page = await w.enter()
      if (!(await w.cached(page))) return { unproven: 'no service worker became active in this engine' }
      await w.restart()
      assert.equal((await w.fence()).ready, true)
      const same = await startNewEpoch(w)
      const stuck = await w.context.newPage()
      await stuck.goto(w.base)
      await stuck.waitForTimeout(800)
      const before = await text(stuck)
      publishNewer(w, { takeover: true })
      let loads = 0
      for (; loads < 20 && !(await stuck.locator('#newer').count()); loads++) {
        await stuck.goto(w.base).catch(() => {})
        await stuck.waitForTimeout(1500)
      }
      assert.ok(await stuck.locator('#newer').count(), 'the newer build never replaced the open old shell')
      await same('newer build took over')
      return { stuckScreen: before, replacedAfterLoads: loads }
    } finally {
      await w.close()
    }
  }
}

/** Serves a newer build: v1.0.0's real Workbox worker with a changed index.html, so it updates as it would live. */
function publishNewer(w, { takeover }) {
  const dir = distOf(shell('v1.0.0'))
  const worker = readFileSync(join(dir, 'sw.js'), 'utf8').replace(/(url:"index\.html",revision:")[0-9a-f]{32}/, `$1${'0'.repeat(32)}`)
  assert.ok(worker.includes('0'.repeat(32)))
  assert.ok(worker.includes('"use strict";importScripts('))
  w.site.dir = dir
  w.site.overrides = {
    '/index.html': '<!doctype html><title>newer</title><h1 id="newer">Newer build</h1>',
    // What the PWA plugin adds when skipWaiting and clientsClaim are on.
    '/sw.js': takeover ? worker.replace('"use strict";', '"use strict";self.skipWaiting(),e.clientsClaim(),') : worker,
  }
  w.site.off = false
}

const queue = Object.entries(scenarios).filter(([name]) => !only.length || only.some((o) => name === o || name.startsWith(`${o}:`)))
assert.ok(queue.length, 'no such scenario')
const total = queue.length
const tally = { PASS: 0, UNPROVEN: 0, FAIL: 0 }
// Three browsers at a time.
await Promise.all([1, 2, 3].map(async () => {
  for (let next = queue.shift(); next; next = queue.shift()) {
    const [name, scenario] = next
    const started = Date.now()
    let verdict = 'PASS'
    let detail
    try {
      const evidence = await scenario()
      if (evidence.unproven) verdict = 'UNPROVEN'
      detail = JSON.stringify(evidence)
    } catch (err) {
      verdict = 'FAIL'
      detail = err.stack
    }
    tally[verdict]++
    console.log(`${verdict} ${engine} ${name} (${((Date.now() - started) / 1000).toFixed(1)} s) ${detail}`)
  }
}))
console.log(`${engine}: ${tally.PASS} passed, ${tally.UNPROVEN} unproven, ${tally.FAIL} failed of ${total}`)
process.exit(tally.PASS === total ? 0 : 1)
