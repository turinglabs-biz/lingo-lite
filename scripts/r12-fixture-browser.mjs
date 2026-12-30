import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { tmpdir } from 'node:os'
import { extname, join, resolve, sep } from 'node:path'
import { dexieAttempts, killBrowser, openTabs, pressEverything, watchWrites } from './fence-browser-process.mjs'
import { chromium, webkit } from 'playwright'
import { distOf, shells, shellsDir } from './legacy-shells.mjs'
import { resetMatrix } from './r12-reset-matrix.mjs'
import { scenarios, watchPage } from './relaunch-scenarios.mjs'

const oldDir = distOf(shells.find((shell) => shell.name === 'v1.0.0-lab'))
const args = process.argv.slice(2)
const historicalMode = args.find((arg) => /^--historical(?:=[a-z0-9.-]+)?$/.test(arg))
// Suites that may run at once each get a build of their own.
const mode = args.includes('--reset') ? 'reset' : args.includes('--entry') ? 'entry' : args.some((arg) => arg.startsWith('--crash')) ? 'crash' : args.includes('--recovery') ? 'recovery-candidate'
  : historicalMode ? historicalMode.slice(2).replace('=', '-') : 'fixture'
// A run of one engine has builds of its own, so both engines can run at once.
const engineArgs = args.filter((arg) => ['chromium', 'webkit'].includes(arg))
const own = engineArgs.length === 1 ? `-${engineArgs[0]}` : ''
// --frozen tests the release source with the test packs (npm run build:packs) instead of a fixture build. Nothing
// is built for it but the recovery and later-update variants, which are the same source with another setting.
const frozen = args.includes('--frozen')
const candidate = resolve(frozen ? '.cache/release-packs-dist' : `.cache/r12-${mode}${historicalMode ? `-${process.pid}` : ''}${own}-dist`)
const dexieSource = readFileSync(join(shellsDir, 'v1.0.0/node_modules/dexie/dist/dexie.min.js'), 'utf8')
const types = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
  '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
}

let served = candidate
let offline = false
let historicalCandidate = false
const server = createServer((request, response) => {
  if (offline) return request.socket.destroy()
  const path = new URL(request.url, 'http://localhost').pathname
  if (path === '/welcome/r12-seed.html') return response.writeHead(200, { 'Content-Type': 'text/html' }).end('<!doctype html><title>Disposable R12 seed</title>')
  const root = path.startsWith('/packs/lab/') ? oldDir : served
  const requested = path === '/' ? 'index.html' : `.${path}`
  if (historicalCandidate && path === '/r12-candidate-entry.html') {
    return response.writeHead(200, { 'Content-Type': 'text/html', 'Cache-Control': 'no-cache' })
      .end(readFileSync(join(candidate, 'index.html')))
  }
  let file = resolve(root, requested)
  let allowedRoot = root
  if (historicalCandidate && path.startsWith('/assets/') && !existsSync(file)) {
    file = resolve(candidate, requested)
    allowedRoot = candidate
  }
  if (!file.startsWith(allowedRoot + sep) || !existsSync(file)) return response.writeHead(404).end()
  if (statSync(file).isDirectory()) file = join(file, 'index.html')
  if (!existsSync(file) || !statSync(file).isFile()) return response.writeHead(404).end()
  return response.writeHead(200, {
    'Content-Type': types[extname(file)] ?? 'application/octet-stream',
    'Cache-Control': 'no-cache',
  }).end(readFileSync(file))
})
await new Promise((ok, fail) => {
  server.once('error', fail)
  server.listen(0, '127.0.0.1', ok)
})
const port = server.address().port
const origin = `http://127.0.0.1:${port}`
const token = randomBytes(16).toString('hex')
const asset = '/apple-touch-icon.png'
const emptyFence = { version: 1_000_000, stores: {} }
const legacyStores = ['settings', 'focus', 'introductions', 'cards', 'answers', 'sessions', 'stars', 'ignored', 'conversationCards', 'conversationRuns', 'foundations']
const known = ['korean-made-easy', 'lingo-lite', 'lingo-lite.pack.lab', 'lingo-lite.pack.mock', 'lingo-lite.pack.fr', 'lingo-lite.pack.fr-test']
const installedLab = join(oldDir, 'packs/lab/manifest.json')
const lab = JSON.parse(readFileSync(installedLab, 'utf8'))
const audio = lab.files.find(({ path }) => path.startsWith('audio/')).path

function provision(key) {
  if (location.origin === 'null') return // a new tab's blank page, which has no storage
  sessionStorage.setItem('lingo-r12-fixture', key)
}

async function database(page, name) {
  return page.evaluate(async (name) => {
    if (!(await indexedDB.databases()).some((entry) => entry.name === name)) return null
    return new Promise((resolve, reject) => {
      const open = indexedDB.open(name)
      open.onerror = () => reject(open.error)
      open.onsuccess = async () => {
        const db = open.result
        const stores = {}
        for (const table of db.objectStoreNames) {
          stores[table] = await new Promise((resolve, reject) => {
            const request = db.transaction(table).objectStore(table).getAll()
            request.onsuccess = () => resolve(request.result)
            request.onerror = () => reject(request.error)
          })
        }
        db.close()
        resolve({ version: db.version, stores })
      }
    })
  }, name)
}

const journal = async (page) => (await database(page, 'lingo-lite-r12-transition'))?.stores.transition[0]

async function seed(page, names) {
  await page.evaluate(async ({ names, legacyStores }) => {
    for (const [index, name] of names.entries()) {
      await new Promise((resolve, reject) => {
        const open = indexedDB.open(name, name === 'korean-made-easy' ? 30 : 80)
        open.onupgradeneeded = () => {
          const stores = name === 'korean-made-easy' ? legacyStores.filter((table) => !['focus', 'ignored', 'conversationCards', 'conversationRuns', 'foundations'].includes(table)) : legacyStores
          for (const table of stores) {
            const keyPath = { introductions: 'expressionId', focus: 'expressionId', ignored: 'expressionId', cards: 'key', stars: 'topic', conversationCards: 'conversationId' }[table] ?? 'id'
            const row = { [keyPath]: `synthetic-${index}` }
            if (table === 'settings') Object.assign(row, { id: 'settings', hangulFirst: index !== 0, echo: false })
            if (table === 'focus') Object.assign(row, { expressionId: 'thanks', at: index })
            if (table === 'ignored') Object.assign(row, { expressionId: 'hello', at: index })
            open.result.createObjectStore(table, { keyPath, autoIncrement: ['answers', 'conversationRuns'].includes(table) }).put(row)
          }
        }
        open.onerror = () => reject(open.error)
        open.onsuccess = () => { open.result.close(); resolve() }
      })
    }
  }, { names, legacyStores })
}

