// Ticket 11 end to end, in Chromium at phone width, on the private pack test build (npm run test:packs:browser builds
// it: dist-packs, with the Lab test pack served beside the app by this local server only).
// - The production build (dist) lists no pack but Korean and contains no Lab file or text; the landing page loads no
//   pack, and no service worker.
// - Download readiness: the Lab pack is "Not downloaded", then shows a failure with a retry when a file is cut off,
//   when the app closes mid-download and when a file arrives damaged. It is never selectable until a retry completes
//   and every check passed; the retry keeps what already passed.
// - Offline switching: with the network off, switch Korean → Lab → Korean. Each pack shows its own text for the same
//   local id (hello), plays its own Clips at both speeds, has its own review queue, its own mastery and its own
//   Conversation state for the same Conversation id (ko-take-taxi). Korean Progress is untouched by Lab study.
// - One Stats view: Phrases learned counts each language's Expression once (a lapse doesn't remove or re-add it),
//   a mixed-language day counts once toward the streak, Practice time adds up, and the totals are identical whichever
//   pack is in use. Home's Learned tile is that same count, and neither it nor the header's Streak and XP ever show the
//   active pack's numbers alone while the shared Stats load. A pack that lost its files, failed a retry or lost its
//   install record keeps its stored Progress, still counted.
// Local only: every request outside the loopback server fails the run. No TTS, no secrets, no external service.
// Not covered here (real device checks): iPhone Safari and the installed PWA, VoiceOver, airplane mode on hardware.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { labContent, labFiles, labManifest } from './lab-pack.ts'
import { expressionById } from '../src/catalog/index.ts'

// 0. Nothing of the Lab pack is in the production output.
function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(d => (d.isDirectory() ? filesUnder(join(dir, d.name)) : [join(dir, d.name)]))
}
assert.ok(existsSync('dist/index.html'), 'run npm run build first (npm run test:packs:browser does)')
assert.ok(!existsSync('dist/packs'), 'production output has no packs folder')
for (const f of filesUnder('dist').filter(f => /\.(js|html|json|webmanifest)$/.test(f))) {
  const text = readFileSync(f, 'utf8')
  for (const marker of ['Lab test pack', 'packs/lab/', 'LAB·']) assert.ok(!text.includes(marker), `${f} mentions ${marker}`)
}
const privateJs = filesUnder('dist-packs/assets').filter(f => f.endsWith('.js')).map(f => readFileSync(f, 'utf8')).join('\n')
assert.ok(privateJs.includes('packs/lab/manifest.json'), 'the private build lists the Lab pack')
assert.ok(!readFileSync('dist-packs/sw.js', 'utf8').includes('packs/lab'), 'no pack file is precached')

const files = labFiles()
const manifest = labManifest(files)
const lab = id => labContent.expressions.find(e => e.id === id)
const hangul = id => expressionById.get(id).hangul

