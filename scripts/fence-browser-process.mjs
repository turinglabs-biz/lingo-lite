import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'

/** Records every IndexedDB open and write an old shell tries and how the browser answered. It changes no behaviour. */
export function watchWrites() {
  window.writes = { landed: 0, refused: [], opened: [] }
  const transaction = IDBDatabase.prototype.transaction
  IDBDatabase.prototype.transaction = function (stores, mode, ...rest) {
    try {
      const tx = transaction.call(this, stores, mode, ...rest)
      if (mode === 'readwrite') tx.addEventListener('complete', () => window.writes.landed++)
      return tx
    } catch (err) {
      if (mode === 'readwrite') window.writes.refused.push(err.name)
      throw err
    }
  }
  const open = IDBFactory.prototype.open
  IDBFactory.prototype.open = function (name, ...rest) {
    window.writes.opened.push(name)
    return open.call(this, name, ...rest)
  }
}

/** Every process started by this script's browser, found by its profile path, killed without a chance to tidy up. */
export function killBrowser(profile) {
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

export async function openTabs(w, settingsControl = '#hangul-first') {
  const lesson = await w.enter()
  await w.study(lesson)
  const settings = await w.enter()
  await w.tab(settings, 'Settings')
  await settings.locator(settingsControl).waitFor()
  const reset = await w.enter()
  await w.tab(reset, 'Settings')
  await reset.getByRole('button', { name: 'Reset', exact: true }).click()
  const tabs = { lesson, settings, reset }
  if (w.shell.schema >= 4) {
    tabs.focus = await w.enter()
    await w.tab(tabs.focus, 'Phrasebook')
    await tabs.focus.locator('.focus-pin').first().waitFor()
  }
  return tabs
}

/** What a learner can still press in tabs that were already open when the storage changed. */
export async function pressEverything(tabs) {
  const pressed = []
  const press = async (label, page, act) => {
    try {
      await act(page)
      pressed.push(label)
    } catch {
      pressed.push(`${label} (control gone)`)
    }
    await page.waitForTimeout(250)
  }
  const quick = { timeout: 1500 }
  await press('answer', tabs.lesson, (p) => p.locator('.options button').first().click(quick))
  await press('next', tabs.lesson, (p) => p.getByRole('button', { name: 'Next', exact: true }).click(quick))
  await press('second answer', tabs.lesson, (p) => p.locator('.options button').first().click(quick))
  await press('setting', tabs.settings, (p) => p.locator('#hangul-first').click(quick))
  if (tabs.focus) await press('focus', tabs.focus, (p) => p.locator('.focus-pin').first().click(quick))
  await press('reset', tabs.reset, (p) => p.getByRole('button', { name: 'Delete everything', exact: true }).click(quick))
  return pressed
}

/** Every way the shipped Dexie could write to `names`; returns which attempts landed. */
export async function dexieAttempts(page, names) {
  return page.evaluate(async (names) => {
    const stores = {
      settings: 'id', introductions: 'expressionId, at', cards: 'key, expressionId, due', answers: '++id, at, sessionId, expressionId', sessions: 'id, startedAt',
      stars: 'topic', focus: 'expressionId, at', ignored: 'expressionId, at', conversationCards: 'conversationId, due', conversationRuns: '++id, conversationId, endedAt', foundations: 'id',
    }
    const landed = []
    const refused = []
    const attempt = async (label, act) => {
      try {
        await act()
        landed.push(label)
      } catch (err) {
        refused.push(err.name)
      }
    }
    for (const name of names) {
      const declared = new Dexie(name)
      declared.version(8).stores(stores)
      await attempt(`${name} put`, () => declared.table('foundations').put({ id: 'greetings' }))
      await attempt(`${name} bulkPut`, () => declared.table('answers').bulkPut([{ at: 1 }, { at: 2 }]))
      await attempt(`${name} transaction`, () => declared.transaction('rw', ['cards', 'sessions'], () => declared.table('sessions').put({ id: 'x' })))
      await attempt(`${name} reset`, () => declared.table('focus').clear())
      declared.close()
      const open = new Dexie(name)
      await attempt(`${name} unversioned`, async () => {
        await open.open()
        if (!open.tables.length) throw Object.assign(new Error(), { name: 'NoTables' })
        await open.table('foundations').put({ id: 'x' })
      })
      open.close()
    }
    return { landed, refused }
  }, names)
}