async function assertPackAndEcho(page, before, echoAsset = '/echo-fixture') {
  const after = await page.evaluate(async (echoAsset) => ({
    keys: Object.fromEntries(['lingo-lite.started', 'lingo-lite.pack', 'lingo-lite.packs', 'lingo-lite.quiet', 'echo-lab.model', 'echo-lab.attempts'].map((key) => [key, localStorage.getItem(key)])),
    echo: await (await (await caches.open('echo')).match(echoAsset)).text(),
    pack: await Promise.all((await (await caches.open('lingo-lite-pack-lab-1')).keys()).map((request) => request.url)),
  }), echoAsset)
  if (before) assert.deepEqual(after, before)
  return after
}

async function upgrade(engine) {
  served = oldDir
  const profile = mkdtempSync(join(tmpdir(), 'lingo-r12-fixture-'))
  const ctx = await engine.launchPersistentContext(profile, { viewport: { width: 390, height: 844 } })
  try {
    const seedTab = await ctx.newPage()
    const starter = await ctx.newPage()
    await seedTab.goto(origin + '/welcome/r12-seed.html')
    const dormant = 'lingo-lite.pack.dormant'
    await seed(seedTab, ['korean-made-easy', dormant, 'lingo-lite-preview'])
    await starter.goto(origin + '/?start')
    await starter.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    await starter.evaluate(async () => {
      const deadline = Date.now() + 45_000
      while (Date.now() < deadline) {
        if ((await navigator.serviceWorker.getRegistration())?.active?.state === 'activated') return
        await new Promise((resolve) => setTimeout(resolve, 250))
      }
      throw new Error('Older service worker did not activate')
    })
    const old = await ctx.newPage()
    const oldNavigation = await old.goto(origin)
    assert.equal(await old.evaluate(() => !!navigator.serviceWorker.controller), true, JSON.stringify({
      fromWorker: oldNavigation.fromServiceWorker(),
      registrations: await old.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).map((reg) => [reg.scope, reg.active?.state])),
    }))
    await starter.close()
    console.log('  rebuilt v1.0.0 worker controls the old shell')
    // The real old shell creates the Korean stores, preserving the historical indexes.
    await old.getByRole('button', { name: 'Settings', exact: true }).click()
    await old.locator('#hangul-first').click()
    await old.locator('#hangul-first:checked').waitFor()
    await old.getByRole('button', { name: 'Phrasebook', exact: true }).click()
    await old.getByRole('button', { name: 'Ignore (never practise it)', exact: true }).first().click()
    await old.getByRole('button', { name: 'Ignored (tap to practise it again)', exact: true }).first().waitFor()
    const original = await database(old, 'lingo-lite')
    assert.ok(original.stores.ignored.length)
    await seedTab.evaluate(async (lab) => {
      const cache = await caches.open('lingo-lite-pack-lab-1')
      const base = '/packs/lab/1/'
      await cache.put(base + 'manifest.json', await fetch('/packs/lab/manifest.json'))
      for (const { path } of lab.files) await cache.add(base + path)
      await (await caches.open('echo')).put('/echo-fixture', new Response('synthetic echo asset'))
      localStorage.setItem('lingo-lite.pack', 'lab')
      localStorage.setItem('lingo-lite.packs', JSON.stringify({ lab: { state: 'ready', version: '1', bytes: 42 } }))
      localStorage.setItem('lingo-lite.quiet', '1')
      localStorage.setItem('echo-lab.model', '"native"')
      localStorage.setItem('echo-lab.attempts', '[{"id":"fixture-lab-result"}]')
      // Hold a non-Dexie connection open across the dormant pack upgrade.
      window.held = await new Promise((resolve) => {
        const open = indexedDB.open('lingo-lite.pack.dormant')
        open.onsuccess = () => resolve(open.result)
      })
    }, lab)
    const preserved = await assertPackAndEcho(seedTab)

    const oldWorker = await old.evaluateHandle(() => navigator.serviceWorker.controller)
    served = candidate
    await old.evaluate(() => navigator.serviceWorker.getRegistration().then((reg) => reg.update()))
    await old.waitForFunction((previous) => navigator.serviceWorker.controller !== previous, oldWorker, { timeout: 45_000 })
    await oldWorker.dispose()
    console.log('  candidate worker claimed a running v1.0.0 tab')

    // The release has no marked tabs: it runs in any tab and at any address.
    if (!frozen) {
      const refused = await ctx.newPage()
      await refused.goto(origin + '/?start#stats')
      await refused.getByText('This R12 build requires an isolated disposable browser session.').waitFor()
      assert.equal(await journal(refused), undefined)
    }

    const page = await ctx.newPage()
    await page.addInitScript(provision, token)
    await page.goto(origin + '/?start#stats')
    await page.getByRole('button', { name: 'Continue to the new path' }).waitFor()
    assert.equal(await page.getByRole('button', { name: 'Stats', exact: true }).count(), 0)
    await page.getByRole('button', { name: 'Open reference' }).click()
    await page.getByRole('heading', { name: 'Phrasebook' }).waitFor()
    await page.getByRole('button', { name: 'Help', exact: true }).click()
    await page.getByRole('dialog', { name: 'Help' }).waitFor()
    await page.getByRole('button', { name: 'Close', exact: true }).click()
    assert.deepEqual(await database(page, 'lingo-lite'), original)
    assert.equal(await journal(page), undefined)
    assert.equal(await database(page, 'lingo-lite-manual'), null)
    assert.deepEqual(await page.evaluate(async (path) => {
      const response = await fetch('/packs/lab/1/' + path, { headers: { Range: 'bytes=0-7' } })
      return [response.status, (await response.arrayBuffer()).byteLength]
    }, audio), [206, 8])

    offline = true
    await page.reload()
    await page.getByRole('button', { name: 'Continue to the new path' }).click()
    await page.getByRole('alert').filter({ hasText: 'Close older Lingo Lite tabs' }).waitFor()
    assert.equal((await journal(page)).ready, false)
    assert.equal((await journal(page)).acknowledged, true)
    assert.deepEqual(await database(page, 'lingo-lite'), emptyFence)
    await seedTab.evaluate(() => new Promise((resolve) => {
      const tx = window.held.transaction('focus', 'readwrite')
      tx.objectStore('focus').put({ expressionId: 'late-focus', at: 99 })
      tx.oncomplete = () => { window.held.close(); resolve() }
    }))
    // Queue a native open behind the abandoned upgrade so any late commit is observable.
    assert.equal((await database(page, dormant)).version, 80)
    assert.equal((await database(page, dormant)).stores.focus.at(-1).expressionId, 'thanks')
    const other = await ctx.newPage()
    await other.addInitScript(provision, token)
    await Promise.all([page.getByRole('button', { name: 'Retry' }).click(), other.goto(origin + '/?start#lesson/old-run')])
    for (const tab of [page, other]) await tab.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    for (const name of [...known, dormant]) assert.deepEqual(await database(page, name), emptyFence, name)
    const state = await journal(page)
    assert.equal(state.ready, true)
    assert.ok(state.groups.every((group) => group.fenced && !group.copy))
    assert.ok(state.groups.find((group) => group.name === 'lingo-lite').stores.includes('ignored'))
    const korean = (await database(page, 'lingo-lite-manual')).stores
    assert.deepEqual(korean.settings, original.stores.settings)
    assert.deepEqual(korean.focus, original.stores.focus)
    assert.ok(!('ignored' in korean) && korean.answers.length === 0)
    assert.equal((await database(page, 'lingo-lite-manual-pre-rename')).stores.settings[0].hangulFirst, false)
    assert.deepEqual((await database(page, 'lingo-lite-manual.pack.dormant')).stores.focus, [
      { expressionId: 'late-focus', at: 99 }, { expressionId: 'thanks', at: 1 },
    ])
    assert.ok((await database(page, 'lingo-lite-preview')).stores.ignored.length)
    await assertPackAndEcho(page, preserved)
    console.log('  offline notice, read-only reference, interrupted fence, concurrent retry and protected records')

    await other.getByRole('button', { name: /continue · learn/i }).click()
    await other.getByText('New Expression', { exact: true }).waitFor()
    const writeDeadline = Date.now() + 5_000
    let introduced = []
    while (Date.now() < writeDeadline && !introduced.length) {
      introduced = (await database(other, 'lingo-lite-manual.pack.lab')).stores.introductions
      if (!introduced.length) await new Promise((resolve) => setTimeout(resolve, 100))
    }
    assert.ok(introduced.length, 'manual introduction saved')
    assert.deepEqual(await database(other, 'lingo-lite.pack.lab'), emptyFence)
    assert.equal(await database(other, 'lingo-lite-loop.lab'), null)
    console.log('  downloaded Lab opens offline and its manual activity writes in its new home')


    const stale = await old.evaluate(async (source) => {
      // The exact Dexie runtime used by the rebuilt old shell, with its normal declared schema.
      const Dexie = new Function(source + '\n;return this.Dexie')()
      const db = new Dexie('lingo-lite')
      db.version(8).stores({ settings: 'id', focus: 'expressionId, at', answers: '++id' })
      await db.open()
      const results = await Promise.allSettled([
        db.settings.put({ id: 'settings', hangulFirst: false }),
        db.focus.put({ expressionId: 'late', at: 1 }),
        db.answers.add({ expressionId: 'late' }),
      ])
      db.close()
      return results.map((item) => item.status)
    }, dexieSource)
    assert.deepEqual(stale, ['rejected', 'rejected', 'rejected'])
    assert.deepEqual(await database(old, 'lingo-lite'), emptyFence)
    await page.evaluate(() => localStorage.removeItem('lingo-lite.pack'))
    await page.reload()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    await page.locator('#hangul-first:checked').waitFor()
    await page.locator('#hangul-first').click()
    await page.locator('#hangul-first:not(:checked)').waitFor()
    await page.getByRole('button', { name: 'Reset', exact: true }).waitFor()
    await page.getByRole('button', { name: 'Phrasebook', exact: true }).click()
    assert.equal(await page.locator('.ignore-toggle, .row.ignored').count(), 0)
    await page.getByRole('button', { name: /put in focus/i }).first().click()
    await page.getByRole('button', { name: /in focus.*take it out/i }).first().waitFor()
    const after = await database(page, 'lingo-lite-manual')
    assert.ok(after.stores.focus.length > korean.focus.length)
    await page.reload()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    assert.equal(await page.locator('#hangul-first').isChecked(), false)
    assert.deepEqual(await database(page, 'lingo-lite-manual'), after)
    assert.deepEqual(await journal(page), state)
    console.log('  stale Dexie writes refused; candidate Focus and Settings survive offline relaunch')
  } finally {
    await ctx.close()
    rmSync(profile, { recursive: true, force: true })
    offline = false
    served = candidate
  }
}

