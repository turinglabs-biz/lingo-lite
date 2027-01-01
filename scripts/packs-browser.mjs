// Language packs end to end, in Chromium at phone width, on the release source built with the private test packs (npm run
// test:packs:browser builds it: .cache/release-packs-dist, with the packs served beside the app by this local server only).
// - The release (dist) lists no pack but Korean and contains no Lab file or text; the landing page loads no pack.
// - Download readiness: the Lab pack is "Not downloaded", then shows a failure with a retry when a file is cut off,
//   when the app closes mid-download and when a file arrives damaged. It is never selectable until a retry completes
//   and every check passed; the retry keeps what already passed.
// - Offline switching: with the network off, switch Korean → Lab → Korean. Each pack shows its own text for the same
//   local id (hello), plays its own Clips at both speeds, has its own reviews and its own Conversation state for the same
//   Conversation id (ko-take-taxi). Korean Progress is untouched by Lab study. A lost install record deletes nothing.
// What the new Home and calendar changed is checked in scripts/loop-browser.mjs instead: one practised day and one
// celebration across languages (threeLanguages), a pack whose files are gone (missingFiles), leaving a download
// (languageDownloads) and Quiet in two languages (quietTwoPacks). The old Learned, XP and total tiles no longer exist.
// Local only: every request outside the loopback server fails the run. No TTS, no secrets, no external service.
// Not covered here (real device checks): iPhone Safari and the installed PWA, VoiceOver, airplane mode on hardware.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { labContent, labFiles, labManifest } from './lab-pack.ts'
import { readAll } from './relaunch-scenarios.mjs'
import { expressionById } from '../src/catalog/index.ts'
import { newConversationCard, newDirectionCard } from '../src/domain/scheduler.ts'

const PACKS = '.cache/release-packs-dist'

// 0. Nothing of the Lab pack is in the release.
function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(d => (d.isDirectory() ? filesUnder(join(dir, d.name)) : [join(dir, d.name)]))
}
for (const dir of ['dist', PACKS]) assert.ok(existsSync(join(dir, 'index.html')), `${dir} is missing: run npm run build and build:packs first (npm run test:packs:browser does)`)
assert.ok(!existsSync('dist/packs'), 'production output has no packs folder')
for (const f of filesUnder('dist').filter(f => /\.(js|html|json|webmanifest)$/.test(f))) {
  const text = readFileSync(f, 'utf8')
  for (const marker of ['Lab test pack', 'packs/lab/', 'LAB·']) assert.ok(!text.includes(marker), `${f} mentions ${marker}`)
}
const privateJs = filesUnder(join(PACKS, 'assets')).filter(f => f.endsWith('.js')).map(f => readFileSync(f, 'utf8')).join('\n')
assert.ok(privateJs.includes('packs/lab/manifest.json'), 'the private build lists the Lab pack')
assert.ok(!readFileSync(join(PACKS, 'sw.js'), 'utf8').includes('packs/lab'), 'no pack file is precached')

