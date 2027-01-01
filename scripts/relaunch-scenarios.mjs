// How the relaunch looks from the outside: who sees the landing page, the notice, Home or recovery. Used on the test
// fixture (scripts/r12-fixture-browser.mjs --entry) and on the release build (scripts/relaunch-browser.mjs).
// `open(which)` gives a throwaway browser on the 'app', 'packs' or 'recovery' build.
import assert from 'node:assert/strict'

const JOURNAL = 'lingo-lite-r12-transition'
const FENCE = { version: 1_000_000, stores: {} }

export const readAll = async () => {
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

/** The live app's database as v1.0.0 leaves it, with invented history, one Focus and one Ignored phrase. */
export const seedLive = (page) => page.evaluate(() => new Promise((resolve, reject) => {
  const rows = {
    settings: ['id', { id: 'settings', hangulFirst: true, echo: false }], focus: ['expressionId', { expressionId: 'thanks', at: 1 }],
    ignored: ['expressionId', { expressionId: 'hello', at: 1 }], introductions: ['expressionId', { expressionId: 'thanks', at: 1 }],
    cards: ['key', { key: 'thanks:speak', expressionId: 'thanks', direction: 'speak', due: 1 }], answers: ['id', { id: 1, at: 1 }],
    sessions: ['id', { id: 'old', startedAt: 1 }], stars: ['topic', { topic: 'greetings', stars: 2 }], foundations: ['id', { id: 'old' }],
    conversationCards: ['conversationId', { conversationId: 'old' }], conversationRuns: ['id', { id: 1 }],
  }
  const open = indexedDB.open('lingo-lite', 80)
  open.onupgradeneeded = () => { for (const [name, [keyPath, row]] of Object.entries(rows)) open.result.createObjectStore(name, { keyPath }).put(row) }
  open.onerror = () => reject(open.error)
  open.onsuccess = () => { open.result.close(); resolve() }
}))

/** Notes what a page asks the browser for and every heading it shows, however briefly. */
export function watchPage() {
  window.asked = { persist: 0, workers: 0, shown: [] }
  const persist = globalThis.StorageManager?.prototype.persist
  if (persist) StorageManager.prototype.persist = function () { window.asked.persist++; return persist.call(this) }
  if (globalThis.ServiceWorkerContainer) {
    const register = ServiceWorkerContainer.prototype.register
    ServiceWorkerContainer.prototype.register = function (...rest) { window.asked.workers++; return register.apply(this, rest) }
  }
  new MutationObserver(() => {
    const text = document.querySelector('h1')?.textContent
    if (text && window.asked.shown.at(-1) !== text) window.asked.shown.push(text)
  }).observe(document, { childList: true, subtree: true, characterData: true })
}

const button = (page, name) => page.getByRole('button', { name, exact: true })
const asked = (page) => page.evaluate(() => window.asked)
const home = (page) => button(page, 'Continue').waitFor()
/** What the page says. The fixture's own label is the one line the relaunch build doesn't have. */
const words = async (page) => (await page.locator('main').innerText()).replace('Disposable R12 fixture', '').replace(/\s+/g, ' ')

/** Answers a manual session, moving along the options so a repeated question is got right in the end, to its summary. */
export async function toSummary(page) {
  const summary = page.locator('.session.summary')
  // Whatever the step's main button is called: Next, "I said it", or a Conversation's way on.
  const onward = page.locator('.session:not(.summary) button.primary-action:not(:disabled)')
  const option = page.locator('.options button:not(:disabled)')
  for (let i = 0; i < 600; i++) {
    await summary.or(onward).or(option).first().waitFor()
    if (await summary.count()) break
    // Finishing saves first, so the summary can replace the screen between any two of these calls. Handles are only of
    // what is there now: a locator's click would wait for a button that is gone for good.
    const [main] = await onward.elementHandles()
    const options = main ? [] : await option.elementHandles()
    const target = main ?? options[i % options.length]
    // Neither: the screen moved on since the wait, so wait for what it shows next.
    if (!target) continue
    try {
      await target.click()
    } catch (err) {
      // Only a button that left the page is expected. One that is still there and can't be clicked is a failure.
      if (await target.evaluate((el) => el.isConnected)) throw err
    }
    await page.waitForTimeout(20)
  }
  await summary.waitFor()
  return page.locator('.summary-grid > div span').allTextContents()
}

/** A Topic's Learn session, then a Conversation, each to its summary. */
export async function manualSummaries(page) {
  await page.locator('nav.tabs').getByRole('button', { name: 'Topics', exact: true }).click()
  await page.locator('.topic-learn').first().click()
  const topic = await toSummary(page)
  await button(page, 'Done').click()
  await page.locator('nav.tabs').getByRole('button', { name: 'Home', exact: true }).click()
  await button(page, 'Your path').click()
  await button(page, 'Conversations').click()
  await page.locator('.conversation-row').first().click()
  await button(page, 'Play with hints').click()
  const conversation = await toSummary(page)
  await button(page, 'Done').click()
  return { topic, conversation }
}

export const scenarios = {
  /** The older activities earn no daily credit, so their summaries show what was done and no XP or streak. */
  async manualActivities(open) {
    const w = await open('app')
    try {
      const page = await w.page()
      await page.goto(w.base + '?start')
      await home(page)
      assert.deepEqual(await manualSummaries(page), { topic: ['accuracy'], conversation: ['accuracy'] })
      const saved = await page.evaluate(readAll)
      const mine = saved['lingo-lite-manual'].stores
      assert.ok(mine.answers.length && mine.introductions.length && mine.sessions.length >= 2, 'the results are kept')
      assert.deepEqual(saved['lingo-lite-loop']?.stores.days ?? [], [], 'no daily credit')
      return w.problems
    } finally { await w.close() }
  },

  /** Someone new sees the landing page, and nothing is downloaded for them until they start. */
  async newcomer(open) {
    const w = await open('app')
    try {
      const page = await w.page()
      await page.goto(w.base)
      await page.waitForURL(w.base + 'welcome/')
      await page.waitForTimeout(500)
      assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0, 'nothing is saved for offline use yet')
      await page.getByRole('link', { name: 'Start learning', exact: true }).first().click()
      await home(page)
      const seen = await asked(page)
      assert.deepEqual([seen.persist, seen.workers], [1, 1], 'asks once to keep the storage and once to work offline')
      assert.ok(!seen.shown.includes('A new learning path'), `no notice: ${seen.shown}`)
      const state = (await page.evaluate(readAll))[JOURNAL].stores.transition[0]
      assert.deepEqual([state.ready, state.acknowledged], [true, false])
      return w.problems
    } finally { await w.close() }
  },

  /** The notice in its approved words, reference before deciding, and Home afterwards for someone with no entry flag. */
  async returningLearner(open) {
    const w = await open('app')
    try {
      await seedLive(await w.bare())
      const page = await w.page()
      await page.goto(w.base)
      await page.getByRole('heading', { name: 'A new learning path' }).waitFor()
      const text = await words(page)
      for (const line of [
        'To start the new learning path, Lingo Lite will permanently delete your previous learning history on this device.',
        'This includes lesson and review progress, Conversation history, XP and Stars, streaks and achievements across your languages.',
        'Phrases you ignored will appear again.',
        'Your settings, Focus phrases, saved reference preferences and downloads will stay. Deleted history cannot be restored.',
      ]) assert.ok(text.includes(line), line)
      assert.doesNotMatch(text, /fixture|R12|lingo-lite/, 'no test wording')
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), 'A new learning path')
      const before = (await page.evaluate(readAll))['lingo-lite']
      await button(page, 'Open reference').click()
      await page.getByRole('searchbox', { name: 'Search phrases' }).fill('toilet')
      assert.deepEqual((await page.evaluate(readAll))['lingo-lite'], before, 'looking something up deletes nothing')
      assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.started')), null)
      await button(page, 'Continue to the new path').click()
      await home(page)
      assert.equal(page.url(), w.base, 'Home, not the landing page')
      const after = await page.evaluate(readAll)
      assert.deepEqual(after['lingo-lite'], FENCE)
      const kept = after['lingo-lite-manual'].stores
      assert.deepEqual([kept.settings, kept.focus], [before.stores.settings, before.stores.focus])
      assert.ok(!('ignored' in kept) && !kept.introductions.length && !kept.answers.length)
      await button(page, 'Phrasebook').click()
      assert.equal(await page.locator('.ignore-toggle, .row.ignored').count(), 0, 'no Ignore')
      // Every later start is an ordinary one: no notice, and the gate isn't seen unless the device is slow.
      await page.goto(w.base)
      await home(page)
      const { shown } = await asked(page)
      assert.ok(!shown.some((title) => /learning path|can’t open|Reset/.test(title)), String(shown))
      return w.problems
    } finally { await w.close() }
  },

  /** Reset leads to a fresh Home too, even if the entry flag is gone. */
  async resetGoesHome(open) {
    const w = await open('app')
    try {
      const page = await w.page()
      await page.goto(w.base + '?start')
      await home(page)
      await button(page, 'Phrasebook').click()
      await page.getByRole('button', { name: /put in focus/i }).first().click()
      await page.getByRole('button', { name: /in focus.*take it out/i }).first().waitFor()
      await button(page, 'Settings').click()
      await page.evaluate(() => localStorage.removeItem('lingo-lite.started'))
      await button(page, 'Reset').click()
      await button(page, 'Delete everything').click()
      await home(page)
      assert.equal(page.url(), w.base)
      const saved = await page.evaluate(readAll)
      assert.deepEqual(saved['lingo-lite-manual'].stores.focus, [])
      assert.deepEqual(saved[JOURNAL].stores.transition.find((r) => r.epoch === 'manual-reset'), { epoch: 'manual-reset', generation: 1, pending: false })
      return w.problems
    } finally { await w.close() }
  },

  /** The recovery build on a device that never accepted the notice: the old history stays exactly as it is. */
  async recoveryChangesNothing(open) {
    const w = await open('recovery')
    try {
      const bare = await w.bare()
      await seedLive(bare)
      const before = await bare.evaluate(readAll)
      const page = await w.page()
      await page.goto(w.base + '#stats')
      await page.getByRole('heading', { name: 'Lingo Lite recovery' }).waitFor()
      await page.getByRole('status').filter({ hasText: 'No saved transition record is available.' }).waitFor()
      await page.getByRole('heading', { name: 'Phrasebook', exact: true }).waitFor()
      await button(page, 'Help').waitFor()
      for (const name of ['Settings', 'Stats', 'Continue', 'Continue to the new path']) assert.equal(await button(page, name).count(), 0, name)
      assert.doesNotMatch(await words(page), /fixture|R12/)
      assert.deepEqual(await bare.evaluate(readAll), before, 'history from the old app is intact')
      return w.problems
    } finally { await w.close() }
  },
}

export { button, asked, home, JOURNAL }
