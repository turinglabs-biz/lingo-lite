import assert from 'node:assert/strict'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { killBrowser } from './fence-browser-process.mjs'

const epoch = 'learning-loop-v1'
const transitionDb = 'lingo-lite-r12-transition'
const shared = 'lingo-lite-loop'
const path = shared + '.ko'
const manual = 'lingo-lite-manual'
const dormant = ['lingo-lite-loop.dormant', 'lingo-lite-manual.pack.dormant']
const asset = '/apple-touch-icon.png'
const echoAsset = '/models/native-d9baafb5.onnx'
const home = (page) => page.getByRole('button', { name: 'Continue', exact: true })
const settings = (page) => page.getByRole('button', { name: 'Settings', exact: true })
const progressReset = (page) => page.getByRole('heading', { name: 'Finishing Reset Progress' })

function pauseResetClear(name) {
  const clear = IDBObjectStore.prototype.clear
  IDBObjectStore.prototype.clear = function () {
    const operation = clear.call(this)
    if (this.transaction.db.name !== name || document.documentElement.dataset.resetClear) return operation
    document.documentElement.dataset.resetClear = name
    const store = this
    function hold() {
      store.get('r12b-hold').onsuccess = hold
    }
    hold()
    return operation
  }
}

/** Holds the journal save that marks the reset finished, once every clear has committed. */
function pauseResetDone(journal) {
  const put = IDBObjectStore.prototype.put
  IDBObjectStore.prototype.put = function (row) {
    const operation = put.apply(this, arguments)
    if (this.transaction.db.name !== journal || row.epoch !== 'manual-reset' || row.pending) return operation
    document.documentElement.dataset.resetClear = 'done'
    const store = this
    function hold() {
      store.get('r12b-hold').onsuccess = hold
    }
    hold()
    return operation
  }
}

/** The chosen language in the profile's own localStorage files, which is all that a killed browser gets back. */
function packOnDisk(profile) {
  const files = readdirSync(profile, { recursive: true, withFileTypes: true }).filter((file) => file.isFile())
  const read = (wanted) => files.filter(wanted).map((file) => {
    try {
      return readFileSync(join(file.parentPath, file.name)).toString('latin1')
    } catch {
      return '' // The browser replaced it meanwhile.
    }
  }).join('\n')
  // Chromium keeps a LevelDB log: key, length, a text-format byte, value. The last entry wins.
  const chromium = read((file) => /Local Storage.leveldb$/.test(file.parentPath) && file.name.endsWith('.log'))
  // WebKit keeps SQLite: key, then the value in UTF-16. This test chooses Mock only once.
  const webkit = read((file) => /localstorage/i.test(file.name))
  return [...chromium.matchAll(/lingo-lite\.pack[\x02-\x1f]\x01([a-z]+)/g)].at(-1)?.[1]
    ?? (webkit.includes('m\0o\0c\0k\0') ? 'mock' : undefined)
}

const storageFiles = (profile) => readdirSync(profile, { recursive: true }).filter((file) => /local.?storage/i.test(file)).join('\n')

/**
 * Browsers write localStorage to disk some seconds late, so a kill can lose a choice just made. That is a fault in this
 * test's setup and not in the reset, so it is ruled out before the kill and named if it happens.
 */