async function copyRaceAndCheckpoint(browser) {
  const ctx = await browser.newContext()
  try {
    const page = await ctx.newPage()
    await page.addInitScript(provision, token)
    await page.goto(origin + '/welcome/r12-seed.html')
    await seed(page, ['lingo-lite'])
    await page.goto(origin)
    const acknowledge = page.getByRole('button', { name: 'Continue to the new path' })
    await acknowledge.waitFor()

    await page.evaluate(async () => {
      const legacy = await new Promise((resolve) => {
        const open = indexedDB.open('lingo-lite')
        open.onsuccess = () => resolve(open.result)
      })
      const put = IDBObjectStore.prototype.put
      let wroteLate = false
      IDBObjectStore.prototype.put = function (row, ...args) {
        const request = put.call(this, row, ...args)
        if (this.name !== 'transition' || this.transaction.db.name !== 'lingo-lite-r12-transition') return request
        const group = row.groups.find((group) => group.name === 'lingo-lite')
        if (group.fenced && !row.ready) {
          this.transaction.abort() // Simulate losing the checkpoint after the native fence commits.
        } else if (group.copy && !wroteLate) {
          wroteLate = true
          const tx = legacy.transaction('focus', 'readwrite')
          tx.objectStore('focus').put({ expressionId: 'wrote-after-copy', at: 77 })
          let written = false
          tx.oncomplete = () => { written = true }
          legacy.close()
          // Keep the journal transaction alive until this old write lands, before the candidate can start fencing.
          const deadline = Date.now() + 5000
          const keepAlive = () => {
            if (written) return
            if (Date.now() >= deadline) return this.transaction.abort()
            this.get(row.epoch).onsuccess = keepAlive
          }
          request.addEventListener('success', keepAlive)
        }
        return request
      }
    })
    await acknowledge.click()
    await page.getByRole('alert').filter({ hasText: 'Storage transaction aborted' }).waitFor()
    const checkpoint = await journal(page)
    const korean = checkpoint.groups.find((group) => group.name === 'lingo-lite')
    assert.equal(checkpoint.ready, false)
    assert.equal(korean.fenced, undefined)
    assert.ok(korean.copy.focus.some((row) => row.expressionId === 'wrote-after-copy'))
    assert.deepEqual(await database(page, 'lingo-lite'), emptyFence)
    const protectedCopy = await database(page, 'lingo-lite-manual')
    await page.reload()
    await page.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    assert.equal((await journal(page)).ready, true)
    assert.deepEqual(await database(page, 'lingo-lite-manual'), protectedCopy)
    console.log('  late Focus write raced the verified copy; reload recovered from a fence with no completion checkpoint')
  } finally {
    await ctx.close()
  }
}