// Faults on the local pack server, by path: cut the connection, hold the response until released, or send wrong bytes.
// (Faults live in the server, not in Playwright routing: routing makes Chromium bypass the service worker.)
const faults = new Map()
// What the server really saw: every pack file asked for, each request it is holding, each damaged answer it sent.
const asked = []
const holding = []
const damagedSent = []
const faulty = {
  name: 'pack-faults',
  configurePreviewServer(s) {
    s.middlewares.use((req, res, next) => {
      const path = new URL(req.url, 'http://x').pathname
      const fault = faults.get(path)
      if (path.startsWith('/packs/lab/1/')) asked.push(path)
      if (!fault) return next()
      if (fault === 'drop') return req.socket.destroy()
      if (fault === 'damage') return res.end('not the clip', () => damagedSent.push(path))
      holding.push(path)
      fault.then(() => req.socket.destroy())
    })
  },
}
const server = await preview({ build: { outDir: 'dist-packs' }, plugins: [faulty], preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
const DAY = 86_400_000
let browser
const out = {}
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  // Every request is recorded; any beyond the loopback server fails the run.
  const outside = []
  const requests = []
  context.on('request', r => {
    if (!r.url().startsWith(base)) outside.push(r.url())
    requests.push(new URL(r.url()).pathname)
  })
  const errors = []
  const open = async () => {
    const p = await context.newPage()
    p.on('pageerror', err => errors.push(err.message))
    p.setDefaultTimeout(15000)
    return p
  }
  let page = await open()
  await context.addInitScript(() => {
    // Every Clip that played to its end, with its length.
    window.endedClips = []
    const NativeAudio = window.Audio
    window.Audio = function (...args) {
      const audio = new NativeAudio(...args)
      audio.addEventListener('ended', () => window.endedClips.push({ path: new URL(audio.currentSrc).pathname, duration: audio.duration }))
      return audio
    }
    // Every value the header badges and Home's Learned tile ever showed on this page, so a number that flashed while
    // the shared Stats were still loading is caught.
    window.seen = { header: [], learned: [] }
    new MutationObserver(() => {
      const header = document.querySelector('.app-header .badges')?.textContent
      if (header && window.seen.header.at(-1) !== header) window.seen.header.push(header)
      const tile = [...document.querySelectorAll('.home-stats div')].find(d => d.textContent.endsWith('Learned'))
      const learned = tile?.querySelector('b')?.textContent
      if (learned && window.seen.learned.at(-1) !== learned) window.seen.learned.push(learned)
    }).observe(document, { subtree: true, childList: true, characterData: true })
  })
  const seen = () => page.evaluate(() => window.seen)
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const click = (name, scope) => button(name, scope).click()
  const visible = (text, scope = page) => scope.getByText(text, { exact: true }).first().waitFor()
  const tab = name => page.locator('nav.tabs').getByRole('button', { name, exact: true }).click()
  async function hear(control, path) {
    await page.evaluate(() => { window.endedClips = [] })
    await control.click()
    await page.waitForFunction(p => window.endedClips.some(c => c.path === p), path, { timeout: 20000 })
    return page.evaluate(p => window.endedClips.find(c => c.path === p).duration, path)
  }
  const idb = (name, fn, arg) => page.evaluate(async ([name, fn, arg]) => {
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open(name)
      r.onsuccess = () => resolve(r.result)
      r.onerror = () => reject(r.error)
    })
    const all = store => new Promise(resolve => {
      const r = db.transaction(store).objectStore(store).getAll()
      r.onsuccess = () => resolve(r.result)
    })
    const put = (store, rows) => new Promise((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite')
      for (const row of rows) tx.objectStore(store).put(row)
      tx.oncomplete = resolve
      tx.onerror = () => reject(tx.error)
    })
    try {
      return await new Function('db', 'all', 'put', 'arg', `return (${fn})(db, all, put, arg)`)(db, all, put, arg)
    } finally {
      db.close()
    }
  }, [name, fn.toString(), arg])
  const dump = name => idb(name, async (db, all) => {
    const o = {}
    for (const s of db.objectStoreNames) o[s] = await all(s)
    return o
  })
  const KO = 'lingo-lite'
  const LAB = 'lingo-lite.pack.lab'
  const status = id => page.locator(`li[data-pack="${id}"] .pack-status`).textContent()
  // Retries the Lab download and waits until `reached(status)`. A retry covers many files, so its deadline is on
  // progress: 15 s without another file finishing fails, and so does 90 s in all. Ending any other way fails at once.
  const STALLED_MS = 15_000
  const CAP_MS = 90_000
  async function retryUntil(goal, reached) {
    const before = await status('lab')
    await click('Retry Lab test pack')
    const started = Date.now()
    let progressed = started
    let most = -1
    for (;;) {
      const text = await status('lab')
      if (reached(text)) return
      if (text !== before && !text.startsWith('Downloading')) throw new Error(`Waiting for ${goal}, the download ended: ${text}`)
      const done = Number(/^Downloading · (\d+) of /.exec(text)?.[1] ?? -1)
      const now = Date.now()
      if (done > most) {
        most = done
        progressed = now
      }
      if (now - progressed > STALLED_MS) throw new Error(`Waiting for ${goal}, no file finished in ${STALLED_MS} ms: ${text}`)
      if (now - started > CAP_MS) throw new Error(`Waiting for ${goal}, not there after ${CAP_MS} ms: ${text}`)
      await page.waitForTimeout(50)
    }
  }
  const hero = () => page.locator('.home-hero h1').textContent()
  async function settings() {
    await tab('Settings')
    await page.getByRole('heading', { name: 'Language', exact: true }).waitFor()
  }
  async function stats() {
    await tab('Stats')
    const tiles = await page.locator('.stat-grid').first().locator('div').evaluateAll(ds => ds.map(d => d.textContent))
    const header = await page.locator('.app-header .badges').textContent()
    return { tiles, header }
  }
  const tile = (s, label) => s.tiles.find(t => t.endsWith(label))?.slice(0, -label.length)

  // 1. A new visitor's landing page loads no pack and no Lab state.
  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
  await page.waitForLoadState('networkidle')
  assert.ok(!requests.some(p => p.includes('/packs/')), 'the landing page loads no pack')
  assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.packs')), null)
  await page.getByRole('link', { name: 'Start learning', exact: true }).click()
  await page.waitForURL(base)
  assert.equal(await hero(), '안녕하세요!')
  assert.ok(!requests.some(p => p.includes('/packs/')), 'opening the app in Korean loads no pack')

  // The app's service worker takes over, so the app itself loads offline later. Reopen the app as a learner would
  // (Playwright's Chromium never hands the first page to the worker; a page opened after activation is controlled).
  await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 90000 })
  const first = page
  for (let tries = 0; ; tries++) {
    const next = await open()
    await next.goto(base)
    await next.locator('.home-hero h1').waitFor()
    if (await next.evaluate(() => !!navigator.serviceWorker.controller)) {
      page = next
      break
    }
    await next.close()
    if (tries === 10) throw new Error('The service worker never controlled the page: offline switching cannot be checked in this browser')
    await first.waitForTimeout(1000)
  }
  await first.close()
  assert.equal(await hero(), '안녕하세요!')

  // 2. Existing Korean learning, as a returning learner would have it: two Learned phrases, one review due, the taxi
  // Conversation in its schedule, and a finished session yesterday.
  const now = Date.now()
  const card = (id, fields) => ({
    key: `${id}:speak`, expressionId: id, direction: 'speak', difficulty: 5, scheduledDays: 10, learningSteps: 0, reps: 4, lapses: 0, ...fields,
  })
  const koreanSeed = {
    introductions: ['hello', 'thank-you', 'how-much'].map(id => ({ expressionId: id, at: now - 20 * DAY })),
    cards: [
      card('hello', { due: now + 20 * DAY, stability: 30, state: 2, lastReview: now - DAY, learnedAt: now - 10 * DAY }),
      card('thank-you', { due: now + 20 * DAY, stability: 30, state: 2, lastReview: now - DAY, learnedAt: now - 9 * DAY }),
      card('how-much', { due: now - 3600_000, stability: 1, state: 2, lastReview: now - 2 * DAY }),
    ],
    conversationCards: [{ conversationId: 'ko-take-taxi', due: now + 5 * DAY, stability: 3.5, difficulty: 5, scheduledDays: 5, learningSteps: 0, reps: 1, lapses: 0, state: 2, lastReview: now - DAY }],
    sessions: [{ id: 'ko-yesterday', type: 'review', startedAt: now - DAY - 180_000, endedAt: now - DAY, practiceMs: 180_000, lastInputAt: now - DAY }],
  }
  await idb(KO, async (db, all, put, seed) => { for (const [s, rows] of Object.entries(seed)) await put(s, rows) }, koreanSeed)
  await page.reload()
  assert.equal(await page.locator('.home-stats div', { hasText: 'reviews due' }).locator('b').textContent(), '1')
  const koreanBefore = await dump(KO)

  // 3. Settings: Korean is built in and ready offline; the Lab pack is offered but not downloaded, and can't be used.
  await settings()
  await page.waitForFunction(() => document.querySelector('li[data-pack="ko"] .pack-status')?.textContent.includes('ready offline'))
  assert.equal(await status('ko'), 'Built in · ready offline')
  await page.locator('li[data-pack="ko"]').getByText('In use', { exact: true }).waitFor()
  assert.equal(await status('lab'), 'Not downloaded')
  assert.equal(await button('Use Lab test pack').count(), 0)

  // 4. Interrupted: one Clip is cut off mid-download. A clear failure and a retry; never ready, never selectable.
  const cut = '/packs/lab/1/audio/male/thank-you.slow.wav'
  faults.set(cut, 'drop')
  await click('Download Lab test pack')
  await page.waitForFunction(() => document.querySelector('li[data-pack="lab"] .pack-status')?.textContent.startsWith('Download failed'))
  assert.equal(await status('lab'), 'Download failed · The download stopped: check your connection and retry.')
  await button('Retry Lab test pack').waitFor()
  assert.equal(await button('Use Lab test pack').count(), 0, 'a failed pack is not selectable')
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('lingo-lite.packs'))).lab.state, 'failed')
  faults.delete(cut)

  // 5. Interrupted by closing the app while a file is still coming: after reopening it is a failure with a retry.
  let release
  const held = new Promise(resolve => { release = resolve })
  const slow = '/packs/lab/1/audio/female/stop-here.wav'
  faults.set(slow, held)
  // Files come one at a time, so with this one held exactly the files before it are done.
  const doneBefore = manifest.files.findIndex(f => '/packs/lab/1/' + f.path === slow)
  const midway = `Downloading · ${doneBefore} of ${manifest.files.length} files`
  assert.equal(midway, 'Downloading · 61 of 77 files')
  await retryUntil('the held file', text => text === midway && holding.includes(slow))
  out.midDownload = await status('lab')
  assert.equal(out.midDownload, midway)
  assert.deepEqual(holding, [slow], 'the server is holding that one request')
  // The app is closed outright mid-download, then opened again.
  await page.close()
  page = await open()
  await page.goto(base)
  await settings()
  // Reopened, it is a failure with a retry, never "downloading" with nothing running.
  out.afterClose = await status('lab')
  assert.equal(out.afterClose, 'Download failed · The download was interrupted. Retry to finish it.')
  await button('Retry Lab test pack').waitFor()
  assert.equal(await button('Use Lab test pack').count(), 0)
  release()
  faults.delete(slow)

  // 6. Damaged: the last file arrives with the wrong bytes. Its check fails and nothing is reported ready.
  const last = manifest.files.at(-1).path
  const damaged = '/packs/lab/1/' + last
  faults.set(damaged, 'damage')
  const failedCheck = `Download failed · A file failed its check (${last}). Retry the download.`
  await retryUntil('the damaged file to fail its check', text => text === failedCheck)
  assert.equal(await status('lab'), failedCheck)
  assert.equal(await button('Use Lab test pack').count(), 0)
  assert.deepEqual(damagedSent, [damaged], 'the server sent the wrong bytes, once')
  // Every other file is kept with its right bytes; the damaged one is not kept.
  const kept = await page.evaluate(async () => {
    const cache = await caches.open('lingo-lite-pack-lab-1')
    return Promise.all((await cache.keys()).map(async r => {
      const digest = await crypto.subtle.digest('SHA-256', await (await cache.match(r)).arrayBuffer())
      return [new URL(r.url).pathname, [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')]
    }))
  })
  assert.equal(kept.length, 76)
  assert.deepEqual(Object.fromEntries(kept), Object.fromEntries(manifest.files.slice(0, -1).map(f => ['/packs/lab/1/' + f.path, f.sha256])))
  faults.delete(damaged)

  // 7. Retry completes: ready offline only now, after every file passed its check. Files that already passed are kept.
  const before = requests.length
  const askedBefore = asked.length
  await click('Retry Lab test pack')
  await button('Use Lab test pack').waitFor()
  assert.match(await status('lab'), /^Ready offline · \d+ KB$/)
  const fetched = requests.slice(before).filter(p => p.startsWith('/packs/lab/1/'))
  assert.ok(fetched.length < files.size, `the retry fetched only what was missing (${fetched.length} of ${files.size})`)
  assert.deepEqual(asked.slice(askedBefore), [damaged], 'the retry asked the server for exactly the missing file')
  out.retryFetched = `${fetched.length} of ${files.size} files`
  const cached = await page.evaluate(async () => (await (await caches.open('lingo-lite-pack-lab-1')).keys()).map(r => new URL(r.url).pathname))
  for (const f of manifest.files) assert.ok(cached.includes('/packs/lab/1/' + f.path), f.path)
  // Choosing a language is separate from installing one: Korean is still in use.
  await page.locator('li[data-pack="ko"]').getByText('In use', { exact: true }).waitFor()

  // 8. The network goes off. Lab study is seeded as a learner would have it: hello once Learned and since lapsed (it
  // shares its id with Korean's hello), card-ok due, and a session earlier today.
  await context.setOffline(true)
  const labSeed = {
    introductions: ['hello', 'card-ok'].map(id => ({ expressionId: id, at: now - 5 * DAY })),
    cards: [
      card('hello', { due: now + DAY, stability: 1.5, state: 3, lapses: 1, lastReview: now - 2 * 3600_000, learnedAt: now - 3 * DAY }),
      card('card-ok', { due: now - 3600_000, stability: 1, state: 2, lastReview: now - 2 * DAY }),
    ],
    sessions: [{ id: 'lab-earlier', type: 'review', startedAt: now - 3600_000 - 240_000, endedAt: now - 3600_000, practiceMs: 240_000, lastInputAt: now - 3600_000 }],
  }
  await idb(LAB, async (db, all, put, seed) => { for (const [s, rows] of Object.entries(seed)) await put(s, rows) }, labSeed)
  await page.reload()
  const koreanStats = await stats()

  // 9. Switch to Lab, offline. The app restarts in the Lab pack from its cache.
  await settings()
  await click('Use Lab test pack')
  await page.waitForFunction(() => document.querySelector('.home-hero h1')?.textContent === 'LAB·HELLO')
  assert.equal(await page.locator('.home-hero h1').getAttribute('lang'), 'x-lab')
  // Its own review queue: card-ok only, never Korean's how-much. Learned is the shared Phrases learned: Korean hello and
  // thank-you, and Lab hello (once Learned, since lapsed, still counted once). It never showed a Lab-only number, and
  // the header never showed Lab-only Streak or XP while the shared Stats loaded.
  assert.equal(await page.locator('.home-stats div', { hasText: 'reviews due' }).locator('b').textContent(), '1')
  assert.equal(await page.locator('.home-stats div', { hasText: 'Learned' }).locator('b').textContent(), '3')
  assert.deepEqual((await seen()).learned, ['3'], 'Home never showed a Lab-only Learned')
  assert.equal((await seen()).header.length, 1, `the header showed one Streak and XP: ${(await seen()).header}`)
  assert.equal(await button(/^Start Here/).count(), 0, 'Start Here is Korean content')
  await settings()
  await page.locator('li[data-pack="lab"]').getByText('In use', { exact: true }).waitFor()
  assert.equal(await page.getByText('Echo', { exact: true }).count(), 0, 'Echo is Korean-only')
  assert.equal(await page.getByText('Show Hangul first').count(), 0)
  // Stats are the same totals, not filtered by the pack in use.
  const labStats = await stats()
  assert.deepEqual(labStats, koreanStats, 'switching never filters or resets Stats')

  // 10. Lookup: the same local id shows the Lab text and plays Lab Clips at both speeds, offline.
  await tab('Phrasebook')
  await page.getByRole('searchbox').fill('hello')
  const helloRow = page.locator('li.row', { has: button('Show Hello full screen') })
  await helloRow.getByText(lab('hello').text, { exact: true }).waitFor()
  assert.equal(await page.getByText(hangul('hello')).count(), 0, 'no Korean text in the Lab pack')
  const voiceOf = async () => (await page.evaluate(() => window.endedClips.at(-1)?.path ?? ''))
  await page.evaluate(() => { window.endedClips = [] })
  await helloRow.getByRole('button', { name: 'Play', exact: true }).click()
  await page.waitForFunction(() => window.endedClips.some(c => c.path.startsWith('/packs/lab/1/audio/') && c.path.endsWith('/hello.wav')))
  const normalPath = await voiceOf()
  const voice = normalPath.split('/')[5]
  const normal = await page.evaluate(() => window.endedClips.at(-1).duration)
  const slowLength = await hear(helloRow.getByRole('button', { name: 'Play slowly', exact: true }), `/packs/lab/1/audio/${voice}/hello.slow.wav`)
  assert.ok(Math.abs(slowLength - normal / 0.75) < 0.02, `the Slow Clip is 0.75× speed (${normal}s, ${slowLength}s)`)
  out.labClips = `${normalPath} ${normal.toFixed(2)}s, slow ${slowLength.toFixed(2)}s`
  // Help, one tap away, is the Lab pack's own.
  await page.locator('.help-button').first().click()
  const help = page.getByRole('dialog', { name: 'Help' })
  await visible('Lab help', help)
  await help.getByText(lab('once-more').text, { exact: true }).waitFor()
  await page.keyboard.press('Escape')

  // 11. A Lab review, offline: only Lab options, and only the Lab card changes.
  await tab('Home')
  await click('Continue · review 1')
  await visible('Say it')
  await click('I said it, show options')
  const options = await page.locator('.option').allTextContents()
  assert.equal(options.length, 4)
  for (const o of options) assert.ok(o.includes('LAB·'), 'Lab options only: ' + o)
  await page.locator('.option').filter({ hasText: lab('card-ok').text }).click()
  await click('Next')
  await visible('Well done!')
  await click('Done')
  let labDb = await dump(LAB)
  assert.ok(labDb.cards.find(c => c.key === 'card-ok:speak').reps > 4, 'the Lab card was graded')
  assert.equal(labDb.answers.length, 1)

  // 12. A Lab Conversation with the same id as a Korean one, Guided, offline: it gets its own schedule.
  await click('Conversations')
  await click(/^Lab taxi/)
  await click('Play with hints')
  const taxi = labContent.conversations[0]
  for (;;) {
    const state = await page.waitForFunction(() => {
      if ([...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Finish')) return 'end'
      const panel = document.querySelector('.reply-panel')
      if (panel && !panel.querySelector('.option:disabled')) return panel.dataset.turn
      const next = [...document.querySelectorAll('.session button.primary-action')].find(b => b.textContent.trim() === 'Next' && !b.closest('.reply-panel'))
      return next ? 'line' : false
    }).then(h => h.jsonValue())
    if (state === 'end') break
    if (state === 'line') { await click('Next'); continue }
    const turn = taxi.turns[state]
    const panel = page.locator(`.reply-panel[data-turn="${state}"]`)
    if (turn.kind === 'catch') await panel.getByRole('button', { name: turn.answer, exact: true }).click()
    else {
      await click('I said it, show options', panel)
      for (const o of await panel.locator('.option').allTextContents()) assert.ok(o.includes('LAB·'), state + ': ' + o)
      await panel.locator('.option').filter({ hasText: lab(turn.accepted[0].expressionId).text }).click()
    }
    await panel.getByRole('button', { name: 'Next', exact: true }).click()
    await page.waitForFunction(t => document.querySelector('.reply-panel')?.dataset.turn !== t, state)
  }
  await click('Finish')
  await visible('Well done!')
  await click('Done')
  await click('Back to Conversations')
  await click('Back to Home')
  labDb = await dump(LAB)
  assert.deepEqual(labDb.conversationCards.map(c => c.conversationId), ['ko-take-taxi'])
  assert.equal(labDb.conversationRuns.length, 1)
  const labSessions = labDb.sessions.filter(s => s.endedAt)
  assert.equal(labSessions.length, 3, 'seeded, review and Conversation')

  // Korean is untouched by all of it: same cards, schedules, Conversation state and sessions.
  assert.deepEqual(await dump(KO), koreanBefore, 'Lab study never changes Korean Progress')

  // 13. Back to Korean, offline: its own text, Clips, queue and Conversation state, as they were.
  await settings()
  await click('Use Korean')
  await page.waitForFunction(() => document.querySelector('.home-hero h1')?.textContent === '안녕하세요!')
  assert.equal(await page.locator('.home-stats div', { hasText: 'reviews due' }).locator('b').textContent(), '1')
  assert.equal(await page.locator('.home-stats div', { hasText: 'Learned' }).locator('b').textContent(), '3')
  assert.deepEqual((await seen()).learned, ['3'], 'Home never showed a Korean-only Learned')
  assert.equal((await seen()).header.length, 1, `the header showed one Streak and XP: ${(await seen()).header}`)
  await tab('Phrasebook')
  await page.getByRole('searchbox').fill('hello')
  const koHello = page.locator('li.row', { has: button('Show Hello full screen') })
  await koHello.getByText(hangul('hello'), { exact: true }).waitFor()
  assert.equal(await page.getByText(lab('hello').text).count(), 0, 'no Lab text in Korean')
  await page.evaluate(() => { window.endedClips = [] })
  await koHello.getByRole('button', { name: 'Play', exact: true }).click()
  await page.waitForFunction(() => window.endedClips.some(c => /^\/audio\/(female|male)\/hello\.mp3$/.test(c.path)))
  const koVoice = (await voiceOf()).split('/')[2]
  await hear(koHello.getByRole('button', { name: 'Play slowly', exact: true }), `/audio/${koVoice}/hello.slow.mp3`)

  // A Korean review today too: a mixed-language day.
  await tab('Home')
  await click('Continue · review 1')
  await visible('Say it in Korean')
  await click('I said it, show options')
  for (const o of await page.locator('.option').allTextContents()) assert.ok(!o.includes('LAB·'), 'Korean options only: ' + o)
  await page.locator('.option').filter({ hasText: hangul('how-much') }).click()
  await click('Next')
  await visible('잘했어요!')
  await click('Done')
  const koreanAfter = await dump(KO)
  assert.deepEqual(koreanAfter.conversationCards, koreanBefore.conversationCards, 'Korean taxi schedule unchanged')
  assert.deepEqual(koreanAfter.cards.find(c => c.key === 'hello:speak'), koreanBefore.cards.find(c => c.key === 'hello:speak'))

  // 14. One Stats view: 2 Korean + 1 Lab phrase learned (hello once per language, the lapse changes nothing), the streak
  // is 2 (Korean yesterday; Lab and Korean today count once), and Practice time is 3 + 4 minutes plus today's sessions.
  const final = await stats()
  assert.equal(tile(final, 'phrases learned'), '3')
  assert.equal(tile(final, 'day streak'), '2')
  assert.equal(tile(final, 'longest streak'), '2')
  const allSessions = [...koreanAfter.sessions, ...(await dump(LAB)).sessions]
  const practiceMs = allSessions.reduce((n, s) => n + s.practiceMs, 0)
  const minutes = Math.round(practiceMs / 60_000)
  assert.equal(tile(final, 'practice time'), `${minutes} min`)
  assert.ok(minutes >= 7, 'Korean and Lab time add up')
  const answers = koreanAfter.answers.length + (await dump(LAB)).answers.length
  assert.equal(tile(final, 'answers'), String(answers))
  assert.match(final.header, /^2\d+ XP$/)
  // And from the Lab pack again, offline: the very same totals.
  await settings()
  await click('Use Lab test pack')
  await page.waitForFunction(() => document.querySelector('.home-hero h1')?.textContent === 'LAB·HELLO')
  assert.deepEqual(await stats(), final, 'the same Stats in either pack')
  assert.deepEqual((await seen()).header, [final.header], 'the header showed only the shared Streak and XP')
  out.stats = final.tiles.join(' | ')

  // 15. A Lab pack whose files are gone is never used half-working: the app falls back to Korean and offers a retry.
  // What was learned in it stays stored and counted, through the fallback, a failed retry and a lost install record.
  const labStored = await dump(LAB)
  const koreanStored = await dump(KO)
  const sharedAgain = async (why) => {
    await tab('Home')
    assert.equal(await page.locator('.home-stats div', { hasText: 'Learned' }).locator('b').textContent(), '3', why)
    assert.deepEqual(await stats(), final, why)
  }
  await page.evaluate(async () => {
    const cache = await caches.open('lingo-lite-pack-lab-1')
    await cache.delete(new URL('packs/lab/1/audio/male/hello.wav', location.href).href)
  })
  await page.reload()
  await page.waitForFunction(() => document.querySelector('.home-hero h1')?.textContent === '안녕하세요!')
  await settings()
  assert.equal(await status('lab'), 'Download failed · Some of its files are gone from this device. Download it again.')
  await sharedAgain('Lab learning still counts after its files are gone')
  // A retry while still offline fails, and changes nothing that was learned.
  await settings()
  await click('Retry Lab test pack')
  await page.waitForFunction(() => document.querySelector('li[data-pack="lab"] .pack-status')?.textContent.startsWith('Download failed'))
  out.offlineRetry = await status('lab')
  await sharedAgain('Lab learning still counts after a failed retry')
  // Even with no install record at all (site storage for the record cleared), the Lab database is read.
  await page.evaluate(() => localStorage.removeItem('lingo-lite.packs'))
  await page.reload()
  await page.locator('.home-hero h1').waitFor()
  await sharedAgain('Lab learning still counts with no install record')
  assert.deepEqual(await dump(LAB), labStored, 'losing the pack never deletes or resets its Progress')
  assert.deepEqual(await dump(KO), koreanStored, 'nor Korean Progress')
  await context.setOffline(false)

  assert.deepEqual(outside, [], 'no request beyond the local server')
  assert.deepEqual(errors, [], 'no page errors')
  console.log('Pack browser checks passed (offline switching on a service-worker-controlled page, loopback only):')
  for (const [k, v] of Object.entries(out)) console.log(`  ${k}: ${v}`)
} finally {
  await browser?.close()
  await new Promise(resolve => server.httpServer.close(resolve))
}