async function choiceOnDisk(profile, pack) {
  const from = Date.now()
  while (packOnDisk(profile) !== pack) {
    if (Date.now() - from > 30_000) throw new Error(`Setup: the choice of ${pack} never reached the disk (${packOnDisk(profile)})\n${storageFiles(profile)}`)
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  console.log(`  ${pack} was on disk after ${((Date.now() - from) / 1000).toFixed(1)}s`)
}

function silenceResetNotice() {
  const open = BroadcastChannel
  window.BroadcastChannel = class extends open {
    set onmessage(handler) {
      if (!this.name.endsWith(':manual-reset')) super.onmessage = handler
    }
  }
  const listen = EventTarget.prototype.addEventListener
  EventTarget.prototype.addEventListener = function (type, ...args) {
    if ((this === window && type === 'focus') || (this === document && type === 'visibilitychange')) return
    return listen.call(this, type, ...args)
  }
}

async function seedLearning(page, runId) {
  return page.evaluate(async ({ epoch, path, manual, dormant, shared, runId, echoAsset }) => {
    const now = new Date()
    const dateOf = (time) => [time.getFullYear(), time.getMonth() + 1, time.getDate()].map((n) => String(n).padStart(2, '0')).join('-')
    const today = dateOf(now)
    const yesterday = dateOf(new Date(now.getTime() - 86_400_000))
    const offset = -now.getTimezoneOffset()
    const old = 'retained-until-confirmation'
    const finish = (runId, date, extra = {}) => ({ runId, epoch, pack: 'dormant', lessonId: 'fixture', date, at: now.getTime(), offset, correct: 7, total: 7, passed: true, ...extra })
    const rowByTable = {
      settings: { id: 'settings', hangulFirst: true, echo: false },
      focus: { expressionId: 'thanks', at: 1 },
      introductions: { expressionId: 'thanks', at: 1 },
      cards: { key: 'fixture:speak', expressionId: 'fixture', direction: 'speak', due: 1 },
      answers: { id: 1 },
      sessions: { id: old, startedAt: 1 },
      stars: { topic: 'fixture', stars: 2 },
      foundations: { id: old },
      conversationCards: { conversationId: old },
      conversationRuns: { id: 1 },
      responses: { key: 'fixture-finished:0', runId: 'fixture-finished', index: 0, correct: true },
      finishes: finish('date-pending', today),
      runs: { id: old, epoch, discarded: true, startedAt: 1 },
      days: { key: `${epoch}:${yesterday}`, epoch, date: yesterday, status: 'practised', celebrated: true, finish: `${epoch}:dormant:counted` },
      counted: { key: `${epoch}:dormant:counted`, date: yesterday },
      state: { epoch, last: { date: today, at: now.getTime() + 3_600_000, offset }, freezes: [yesterday], practised: 7, longest: 7 },
      journal: { seq: 1, epoch, date: yesterday, type: 'grant', at: 1 },
      awards: { key: `${epoch}:first-freeze`, epoch, id: 'first-freeze', date: yesterday, finish: `${epoch}:dormant:counted`, celebrated: true },
    }
    const keys = {
      settings: 'id', focus: 'expressionId', introductions: 'expressionId', cards: 'key', answers: 'id', sessions: 'id',
      stars: 'topic', foundations: 'id', conversationCards: 'conversationId', conversationRuns: 'id',
      responses: 'key', finishes: 'runId', runs: 'id',
    }
    async function write(name, schema, tables) {
      await new Promise((resolve, reject) => {
        const open = indexedDB.open(name, schema)
        open.onupgradeneeded = () => {
          for (const table of tables) open.result.createObjectStore(table, { keyPath: keys[table] })
        }
        open.onerror = () => reject(open.error)
        open.onsuccess = () => {
          const db = open.result
          const tx = db.transaction(tables ?? [...db.objectStoreNames], 'readwrite', { durability: 'strict' })
          tx.oncomplete = () => { db.close(); resolve() }
          tx.onabort = () => { db.close(); reject(tx.error) }
          for (const table of tx.objectStoreNames) {
            // The real active attempt is already present in the selected pack.
            if (name !== path || table !== 'runs') tx.objectStore(table).put(rowByTable[table])
          }
        }
      })
    }
    await write(manual, 10)
    await write(manual + '.pack.lab', 10)
    await write(path, 10)
    await write(shared, 30)
    await write(dormant[0], 10, ['runs', 'responses', 'finishes', 'introductions', 'cards'])
    await write(dormant[1], 10, ['settings', 'focus', 'introductions', 'cards', 'answers', 'sessions', 'stars', 'foundations', 'conversationCards', 'conversationRuns'])
    localStorage.setItem('lingo-lite.started', '1')
    localStorage.setItem('lingo-lite.pack', 'ko')
    localStorage.setItem('lingo-lite.quiet', '1')
    localStorage.setItem('echo-lab.attempts', '[{"id":"fixture-lab-result"}]')
    await (await caches.open('echo')).put(echoAsset, new Response('synthetic echo asset'))
    return { runId, today, pending: finish('date-pending', today) }
  }, { epoch, path, manual, dormant, shared, runId, echoAsset })
}

async function seedImportedLater(page, finish) {
  await page.evaluate(({ name, finish }) => new Promise((resolve, reject) => {
    const open = indexedDB.open(name)
    open.onerror = () => reject(open.error)
    open.onsuccess = () => {
      const db = open.result
      const tx = db.transaction('finishes', 'readwrite', { durability: 'strict' })
      tx.objectStore('finishes').put({ ...finish, runId: 'import-pending', completes: { edition: 'fixture-edition', packName: 'Dormant fixture' } })
      tx.oncomplete = () => { db.close(); resolve() }
      tx.onabort = () => { db.close(); reject(tx.error) }
    }
  }), { name: dormant[0], finish })
}

export async function resetMatrix(engine, helpers) {
  const { candidate, token, origin, provision, database, seed, assertPackAndEcho, assertReference, assertGated, controlled, disconnect } = helpers
  const profile = mkdtempSync(join(tmpdir(), 'lingo-r12b-reset-'))
  const launch = () => engine.launchPersistentContext(profile, { viewport: { width: 390, height: 844 } })
  let context = await launch()
  const newTab = async (stale = false) => {
    const page = await context.newPage()
    await page.addInitScript(provision, token)
    if (stale) await page.addInitScript(silenceResetNotice)
    return page
  }
  const state = async (page) => (await database(page, transitionDb)).stores.transition
  const reset = async (page) => (await state(page)).find(({ epoch }) => epoch === 'manual-reset')
  const storeUrl = '/assets/' + readdirSync(candidate + '/assets').find((file) => /^store-.*\.js$/.test(file))
  const fromStore = (page, method, ...args) => page.evaluate(async ({ storeUrl, method, args }) => {
    try {
      return await (await import(storeUrl))[method](...args)
    } catch (error) {
      throw new Error(`${error.name}: ${error.message}`)
    }
  }, { storeUrl, method, args })
  const assertCleared = async (page, before, stateMayExist = false) => {
    for (const name of Object.keys(before)) {
      const actual = await database(page, name)
      assert.equal(actual.version, before[name].version, name)
      for (const [table, rows] of Object.entries(actual.stores)) {
        if (table === 'settings') assert.deepEqual(rows, before[name].stores.settings)
        else if (stateMayExist && name === shared && table === 'state') {
          for (const row of rows) {
            assert.equal(row.practised, 0)
            assert.equal(row.longest, 0)
            assert.deepEqual(row.freezes, [])
            assert.equal(row.doubt, undefined)
          }
        } else assert.deepEqual(rows, [], `${name}.${table}`)
      }
    }
  }
  async function snapshot(page) {
    const names = await page.evaluate(async () => (await indexedDB.databases()).map((entry) => entry.name).sort())
    return Object.fromEntries(await Promise.all(names.map(async (name) => [name, await database(page, name)])))
  }
  try {
    let page = await newTab()
    await page.goto(origin + '/welcome/r12-seed.html')
    await seed(page, ['lingo-lite', 'lingo-lite.pack.lab', 'lingo-lite.pack.dormant'])
    await page.goto(origin + '/?start')
    await page.getByRole('button', { name: 'Continue to the new path' }).click()
    await home(page).waitFor()
    await controlled(page)
    await page.locator('.language-button').click()
    await page.getByRole('button', { name: /Download Lab test pack/ }).click()
    await page.getByRole('button', { name: 'Switch to Lab test pack', exact: true }).click()
    await page.getByRole('button', { name: /Language, Lab test pack/ }).waitFor()
    await page.locator('.language-button').click()
    await page.getByRole('button', { name: 'Switch to Korean', exact: true }).click()
    await home(page).waitFor()
    const stale = await newTab(true)
    await stale.goto(origin + '/')
    await home(stale).waitFor()
    const run = await fromStore(stale, 'startContinue')
    const runId = run.run.id
    const data = await seedLearning(page, runId)
    await fromStore(stale, 'creditFinishes')
    assert.ok((await database(page, shared)).stores.state[0].doubt, 'device date settlement is pending')
    assert.ok(!(await database(page, shared)).stores.counted.some(({ key }) => key.endsWith(':date-pending')))
    await seedImportedLater(page, data.pending)
    await settings(page).click()
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    const before = await snapshot(page)
    assert.equal(before[path].stores.runs[0].id, runId)
    assert.equal(before[dormant[0]].stores.finishes.length, 2)
    const protectedAssets = await assertPackAndEcho(page, undefined, echoAsset)
    assert.ok(protectedAssets.pack.length > 1)
    await page.getByRole('button', { name: 'Cancel', exact: true }).click()
    assert.deepEqual(await snapshot(page), before)
    await assertPackAndEcho(page, protectedAssets, echoAsset)
    const learningBefore = Object.fromEntries([manual, manual + '.pack.lab', path, shared, ...dormant].map((name) => [name, before[name]]))
    console.log('  PASS cancel preserves active attempt, dormant data, pending import, date doubt, downloads, settings and fences')

    await stale.evaluate(async (url) => {
      const { creditFinishes, sharedDb } = await import(url)
      const original = sharedDb.transaction
      sharedDb.transaction = (...args) => {
        sharedDb.transaction = original
        document.documentElement.dataset.importPaused = '1'
        return new Promise((resolve) => {
          window.releaseFixtureImport = () => resolve(original.apply(sharedDb, args))
        })
      }
      window.fixtureImportOutcome = creditFinishes().then(() => 'committed', (error) => error.message)
    }, storeUrl)
    await stale.locator('html[data-import-paused="1"]').waitFor({ state: 'attached' })
    // First reset deliberately times out inside a real clear transaction. Another tab enters from a stale Stats link.
    await page.addInitScript(pauseResetClear, manual)
    await stale.getByRole('button', { name: 'Phrasebook', exact: true }).click()
    await stale.getByRole('button', { name: /put in focus/i }).first().waitFor()
    const retry = await newTab()
    await retry.goto(origin + asset)
    disconnect(true)
    await page.getByRole('button', { name: 'Reset', exact: true }).click()
    await page.getByRole('button', { name: 'Delete everything', exact: true }).click()
    await page.waitForFunction(() => document.documentElement.dataset.resetClear === 'lingo-lite-manual')
    await progressReset(page).waitFor()
    await assertGated(page)
    await retry.goto(origin + '/#stats')
    const retryButton = retry.getByRole('button', { name: 'Retry', exact: true })
    await retryButton.waitFor()
    await assertGated(retry)
    await assertReference(retry)
    assert.equal((await reset(retry)).pending, true)
    await assert.rejects(() => fromStore(stale, 'creditFinishes'), /Progress was reset/)
    await assert.rejects(() => fromStore(stale, 'startContinue'), /Progress was reset/)
    await assert.rejects(() => fromStore(stale, 'openAttempt', runId), /AttemptGone/)
    await page.getByRole('alert').filter({ hasText: 'Study stays paused' }).waitFor()
    assert.deepEqual(await database(retry, manual), before[manual], 'timed-out clear rolled back')
    await retryButton.click()
    await home(retry).waitFor()
    const pendingOutcome = await stale.evaluate(async () => {
      window.releaseFixtureImport()
      return window.fixtureImportOutcome
    })
    assert.match(pendingOutcome, /Progress was reset/)
    const refusedFocus = stale.waitForEvent('pageerror', { predicate: (error) => /Progress was reset/.test(error.message) })
    await stale.getByRole('button', { name: /put in focus/i }).first().click()
    await refusedFocus
    await assert.rejects(() => fromStore(stale, 'creditFinishes'), /Progress was reset/)
    await assert.rejects(() => fromStore(stale, 'startContinue'), /Progress was reset/)
    await assert.rejects(() => fromStore(stale, 'finishRun', runId), /AttemptGone/)
    await assert.rejects(() => fromStore(stale, 'claimResult', { ...data.pending, kind: 'short' }), /Progress was reset|AttemptGone/)
    await assert.rejects(() => fromStore(retry, 'claimResult', { ...data.pending, kind: 'short' }), /AttemptGone/)
    await assertCleared(retry, learningBefore, true)
    await assertPackAndEcho(retry, protectedAssets, echoAsset)
    assert.deepEqual((await state(retry))[0], before[transitionDb].stores.transition[0])
    for (const [name, db] of Object.entries(before)) if (db.version === 1_000_000) assert.deepEqual(await database(retry, name), db, name)
    assert.deepEqual(await reset(retry), { epoch: 'manual-reset', generation: 1, pending: false })
    await retry.getByRole('button', { name: 'Stats', exact: true }).click()
    await retry.getByRole('heading', { name: 'Your practice', exact: true }).waitFor()
    assert.match(await retry.locator('.calendar-facts').innerText(), /Freezes\s+0 of 5/)
    assert.equal(await retry.getByText('Daily goal complete', { exact: true }).count(), 0)
    console.log('  PASS blocked offline reset, second-tab reference and retry, stale manual/Path/finish/award work refused, fresh Home')

    // New-gen work is accepted. A late retry must not clear it again.
    const fresh = await fromStore(retry, 'startContinue')
    assert.notEqual(fresh.run.id, runId)
    await retry.reload()
    await retry.getByRole('button', { name: 'Resume lesson', exact: true }).waitFor()
    assert.equal((await database(retry, path)).stores.runs[0].id, fresh.run.id)
    await retry.getByRole('button', { name: 'Phrasebook', exact: true }).click()
    await retry.getByRole('button', { name: /put in focus/i }).first().click()
    await retry.getByRole('button', { name: /in focus.*take it out/i }).first().waitFor()
    const beforeKill = await database(retry, manual)
    assert.equal(beforeKill.stores.focus.length, 1)
    console.log('  PASS fresh-generation write survives offline restart')

    // Kill after shared and Path clear, inside the native manual clear. Leave a selected but unavailable pack.
    /** Confirms Reset in `tab`, kills the browser once `pause` holds it, and reopens on a page that starts nothing. */
    const killDuringReset = async (tab, pause, name, boundary = name) => {
      await settings(tab).click()
      await tab.getByRole('button', { name: 'Reset', exact: true }).click()
      await tab.addInitScript(pause, name)
      await tab.getByRole('button', { name: 'Delete everything', exact: true }).click()
      await tab.waitForFunction((boundary) => document.documentElement.dataset.resetClear === boundary, boundary)
      await assertGated(tab)
      const closed = new Promise((resolve) => context.once('close', resolve))
      killBrowser(profile)
      await closed
      context = await launch()
      const reopened = await newTab()
      assert.ok((await reopened.goto(origin + asset)).ok())
      return reopened
    }
    // A clean restart first: Chromium saves the first change of a session soon, and holds later ones back much longer.
    await context.close()
    context = await launch()
    const chosen = await newTab()
    await chosen.goto(origin + '/')
    await chosen.getByRole('button', { name: 'Resume lesson', exact: true }).waitFor()
    await chosen.evaluate(() => localStorage.setItem('lingo-lite.pack', 'mock'))
    await choiceOnDisk(profile, 'mock')
    page = await killDuringReset(chosen, pauseResetClear, manual)
    assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.pack')), 'mock', 'the choice survived the kill')
    assert.deepEqual(await reset(page), { epoch: 'manual-reset', generation: 2, pending: true })
    assert.deepEqual((await database(page, path)).stores.runs, [])
    assert.deepEqual(await database(page, manual), beforeKill, 'process kill rolled back the live clear')
    await assertCleared(page, { [shared]: before[shared] })
    await page.goto(origin + '/#lesson/' + fresh.run.id)
    await page.getByRole('heading', { name: /Mock.*can’t open/ }).waitFor()
    await assertGated(page)
    assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.pack')), 'mock')
    assert.deepEqual(await reset(page), { epoch: 'manual-reset', generation: 2, pending: false })
    await page.getByRole('button', { name: 'Switch to Korean', exact: true }).click()
    await home(page).waitFor()
    await assertCleared(page, learningBefore, true)
    console.log('  PASS browser process kill, durable offline restart, cleared-run route and named-pack recovery')

    // The other two ends: the reset is recorded and nothing is cleared yet, then everything is cleared and only the
    // finishing mark is missing. New progress and a finish still waiting to be counted are there each time.
    // A clean restart first, so the switch back to Korean is on the disk as well.
    await context.close()
    context = await launch()
    page = await newTab()
    await page.goto(origin + '/')
    await home(page).waitFor()
    assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.pack')), null, 'Korean is chosen')
    const learning = Object.keys(learningBefore)
    for (const [generation, pause, name, boundary] of [[3, pauseResetClear, shared, shared], [4, pauseResetDone, transitionDb, 'done']]) {
      const again = await fromStore(page, 'startContinue')
      await seedImportedLater(page, data.pending)
      await page.reload()
      await page.getByRole('button', { name: 'Resume lesson', exact: true }).waitFor()
      const studied = Object.fromEntries(await Promise.all(learning.map(async (name) => [name, await database(page, name)])))
      assert.equal(studied[path].stores.runs[0].id, again.run.id)
      assert.equal(studied[dormant[0]].stores.finishes.length, 1)
      page = await killDuringReset(page, pause, name, boundary)
      assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.pack')), null, 'the choice survived the kill')
      assert.deepEqual(await reset(page), { epoch: 'manual-reset', generation, pending: true })
      if (boundary === 'done') await assertCleared(page, learningBefore)
      else for (const name of learning) assert.deepEqual(await database(page, name), studied[name], `${name} is untouched`)
      await page.goto(origin + '/#lesson/' + again.run.id)
      await home(page).waitFor()
      assert.deepEqual(await reset(page), { epoch: 'manual-reset', generation, pending: false })
      await assertCleared(page, learningBefore, true)
      assert.deepEqual((await state(page))[0], before[transitionDb].stores.transition[0])
      for (const [name, db] of Object.entries(before)) if (db.version === 1_000_000) assert.deepEqual(await database(page, name), db, name)
      console.log(`  PASS process kill ${boundary === 'done' ? 'after the last clear, before the finishing mark' : 'after the reset is recorded, before any clear'}`)
    }
  } finally {
    await context.close().catch(() => {})
    disconnect(false)
    rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 })
  }
}