async function freshAndUnavailable(browser) {
  const ctx = await browser.newContext()
  try {
    const page = await ctx.newPage()
    await page.addInitScript(provision, token)
    // Someone new gets the landing page, as in the live app, and goes on from there.
    await page.goto(origin)
    await page.waitForURL(origin + '/welcome/')
    await page.getByRole('link', { name: 'Start learning', exact: true }).first().click()
    await page.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    assert.equal((await journal(page)).ready, true)
    assert.equal((await journal(page)).acknowledged, false, 'fresh install skips the notice')
    for (const name of known) assert.deepEqual(await database(page, name), emptyFence)
    await page.evaluate(() => localStorage.setItem('lingo-lite.pack', 'lab'))
    await page.reload()
    await page.getByRole('heading', { name: /can’t open/ }).waitFor()
    assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.pack')), 'lab')
    console.log('  clean install and named recovery preserve the unavailable selection')
  } finally {
    await ctx.close()
  }
}

const recovery = resolve(`.cache/r12-${args.includes('--entry') ? 'entry-' : ''}recovery${own}-dist`)
const later = resolve(`.cache/r12-later${own}-dist`)
const dormant = 'lingo-lite.pack.dormant'
const groupsInOrder = [...known.slice(0, 3), 'lingo-lite.pack.fr', 'lingo-lite.pack.fr-test', 'lingo-lite.pack.mock', dormant]
const seededGroups = ['korean-made-easy', 'lingo-lite', dormant]

function pauseForCrash({ phase, name, release = false }) {
  // Native IndexedDB calls still execute. Keep the chosen transaction active until the driver SIGKILLs the browser.
  function hold(tx, table) {
    document.documentElement.dataset.crashBoundary = phase
    const deadline = Date.now() + 30_000
    function next() {
      if (release && document.documentElement.dataset.releaseBoundary) return
      if (Date.now() >= deadline) return tx.abort()
      table.get('learning-loop-v1').onsuccess = next
    }
    next()
  }
  if (phase === 'inside-delete') {
    const open = IDBFactory.prototype.open
    const remove = IDBDatabase.prototype.deleteObjectStore
    let upgrade
    IDBFactory.prototype.open = function (db, version) {
      const request = open.apply(this, arguments)
      if (db === name && version === 1_000_000) {
        request.addEventListener('upgradeneeded', () => { upgrade = request.transaction })
      }
      return request
    }
    IDBDatabase.prototype.deleteObjectStore = function () {
      const result = remove.apply(this, arguments)
      if (this.name === name && upgrade) {
        const tx = upgrade
        upgrade = undefined
        hold(tx, this.createObjectStore('r12-crash-test-only'))
      }
      return result
    }
    return
  }
  const put = IDBObjectStore.prototype.put
  IDBObjectStore.prototype.put = function (row) {
    const request = put.apply(this, arguments)
    if (this.name !== 'transition' || this.transaction.db.name !== 'lingo-lite-r12-transition') return request
    const group = row.groups.find((group) => group.name === name)
    const stop = phase === 'before-ready' ? row.ready
      : phase === 'before-fence' ? group?.copy && !group.fenced
        : group?.fenced
    if (stop) hold(this.transaction, this)
    return request
  }
}

async function assertReference(page, open = true) {
  if (open) await page.getByRole('button', { name: 'Open reference', exact: true }).click()
  await page.getByRole('heading', { name: 'Phrasebook', exact: true }).waitFor()
  await page.getByRole('searchbox', { name: 'Search phrases' }).fill('thank')
  await page.getByRole('button', { name: 'Help', exact: true }).click()
  await page.getByRole('dialog', { name: 'Help' }).waitFor()
  await page.getByRole('button', { name: 'Close', exact: true }).click()
  assert.equal(await page.locator('.focus-pin, .ignore-toggle, nav.tabs').count(), 0)
}

async function assertGated(page) {
  assert.equal(await page.getByRole('button', { name: /^(Stats|Settings|Continue · learn)/i }).count(), 0)
}

async function activatedWorker(page) {
  return page.evaluate(async () => {
    const deadline = Date.now() + 45_000
    while (Date.now() < deadline) {
      const registration = await navigator.serviceWorker.getRegistration()
      const active = registration?.active
      if (active?.state === 'activated') {
        return { script: active.scriptURL, scope: registration.scope, caches: await caches.keys() }
      }
      await new Promise((resolve) => setTimeout(resolve, 250))
    }
    throw new Error('Archived service worker did not activate')
  })
}

async function controlled(page) {
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 45_000 })
}

async function upgradeWorker(page, dir) {
  const prior = await page.evaluateHandle(() => navigator.serviceWorker.controller)
  served = dir
  try {
    await page.evaluate(async () => (await navigator.serviceWorker.getRegistration()).update().then(() => undefined))
    await page.waitForFunction((worker) => !!navigator.serviceWorker.controller && navigator.serviceWorker.controller !== worker, prior, { timeout: 45_000 })
  } finally {
    await prior.dispose()
  }
}