const files = labFiles()
const manifest = labManifest(files)
const ROOT = `/packs/lab/${labContent.version}/`
const CACHE = `lingo-lite-pack-lab-${labContent.version}`
const LAB = 'Lab test pack'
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
      if (path.startsWith(ROOT)) asked.push(path)
      if (!fault) return next()
      if (fault === 'drop') return req.socket.destroy()
      if (fault === 'damage') return res.end('not the clip', () => damagedSent.push(path))
      holding.push(path)
      fault.then(() => req.socket.destroy())
    })
  },
}
const server = await preview({ build: { outDir: PACKS }, plugins: [faulty], preview: { host: '127.0.0.1', port: 0, open: false } })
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
  })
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
  /** One language's own two databases: the path's, and the Progress its other screens use. */
  const names = { ko: ['lingo-lite-loop.ko', 'lingo-lite-manual'], lab: ['lingo-lite-loop.lab', 'lingo-lite-manual.pack.lab'] }
  async function dump(pack) {
    const all = await page.evaluate(readAll)
    const [loop, manual] = names[pack].map(name => all[name].stores)
    return { loop, manual }
  }
  const put = (name, rows) => page.evaluate(async ([name, rows]) => {
    const db = await new Promise((resolve, reject) => { const r = indexedDB.open(name); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
    const tx = db.transaction(Object.keys(rows), 'readwrite')
    for (const [store, list] of Object.entries(rows)) for (const row of list) tx.objectStore(store).put(row)
    await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
    db.close()
  }, [name, rows])

  const picker = page => page.getByRole('dialog', { name: 'Choose a language' })
  async function openPicker() {
    await page.locator('.language-button').click()
    await picker(page).waitFor()
  }
  async function closePicker() {
    await page.keyboard.press('Escape')
    await picker(page).waitFor({ state: 'detached' })
  }
  const languageIs = name => button(`Language, ${name}`).waitFor()
  const status = id => page.locator(`li[data-pack="${id}"] .language-text .muted`).textContent()
  // Retries the Lab download and waits until `reached(status)`. A retry covers many files, so its deadline is on
  // progress: 15 s without another file finishing fails, and so does 90 s in all. Ending any other way fails at once.
  const STALLED_MS = 15_000
  const CAP_MS = 90_000
  async function retryUntil(goal, reached) {
    const before = await status('lab')
    await click(`Retry ${LAB}`)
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
  const cachedFiles = () => page.evaluate(async name => {
    const cache = await caches.open(name)
    return Object.fromEntries(await Promise.all((await cache.keys()).map(async r => {
      const digest = await crypto.subtle.digest('SHA-256', await (await cache.match(r)).arrayBuffer())
      return [new URL(r.url).pathname, [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, '0')).join('')]
    })))
  }, CACHE)

  // 1. A new visitor's landing page loads no pack and no Lab state, and neither does the app in Korean.
  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
  await page.waitForLoadState('networkidle')
  assert.ok(!requests.some(p => p.includes('/packs/')), 'the landing page loads no pack')
  assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.packs')), null)
  await page.getByRole('link', { name: 'Start learning', exact: true }).click()
  await page.waitForURL(base)
  await button('Continue').waitFor()
  const koreanHero = await page.locator('.home-hero h1').textContent()
  assert.ok(!requests.some(p => p.includes('/packs/')), 'opening the app in Korean loads no pack')
  // The app's service worker takes over, so the app itself loads offline later.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 90000 })
  await button('Continue').waitFor()

  // 2. Existing Korean learning: one review due and one not, the taxi Conversation in its schedule, a phrase in Focus.
  const now = Date.now()
  const due = (id, at) => ({ ...newDirectionCard(id, 'speak', now - 2 * DAY), due: at })
  await put('lingo-lite-loop.ko', { cards: [due('how-much', now - 3600_000), due('hello', now + 20 * DAY)] })
  await put('lingo-lite-manual', {
    focus: [{ expressionId: 'receipt', at: now - DAY }],
    introductions: [{ expressionId: 'hello', at: now - 20 * DAY }],
    conversationCards: [{ ...newConversationCard('ko-take-taxi', now - DAY), due: now + 5 * DAY }],
  })
  await page.reload()
  await click('Your path')
  await visible('1 review is due.')
  const koreanBefore = await dump('ko')

  // 3. Korean is in use; the Lab pack is offered but not downloaded, and can't be used.
  await openPicker()
  assert.equal(await status('ko'), 'In use')
  assert.equal(await status('lab'), 'Not downloaded')
  assert.equal(await button(`Switch to ${LAB}`).count(), 0)

  // 4. Interrupted: one Clip is cut off mid-download. A clear failure and a retry; never ready, never selectable.
  const cut = ROOT + 'audio/male/thank-you.slow.wav'
  faults.set(cut, 'drop')
  await click(`Download ${LAB}`)
  await button(`Retry ${LAB}`).waitFor({ timeout: 90000 })
  assert.equal(await status('lab'), 'Unavailable · The download stopped: check your connection and retry.')
  assert.equal(await button(`Switch to ${LAB}`).count(), 0, 'a failed pack is not selectable')
  assert.equal(JSON.parse(await page.evaluate(() => localStorage.getItem('lingo-lite.packs'))).lab.state, 'failed')
  faults.delete(cut)

  // 5. Interrupted by closing the app while a file is still coming: after reopening it is a failure with a retry.
  let release
  const held = new Promise(resolve => { release = resolve })
  const slow = ROOT + 'audio/female/stop-here.wav'
  faults.set(slow, held)
  // Files come one at a time, so with this one held exactly the files before it are done.
  const doneBefore = manifest.files.findIndex(f => ROOT + f.path === slow)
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
  await button('Continue').waitFor()
  await openPicker()
  // Reopened, it is a failure with a retry, never "downloading" with nothing running.
  out.afterClose = await status('lab')
  assert.equal(out.afterClose, 'Unavailable · The download was interrupted. Retry to finish it.')
  await button(`Retry ${LAB}`).waitFor()
  assert.equal(await button(`Switch to ${LAB}`).count(), 0)
  release()
  faults.delete(slow)

  // 6. Damaged: the last file arrives with the wrong bytes. Its check fails and nothing is reported ready.
  const last = manifest.files.at(-1).path
  const damaged = ROOT + last
  faults.set(damaged, 'damage')
  const failedCheck = `Unavailable · A file failed its check (${last}). Retry the download.`
  await retryUntil('the damaged file to fail its check', text => text === failedCheck)
  assert.equal(await status('lab'), failedCheck)
  assert.equal(await button(`Switch to ${LAB}`).count(), 0)
  assert.deepEqual(damagedSent, [damaged], 'the server sent the wrong bytes, once')
  // Every other file is kept with its right bytes; the damaged one is not kept.
  const hashes = Object.fromEntries(manifest.files.map(f => [ROOT + f.path, f.sha256]))
  const { [damaged]: _, ...others } = hashes
  assert.equal(Object.keys(others).length, 76)
  assert.deepEqual(await cachedFiles(), others)
  faults.delete(damaged)

  // 7. Retry completes: ready offline only now, after every file passed its check. Files that already passed are kept.
  const askedBefore = asked.length
  await click(`Retry ${LAB}`)
  await button(`Switch to ${LAB}`).waitFor()
  assert.equal(await status('lab'), 'Ready offline')
  assert.deepEqual(asked.slice(askedBefore), [damaged], 'the retry asked the server for exactly the missing file')
  out.retryFetched = `1 of ${files.size} files`
  const cached = await cachedFiles()
  for (const [path, sha] of Object.entries(hashes)) assert.equal(cached[path], sha, path)
  // Choosing a language is separate from downloading one: Korean is still in use.
  assert.equal(await status('ko'), 'In use')
  await closePicker()
  assert.deepEqual(await dump('ko'), koreanBefore, 'a download changes no Progress')

  // 8. The network goes off. Switch to Lab: the app restarts in the Lab pack from its cache.
  await context.setOffline(true)
  await openPicker()
  await click(`Switch to ${LAB}`)
  await languageIs(LAB)
  await button('Continue').waitFor()
  assert.equal(await page.locator('.home-hero h1').textContent(), labContent.path[0].title)
  assert.equal(await page.getByText(/reviews? (is|are) due/).count(), 0, 'Korean’s due review is not Lab’s')

  // 9. Its own reviews: card-ok is due, and hello, which shares its id with Korean's, is not.
  await put('lingo-lite-loop.lab', { cards: [due('card-ok', now - 3600_000), due('hello', now + DAY)] })
  await page.reload()
  await click('Your path')
  await visible('1 review is due.')
  await tab('Topics')
  await visible('Lab greetings')
  assert.equal(await page.getByRole('heading', { name: 'Start Here', exact: true }).count(), 0, 'Start Here is Korean content')
  await tab('Settings')
  await page.locator('#quiet').waitFor()
  assert.equal(await page.getByText('Echo', { exact: true }).count(), 0, 'Echo is Korean-only')
  assert.equal(await page.getByText('Show Hangul first').count(), 0)

  // 10. Lookup: the same local id shows the Lab text and plays Lab Clips at both speeds, offline.
  await tab('Phrasebook')
  await page.getByRole('searchbox').fill('hello')
  const helloRow = page.locator('li.row', { has: button('Show Hello full screen') })
  await helloRow.getByText(lab('hello').text, { exact: true }).waitFor()
  assert.equal(await page.getByText(hangul('hello')).count(), 0, 'no Korean text in the Lab pack')
  const lastClip = () => page.evaluate(() => window.endedClips.at(-1))
  await page.evaluate(() => { window.endedClips = [] })
  await helloRow.getByRole('button', { name: 'Play', exact: true }).click()
  await page.waitForFunction(root => window.endedClips.some(c => c.path.startsWith(root + 'audio/') && c.path.endsWith('/hello.wav')), ROOT)
  const normal = await lastClip()
  const voice = normal.path.split('/')[5]
  const slowLength = await hear(helloRow.getByRole('button', { name: 'Play slowly', exact: true }), `${ROOT}audio/${voice}/hello.slow.wav`)
  assert.ok(Math.abs(slowLength - normal.duration / 0.75) < 0.02, `the Slow Clip is 0.75× speed (${normal.duration}s, ${slowLength}s)`)
  out.labClips = `${normal.path} ${normal.duration.toFixed(2)}s, slow ${slowLength.toFixed(2)}s`
  // Help, one tap away, is the Lab pack's own.
  await page.locator('.help-button').first().click()
  const help = page.getByRole('dialog', { name: 'Help' })
  await visible('Lab help', help)
  await help.getByText(lab('once-more').text, { exact: true }).waitFor()
  await page.keyboard.press('Escape')
  await help.waitFor({ state: 'detached' })

  /** The one due review: think, four options of this language only, the right one, then its result. */
  async function review(id, textOf, belongs) {
    await tab('Home')
    await click('Your path')
    await click('Review due phrases')
    await click('I’ve thought or said it')
    const options = page.locator('.path-option')
    await options.first().waitFor()
    const texts = await options.allTextContents()
    assert.equal(texts.length, 4)
    for (const text of texts) assert.ok(belongs(text), 'an option of another language: ' + text)
    await options.filter({ hasText: textOf(id) }).click()
    await click('Check')
    await click('See results')
    await page.getByRole('heading', { level: 1, name: 'Review complete', exact: true }).waitFor()
    await click('Done for now')
    await button('Continue').waitFor()
  }

  // 11. A Lab review, offline: only Lab options, and only the Lab card changes.
  await review('card-ok', id => lab(id).text, text => text.includes('LAB·'))
  let labDb = await dump('lab')
  assert.deepEqual(labDb.loop.cards.filter(c => c.reps > 0).map(c => c.key), ['card-ok:speak'], 'the Lab card was graded')
  assert.equal(labDb.loop.responses.length, 1)

  // 12. A Lab Conversation with the same id as a Korean one, Guided, offline: it gets its own schedule.
  await click('Your path')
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
      await panel.locator('.option').first().waitFor()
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
  labDb = await dump('lab')
  assert.deepEqual(labDb.manual.conversationCards.map(c => c.conversationId), ['ko-take-taxi'])
  assert.equal(labDb.manual.conversationRuns.length, 1)
  assert.equal(labDb.manual.sessions.filter(s => s.endedAt).length, 1)

  // Korean is untouched by all of it: same cards, Focus, Conversation state and sessions.
  assert.deepEqual(await dump('ko'), koreanBefore, 'Lab study never changes Korean Progress')

  // 13. Back to Korean, offline: its own text, Clips, reviews and Conversation state, as they were.
  await openPicker()
  await click('Switch to Korean')
  await languageIs('Korean')
  await button('Continue').waitFor()
  assert.equal(await page.locator('.home-hero h1').textContent(), koreanHero)
  await click('Your path')
  await visible('1 review is due.')
  await tab('Phrasebook')
  await page.getByRole('searchbox').fill('hello')
  const koHello = page.locator('li.row', { has: button('Show Hello full screen') })
  await koHello.getByText(hangul('hello'), { exact: true }).waitFor()
  assert.equal(await page.getByText(lab('hello').text).count(), 0, 'no Lab text in Korean')
  await page.evaluate(() => { window.endedClips = [] })
  await koHello.getByRole('button', { name: 'Play', exact: true }).click()
  await page.waitForFunction(() => window.endedClips.some(c => /^\/audio\/(female|male)\/hello\.mp3$/.test(c.path)))
  const koVoice = (await lastClip()).path.split('/')[2]
  await hear(koHello.getByRole('button', { name: 'Play slowly', exact: true }), `/audio/${koVoice}/hello.slow.mp3`)

  // A Korean review, offline: only Korean options, and only the Korean card changes.
  await review('how-much', hangul, text => !text.includes('LAB·'))
  const koreanAfter = await dump('ko')
  assert.deepEqual(koreanAfter.manual, koreanBefore.manual, 'Korean Focus and the taxi schedule are unchanged')
  assert.deepEqual(koreanAfter.loop.cards.filter(c => c.reps > 0).map(c => c.key), ['how-much:speak'])
  assert.deepEqual(koreanAfter.loop.cards.find(c => c.key === 'hello:speak'), koreanBefore.loop.cards.find(c => c.key === 'hello:speak'))
  assert.deepEqual(await dump('lab'), labDb, 'Korean study never changes Lab Progress')

  // 14. Even with no install record at all (site storage for the record cleared), what was learned stays stored.
  await page.evaluate(() => localStorage.removeItem('lingo-lite.packs'))
  await page.reload()
  await button('Continue').waitFor()
  await openPicker()
  assert.equal(await status('lab'), 'Not downloaded')
  await closePicker()
  assert.deepEqual(await dump('lab'), labDb, 'losing the pack never deletes or resets its Progress')
  assert.deepEqual(await dump('ko'), koreanAfter, 'nor Korean Progress')
  await context.setOffline(false)

  assert.deepEqual(outside, [], 'no request beyond the local server')
  assert.deepEqual(errors, [], 'no page errors')
  console.log('Pack browser checks passed (offline switching on a service-worker-controlled page, loopback only):')
  for (const [k, v] of Object.entries(out)) console.log(`  ${k}: ${v}`)
} finally {
  await browser?.close()
  await new Promise(resolve => server.httpServer.close(resolve))
}