async function crashCase(engine, phase, name) {
  const start = performance.now()
  const profile = mkdtempSync(join(tmpdir(), 'lingo-r12-crash-'))
  const launch = () => engine.launchPersistentContext(profile, { viewport: { width: 390, height: 844 } })
  let ctx = await launch()
  try {
    const page = await ctx.newPage()
    await page.addInitScript(provision, token)
    await page.goto(origin + '/welcome/r12-seed.html')
    await seed(page, seededGroups)
    const originals = new Map()
    for (const group of seededGroups) originals.set(group, await database(page, group))
    await page.goto(origin + '/?start#lesson/old-run')
    const acknowledge = page.getByRole('button', { name: 'Continue to the new path' })
    await acknowledge.waitFor()
    await controlled(page)
    if (phase !== 'before-ack') {
      await page.evaluate(pauseForCrash, { phase, name })
      await acknowledge.click({ noWaitAfter: true })
      await page.waitForFunction((phase) => document.documentElement.dataset.crashBoundary === phase, phase, { timeout: 12_000 })
      await assertGated(page)
      if (phase === 'inside-delete') await assertReference(page)
    }
    const closed = new Promise((resolve) => ctx.once('close', resolve))
    killBrowser(profile)
    await closed

    offline = true
    ctx = await launch()
    const reopened = await ctx.newPage()
    await reopened.addInitScript(provision, token)
    // The existing worker precaches this passive asset. Inspect storage without starting another transition.
    const passive = await reopened.goto(origin + '/apple-touch-icon.png')
    assert.ok(passive.ok(), 'cached passive asset survived a process kill and zero network')
    const checkpoint = await journal(reopened)
    if (phase === 'before-ack') assert.equal(checkpoint, undefined)
    else {
      assert.equal(checkpoint.acknowledged, true)
      assert.equal(checkpoint.ready, false)
    }
    const fenceCount = phase === 'before-ack' ? 0 : phase === 'before-ready' ? groupsInOrder.length
      : groupsInOrder.indexOf(name) + Number(phase === 'after-fence')
    assert.ok(fenceCount >= 0)
    for (const [index, group] of groupsInOrder.entries()) {
      assert.deepEqual(await database(reopened, group), index < fenceCount ? emptyFence : originals.get(group) ?? null, group)
    }
    await reopened.goto(origin + '/#stats')
    if (phase === 'before-ack') {
      await assertReference(reopened)
      await assertGated(reopened)
      await reopened.getByRole('button', { name: 'Continue to the new path' }).click()
    }
    await reopened.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    const done = await journal(reopened)
    assert.equal(done.ready, true)
    assert.ok(done.groups.every((group) => group.fenced && !group.copy))
    for (const group of groupsInOrder) assert.deepEqual(await database(reopened, group), emptyFence)
    console.log(`  PASS crash ${phase} ${name ?? ''} | ${fenceCount} fences after restart | ${elapsed(start)}s`)
  } finally {
    await ctx.close().catch(() => {})
    offline = false
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}

function elapsed(start) {
  return ((performance.now() - start) / 1000).toFixed(2)
}

async function crashMatrix(engine, filter) {
  const cases = [
    ['before-ack'], ...groupsInOrder.flatMap((name) => [['before-fence', name], ['after-fence', name]]),
    ...seededGroups.map((name) => ['inside-delete', name]), ['before-ready'],
  ]
  const selected = cases.filter(([phase, name]) => !filter || `${phase}:${name ?? ''}`.includes(filter))
  assert.ok(selected.length, `No crash cases match ${filter}`)
  let failures = 0
  for (const [phase, name] of selected) {
    try {
      await crashCase(engine, phase, name)
    } catch (error) {
      failures++
      console.error(`  FAIL crash ${phase} ${name ?? ''}`, error)
    }
  }
  assert.equal(failures, 0, 'candidate crash matrix failures')
}

async function snapshot(page, skip) {
  const names = await page.evaluate(async () => (await indexedDB.databases()).map((entry) => entry.name).sort())
  const dbs = {}
  for (const name of names) if (name !== skip) dbs[name] = await database(page, name)
  const local = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).sort())))
  return { dbs, local }
}

async function compatibleRecovery(engine) {
  const profile = mkdtempSync(join(tmpdir(), 'lingo-r12-recovery-'))
  const ctx = await engine.launchPersistentContext(profile, { viewport: { width: 390, height: 844 } })
  try {
    const seedTab = await ctx.newPage()
    async function openFixture(route, hiddenDatabase) {
      const tab = await ctx.newPage()
      await tab.addInitScript(provision, token)
      if (hiddenDatabase) await tab.addInitScript((name) => {
        const list = IDBFactory.prototype.databases
        IDBFactory.prototype.databases = async function () {
          return (await list.call(this)).filter((entry) => entry.name !== name)
        }
      }, hiddenDatabase)
      await tab.goto(origin + route)
      return tab
    }
    async function replaceWorker(tab, dir, route, disconnect) {
      await tab.close()
      await controlled(seedTab)
      offline = false
      await upgradeWorker(seedTab, dir)
      offline = disconnect
      return openFixture(route)
    }
    await seedTab.goto(origin + '/welcome/r12-seed.html')
    await seed(seedTab, [...seededGroups, 'lingo-lite.pack.lab'])
    await seedTab.evaluate(async (dormant) => {
      localStorage.setItem('lingo-lite.pack', 'lab')
      localStorage.setItem('lingo-lite.quiet', '1')
      localStorage.setItem('lingo-lite.started', '1')
      window.held = await new Promise((resolve) => {
        const request = indexedDB.open(dormant)
        request.onsuccess = () => resolve(request.result)
      })
    }, dormant)
    let page = await openFixture('/?start#lesson/old-run')
    await controlled(page)
    await page.getByRole('button', { name: 'Continue to the new path' }).click()
    await page.getByRole('alert').filter({ hasText: 'Close older Lingo Lite tabs' }).waitFor()
    const other = await ctx.newPage()
    await other.addInitScript(provision, token)
    await other.goto(origin + '/#stats')
    await other.getByRole('alert').filter({ hasText: 'Close older Lingo Lite tabs' }).waitFor()
    await assertReference(other)
    await assertGated(other)
    await other.close()
    assert.equal((await journal(page)).ready, false)
    assert.deepEqual(await database(page, 'lingo-lite.pack.lab'), emptyFence)
    const partial = await snapshot(page, dormant)

    page = await replaceWorker(page, recovery, '/#stats', true)
    await page.getByRole('heading', { name: 'Lingo Lite recovery' }).waitFor()
    await page.getByRole('status').filter({ hasText: 'There is no saved Ready marker' }).waitFor()
    await page.getByText('Lab test pack is unavailable. Showing built-in Korean reference.').waitFor()
    await assertReference(page, false)
    await assertGated(page)
    assert.deepEqual(await snapshot(page, dormant), partial, 'partial recovery wrote storage')
    await seedTab.evaluate(() => window.held.close())
    assert.equal((await database(page, dormant)).version, 80, 'abandoned upgrades must not fence later')
    await page.reload()
    await page.getByRole('heading', { name: 'Lingo Lite recovery' }).waitFor()
    assert.deepEqual(await snapshot(page, dormant), partial)
    console.log('  PASS partial recovery and second-tab block, offline reference, named selection, no storage writes')

    page = await replaceWorker(page, candidate, '/#stats', false)
    await page.getByRole('heading', { name: /Lab.*can’t open/ }).waitFor()
    assert.equal((await journal(page)).ready, true)
    assert.deepEqual(await database(page, dormant), emptyFence)
    assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.pack')), 'lab')
    await page.getByRole('button', { name: /Retry Lab/ }).click()
    await page.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    await page.getByRole('button', { name: /continue · learn/i }).click()
    await page.getByText('New Expression', { exact: true }).waitFor()
    const deadline = Date.now() + 5000
    while (!(await database(page, 'lingo-lite-manual.pack.lab')).stores.introductions.length && Date.now() < deadline) {
      await page.waitForTimeout(100)
    }
    assert.ok((await database(page, 'lingo-lite-manual.pack.lab')).stores.introductions.length)
    await page.reload()
    async function switchTo(language) {
      await page.locator('.language-button').click()
      await page.getByRole('dialog', { name: 'Choose a language' })
        .getByRole('button', { name: `Switch to ${language}`, exact: true }).click()
      await page.getByRole('button', { name: `Language, ${language}`, exact: true }).waitFor()
    }
    await switchTo('Korean')
    await page.getByRole('button', { name: 'Continue', exact: true }).click()
    await page.locator('.session').waitFor()
    const loop = await database(page, 'lingo-lite-loop.ko')
    assert.equal(loop.stores.runs.length, 1)
    await page.reload()
    await page.getByRole('button', { name: 'Resume lesson', exact: true }).waitFor()
    await switchTo('Lab test pack')
    const afterStudy = await snapshot(page)
    assert.deepEqual(afterStudy.dbs['lingo-lite-loop.ko'], loop)
    assert.deepEqual(afterStudy.dbs['lingo-lite.pack.lab'], emptyFence)
    const downloaded = await page.evaluate(async () => (await (await caches.open('lingo-lite-pack-lab-1')).keys()).map((request) => request.url).sort())
    assert.ok(downloaded.length > 1, 'Lab assets were reinstalled')
    console.log('  PASS resumed compatible update and reinstalled Lab without reopening legacy storage')

    page = await replaceWorker(page, recovery, '/?start#lesson/old-run', true)
    await page.getByRole('status').filter({ hasText: 'The saved record says the transition finished.' }).waitFor()
    await assertReference(page, false)
    await assertGated(page)
    assert.deepEqual(await snapshot(page), afterStudy)
    assert.deepEqual(await page.evaluate(async () => (await (await caches.open('lingo-lite-pack-lab-1')).keys()).map((request) => request.url).sort()), downloaded)

    page = await replaceWorker(page, later, '/#stats', true)
    await page.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    assert.deepEqual(await snapshot(page), afterStudy, 'new progress or protected state changed during the later update')
    await switchTo('Korean')
    await page.getByRole('button', { name: 'Resume lesson', exact: true }).waitFor()
    assert.deepEqual(await database(page, 'lingo-lite-loop.ko'), loop)
    await switchTo('Lab test pack')
    const beforeLoss = await snapshot(page)
    console.log('  PASS post-Ready read-only recovery, offline later update and new-epoch progress preservation')

    const unavailable = await openFixture('/#stats', 'lingo-lite-manual.pack.dormant')
    await unavailable.getByRole('alert').filter({ hasText: 'Missing protected copy' }).waitFor()
    await assertReference(unavailable)
    await assertGated(unavailable)
    await unavailable.close()

    page = await replaceWorker(page, recovery, '/', false)
    // Inject loss of only the journal, in this disposable profile. Recovery must not recreate it.
    await seedTab.evaluate(() => new Promise((resolve, reject) => {
      const request = indexedDB.deleteDatabase('lingo-lite-r12-transition')
      request.onsuccess = () => resolve()
      request.onerror = () => reject(request.error)
      request.onblocked = () => reject(new Error('The fixture journal is still open'))
    }))
    offline = true
    await page.reload()
    await page.getByRole('status').filter({ hasText: 'but the transition record is missing' }).waitFor()
    await assertReference(page, false)
    await assertGated(page)
    const lostJournal = await snapshot(page)
    const preserved = structuredClone(beforeLoss)
    delete preserved.dbs['lingo-lite-r12-transition']
    assert.deepEqual(lostJournal, preserved)

    page = await replaceWorker(page, later, '/#stats', true)
    await page.getByRole('alert').filter({ hasText: 'Missing transition record for existing learning-path storage' }).waitFor()
    await assertReference(page)
    await assertGated(page)
    assert.deepEqual(await database(page, 'lingo-lite-manual.pack.lab'), beforeLoss.dbs['lingo-lite-manual.pack.lab'])
    assert.deepEqual(await database(page, 'lingo-lite-loop.ko'), loop)
    console.log('  PASS protected-copy unavailability and synthetic journal loss keep study gated and preserve remaining progress')
  } finally {
    await ctx.close()
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
    served = candidate
    offline = false
  }
}

async function historical(engine, shell) {
  const started = performance.now()
  const source = shell.script ? 'lingo-lite.pack.lab' : shell.db
  served = distOf(shell)
  historicalCandidate = true
  const profile = mkdtempSync(join(tmpdir(), 'lingo-r12-historical-'))
  const launch = async () => {
    const context = await engine.launchPersistentContext(profile, { viewport: { width: 390, height: 844 } })
    await context.addInitScript(watchWrites)
    return context
  }
  let ctx = await launch()
  const candidateErrors = []
  try {
    const world = {
      shell,
      async enter() {
        const page = await ctx.newPage()
        page.setDefaultTimeout(10_000)
        await page.goto(origin)
        const start = page.getByRole('link', { name: 'Start learning', exact: true })
        await page.locator('.home-hero h1').or(start).first().waitFor()
        if (await start.count()) await start.first().click()
        await page.locator('.home-hero h1').waitFor()
        return page
      },
      tab(page, label) {
        return page.locator('nav.tabs').getByRole('button', { name: label, exact: true }).click()
      },
      async study(page) {
        await page.getByRole('button', { name: /^Continue · learn/ }).click()
        const next = page.getByRole('button', { name: 'Next', exact: true })
        const option = page.locator('.options button').first()
        for (let i = 0; i < 5; i++) {
          await next.or(option).first().waitFor()
          if (await option.count()) break
          await next.click()
        }
        await option.waitFor()
      },
    }
    if (shell.schema >= 4) {
      // The landing-era workers do not claim clients. Restart the persistent profile after their first activation,
      // as in R01A, before the controlled offline probe and old-writer run.
      const primer = await world.enter()
      await activatedWorker(primer)
      await ctx.close()
      ctx = await launch()
    }
    const bare = await ctx.newPage()
    // Load the candidate into a passive same-origin document so the archived cache remains available after Ready.
    // Open before registration on older workers, or use the landing-era workers' existing /welcome navigation exclusion.
    await bare.goto(origin + '/welcome/r12-seed.html')
    const deferred = await ctx.newPage()
    for (const tab of [bare, deferred]) {
      tab.on('pageerror', (error) => candidateErrors.push(error.message))
      tab.on('response', (response) => {
        if (response.status() >= 400) candidateErrors.push(`${response.status()} ${response.url()}`)
      })
      tab.on('requestfailed', (request) => candidateErrors.push(`${request.failure().errorText} ${request.url()}`))
    }
    await deferred.goto(origin + '/welcome/r12-seed.html')
    if (shell.script) await bare.evaluate(async (manifest) => {
      const cache = await caches.open('lingo-lite-pack-lab-1')
      const base = '/packs/lab/1/'
      await cache.put(base + 'manifest.json', await fetch('/packs/lab/manifest.json'))
      for (const { path } of manifest.files) await cache.add(base + path)
      localStorage.setItem('lingo-lite.pack', 'lab')
      localStorage.setItem('lingo-lite.packs', JSON.stringify({ lab: { state: 'ready', version: '1', bytes: 42 } }))
    }, lab)
    const tabs = await openTabs(world, shell.script ? '.danger-zone' : undefined)
    const original = await database(bare, source)
    assert.ok(original.stores.introductions.length > 0, 'old lesson wrote before cutover')
    const worker = await activatedWorker(tabs.settings)
    const staleControl = await ctx.newPage()
    let offlineControlError
    offline = true
    try {
      const delivery = await staleControl.goto(origin + '/')
      assert.ok(delivery.ok(), 'the archived worker must already serve its old shell with the network disconnected')
      await staleControl.locator('.home-hero h1').waitFor()
      assert.equal(await staleControl.evaluate(() => navigator.serviceWorker.controller?.scriptURL), worker.script)
    } catch (error) {
      offlineControlError = error
      console.error(`  ${shell.name} archived offline startup failed`, worker, error.message)
    } finally {
      offline = false
      await staleControl.close()
    }
    const candidateEntry = async (page) => {
      const errors = []
      page.on('pageerror', (error) => errors.push(error.message))
      await page.evaluate(async (token) => {
        sessionStorage.setItem('lingo-r12-fixture', token)
        // Keep the old worker pinned for this matrix row. The real worker takeover is exercised in the upgrade runner.
        navigator.serviceWorker.register = () => new Promise(() => {})
        const response = await fetch('/r12-candidate-entry.html')
        if (!response.ok) throw new Error('Candidate fixture entry is missing')
        const html = new DOMParser().parseFromString(await response.text(), 'text/html')
        document.body.innerHTML = '<div id="root"></div>'
        for (const link of html.querySelectorAll('link[rel="stylesheet"]')) document.head.append(link)
        const script = html.querySelector('script[type="module"][src]').getAttribute('src')
        await import(new URL(script, location.origin).href)
      }, token)
      try {
        await page.getByRole('button', { name: 'Continue to the new path' }).waitFor({ timeout: 8000 })
      } catch (error) {
        console.error('Candidate entry state', await page.locator('body').innerText(), errors)
        throw error
      }
    }

    // Defer, withdraw by closing the candidate, then make an actual legacy Settings write before any deletion.
    await candidateEntry(deferred)
    await assertReference(deferred)
    assert.equal(await journal(bare), undefined)
    assert.deepEqual(await database(bare, source), original)
    await deferred.close()
    const writer = shell.script ? tabs.focus : tabs.settings
    const handle = shell.script ? writer.locator('.focus-pin').first() : writer.locator('#hangul-first')
    const legacyWrites = await writer.evaluate(() => window.writes.landed)
    await handle.click()
    await writer.waitForFunction((before) => window.writes.landed > before, legacyWrites)
    if (shell.script) assert.ok((await database(bare, source)).stores.focus.length > original.stores.focus.length)
    else assert.notDeepEqual((await database(bare, source)).stores.settings, original.stores.settings)
    const preserved = (await database(bare, source)).stores

    const dexie = readFileSync(join(shellsDir, shell.name, 'node_modules/dexie/dist/dexie.min.js'), 'utf8')
    await tabs.lesson.addScriptTag({ content: dexie })
    await tabs.lesson.evaluate(({ db, schema }) => {
      window.delayed = new Promise((resolve) => {
        const old = new Dexie(db)
        old.version(schema).stores({ answers: '++id' })
        // A job scheduled by the earlier shell, released separately while the candidate is held before Ready.
        window.releaseDelayed = async () => {
          try {
            await old.answers.add({ expressionId: 'stale-delayed' })
            resolve('landed')
          } catch (error) {
            resolve(error.name)
          } finally {
            old.close()
          }
        }
      })
    }, { db: source, schema: shell.schema })

    await candidateEntry(bare)
    // The test holds the actual Ready transaction. The old writers are outside the candidate's Web Lock.
    await bare.evaluate(pauseForCrash, { phase: 'before-ready', release: true })
    await bare.getByRole('button', { name: 'Continue to the new path' }).click()
    await bare.waitForFunction(() => document.documentElement.dataset.crashBoundary === 'before-ready')
    try {
      await assertGated(bare)
      assert.deepEqual(await database(bare, source), emptyFence)
      assert.notEqual(await tabs.lesson.evaluate(() => { void window.releaseDelayed(); return window.delayed }), 'landed')
      const beforeReady = await dexieAttempts(tabs.lesson, [source, source === 'lingo-lite.pack.lab' ? 'lingo-lite' : 'lingo-lite.pack.lab'])
      assert.deepEqual(beforeReady.landed, [])
      assert.equal(beforeReady.refused.length, 10)
      const tabsBefore = await Promise.all(Object.values(tabs).map((page) => page.evaluate(() => window.writes.landed)))
      const pressed = await pressEverything(tabs)
      assert.deepEqual(await Promise.all(Object.values(tabs).map((page) => page.evaluate(() => window.writes.landed))), tabsBefore)
      const refused = (await Promise.all(Object.values(tabs).map((page) => page.evaluate(() => window.writes.refused)))).flat()
      assert.ok(refused.length > 0, `no historical UI write was attempted: ${pressed}`)
      console.log(`  ${shell.name} historical UI: ${pressed.join(', ')} | ${refused.length} refused`)
    } finally {
      await bare.evaluate(() => { document.documentElement.dataset.releaseBoundary = 'yes' })
    }
    await bare.getByRole('button', { name: 'Settings', exact: true }).waitFor()
    assert.equal((await journal(bare)).ready, true)
    const afterReady = await dexieAttempts(tabs.lesson, [source, source === 'lingo-lite.pack.lab' ? 'lingo-lite' : 'lingo-lite.pack.lab'])
    assert.deepEqual(afterReady.landed, [])
    assert.equal(afterReady.refused.length, 10)
    const target = source === 'korean-made-easy' ? 'lingo-lite-manual-pre-rename'
      : shell.script ? 'lingo-lite-manual.pack.lab' : 'lingo-lite-manual'
    const copied = (await database(bare, target)).stores
    assert.deepEqual(copied.settings, preserved.settings)
    assert.deepEqual(copied.focus, preserved.focus ?? [])
    assert.ok(!('ignored' in copied))

    console.log(`  PASS ${shell.name} candidate withdrawal, open-tab writers, delayed job and Ready`)
    offline = true
    const stale = await ctx.newPage()
    const navigation = await stale.goto(origin + '/')
    assert.ok(navigation.ok(), 'old shell genuinely loads offline')
    await stale.waitForFunction((db) => window.writes.opened.includes(db), source)
    assert.equal(await stale.evaluate(() => navigator.serviceWorker.controller?.scriptURL), worker.script)
    assert.equal(await stale.evaluate(() => window.writes.landed), 0)
    const oldSnapshot = await database(stale, source)
    assert.deepEqual(oldSnapshot, emptyFence)
    if (offlineControlError) throw offlineControlError
    console.log(`  PASS ${shell.name} schema ${shell.schema} withdrawal, delayed and stale offline writes, candidate Ready | ${elapsed(started)}s`)
  } catch (error) {
    console.error('Candidate reference and entry errors', candidateErrors)
    throw error
  } finally {
    await ctx.close()
    offline = false
    historicalCandidate = false
    served = candidate
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}

async function historicalMatrix(engine, filter) {
  let failures = 0
  const selected = shells.filter((item) => !filter || item.name === filter)
  assert.ok(selected.length, `No shells match ${filter}`)
  for (const shell of selected) {
    const record = JSON.parse(readFileSync(join(shellsDir, shell.name, 'shell.json'), 'utf8'))
    console.log(`Archive ${record.name} ${record.commit} schema ${record.schema} Dexie ${record.dexie} sha256 ${record.sha256}`)
    try {
      await historical(engine, shell)
    } catch (error) {
      failures++
      console.error(`  FAIL historical ${shell.name}`, error)
    }
  }
  assert.equal(failures, 0, 'historical shell failures against the actual candidate')
}

function build(dir, label, options = {}) {
  const start = performance.now()
  execFileSync('npm', ['exec', '--no', '--', 'vite', 'build', '--outDir', dir], {
    env: {
      ...process.env, ...(frozen ? {} : { LINGO_R12_PORT: String(port), LINGO_R12_TOKEN: token }),
      LINGO_PRIVATE_PACKS: 'lab,mock', LINGO_R12_RECOVERY: '0', ...options,
    },
    stdio: 'inherit',
  })
  console.log(`${label} build: ${elapsed(start)}s`)
  hashes(dir, label)
}

function hashes(dir, label) {
  for (const file of ['index.html', 'sw.js']) console.log(`${label} ${file} ${createHash('sha256').update(readFileSync(join(dir, file))).digest('hex')}`)
}

try {
  const selected = args
  const matrix = selected.find((arg) => arg.startsWith('--crash'))
  const archives = selected.find((arg) => arg.startsWith('--historical'))
  const engines = selected.filter((arg) => ['chromium', 'webkit'].includes(arg))
  if (frozen) hashes(candidate, 'Frozen release build')
  else build(candidate, 'Candidate')
  if (selected.includes('--recovery')) {
    build(recovery, 'Recovery', { LINGO_R12_RECOVERY: '1' })
    build(later, 'Later', { LINGO_PRIVATE_PACKS: 'mock,lab' })
    assert.notDeepEqual(readFileSync(join(candidate, 'sw.js')), readFileSync(join(later, 'sw.js')))
  } else if (selected.includes('--entry')) build(recovery, 'Recovery', { LINGO_R12_RECOVERY: '1' })
  let failures = 0
  for (const [name, engine] of Object.entries({ chromium, webkit })) {
    try {
      if (engines.length && !engines.includes(name)) continue
      const start = performance.now()
      if (selected.includes('--reset')) {
        // --runs=3 repeats it on the one build.
        const runs = Number(selected.find((arg) => arg.startsWith('--runs='))?.slice(7) ?? 1)
        for (let run = 1; run <= runs; run++) {
          const from = performance.now()
          await resetMatrix(engine, {
            candidate, token, origin, provision, database, seed, assertPackAndEcho, assertReference, assertGated, controlled,
            disconnect: (value) => { offline = value },
          })
          console.log(`PASS ${name} reset matrix ${run}/${runs} ${elapsed(from)}s`)
        }
        continue
      }
      if (selected.includes('--entry')) {
        const entry = async (which) => {
          served = which === 'recovery' ? recovery : candidate
          const browser = await engine.launch()
          const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
          await context.addInitScript(provision, token)
          await context.addInitScript(watchPage)
          const problems = []
          context.on('weberror', (e) => problems.push(e.error().message))
          return {
            base: origin + '/', context, problems, page: () => context.newPage(),
            bare: async () => { const page = await context.newPage(); await page.goto(origin + asset); return page },
            close: async () => { await browser.close(); served = candidate },
          }
        }
        for (const [scenario, run] of Object.entries(scenarios)) {
          const from = performance.now()
          assert.deepEqual(await run(entry), [], `${scenario}: page errors`)
          console.log(`  PASS ${scenario} ${elapsed(from)}s`)
        }
        console.log(`PASS ${name} entry ${elapsed(start)}s`)
        continue
      }
      if (matrix) {
        console.log(`${name}: candidate crash matrix`)
        await crashMatrix(engine, matrix.split('=')[1])
        console.log(`PASS ${name} crash matrix ${elapsed(start)}s`)
        continue
      }
      if (archives) {
        await historicalMatrix(engine, archives.split('=')[1])
        console.log(`PASS ${name} historical matrix ${elapsed(start)}s`)
        continue
      }
      if (selected.includes('--recovery')) {
        await compatibleRecovery(engine)
        console.log(`PASS ${name} compatible recovery ${elapsed(start)}s`)
        continue
      }
      await upgrade(engine)
      const browser = await engine.launch()
      try {
        await copyRaceAndCheckpoint(browser)
        await freshAndUnavailable(browser)
        console.log(`PASS ${name} ${((performance.now() - start) / 1000).toFixed(2)}s`)
      } finally {
        await browser.close()
      }
    } catch (error) {
      failures++
      console.error(`FAIL ${name}`, error)
    }
  }
  assert.equal(failures, 0, 'Candidate engine failures')
} finally {
  server.closeAllConnections()
  server.close()
}
