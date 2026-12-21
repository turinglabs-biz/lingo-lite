// Ticket 12 end to end, in Chromium at phone width, on the private French test build (npm run test:french:browser
// builds it: dist-french-test, with the French test fixture served beside the app by this local server only). The
// fixture is the real French draft text with generated tones: no French audio exists, and none is faked.
// - The production build (dist) lists no pack and contains no French pilot file or text; the landing page loads none.
// - Install: the fixture is "Not downloaded", downloads, passes its checks and only then is ready offline.
// - Offline: switch Korean → French → Korean. French shows its own text for ids Korean also uses (hello, once-more,
//   card-ok, bathroom-where), plays its own Clips at both speeds, finds French text with or without accents, and has its
//   own Help, its own "Say these first" lesson (same lesson id as Korean's) and its own Conversation.
// - The same local day: Korean hello and French hello both reach Learned through a real review. Two phrases learned,
//   one streak day, Practice time added up, separate review queues, the same Stats from either pack.
// - Korean is untouched: its Progress, lessons, text and Clips are as they were.
// Local only: every request outside the loopback server fails the run. No TTS, no secrets, no external service.
// Not covered here (real device checks): iPhone Safari and the installed PWA, VoiceOver, airplane mode on hardware.
import assert from 'node:assert/strict'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { FIXTURE_ID, FIXTURE_NAME, fixtureContent, fixtureFiles } from './french-pack.ts'
import { expressionById } from '../src/catalog/index.ts'
import { course } from '../src/foundations/course.ts'

// 0. Nothing of the French pilot is in the production output.
function filesUnder(dir) {
  return readdirSync(dir, { withFileTypes: true }).flatMap(d => (d.isDirectory() ? filesUnder(join(dir, d.name)) : [join(dir, d.name)]))
}
const fr = id => fixtureContent.expressions.find(e => e.id === id)
const markers = [FIXTURE_NAME, `packs/${FIXTURE_ID}/`, 'packs/fr/', 'French (pilot)', fr('card-ok').text, fr('once-more').text, fr('bathroom-where').text]
assert.ok(existsSync('dist/index.html'), 'run npm run build first (npm run test:french:browser does)')
assert.ok(!existsSync('dist/packs'), 'production output has no packs folder')
for (const f of filesUnder('dist').filter(f => /\.(js|html|json|webmanifest)$/.test(f))) {
  const text = readFileSync(f, 'utf8')
  for (const m of markers) assert.ok(!text.includes(m), `${f} mentions ${m}`)
}
const OUT = 'dist-french-test'
const privateJs = filesUnder(`${OUT}/assets`).filter(f => f.endsWith('.js')).map(f => readFileSync(f, 'utf8')).join('\n')
assert.ok(privateJs.includes(`packs/${FIXTURE_ID}/manifest.json`), 'the test build lists the French fixture')
assert.ok(!privateJs.includes('packs/fr/manifest.json'), 'the test build never lists the real French pack')
assert.ok(!readFileSync(`${OUT}/sw.js`, 'utf8').includes('packs/'), 'no pack file is precached')

const files = fixtureFiles()
const hangul = id => expressionById.get(id).hangul
const koreanFirst = course([])[0]
const VERSION = fixtureContent.version
const FR = `lingo-lite.pack.${FIXTURE_ID}`
const KO = 'lingo-lite'

const server = await preview({ build: { outDir: OUT }, preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
const DAY = 86_400_000
let browser
const out = {}
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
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
  await context.addInitScript(() => {
    window.endedClips = []
    const NativeAudio = window.Audio
    window.Audio = function (...args) {
      const audio = new NativeAudio(...args)
      audio.addEventListener('ended', () => window.endedClips.push({ path: new URL(audio.currentSrc).pathname, duration: audio.duration }))
      return audio
    }
  })
  let page = await open()
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const click = (name, scope) => button(name, scope).click()
  const visible = (text, scope = page) => scope.getByText(text, { exact: true }).first().waitFor()
  const tab = name => page.locator('nav.tabs').getByRole('button', { name, exact: true }).click()
  const hero = () => page.locator('.home-hero h1').textContent()
  const due = async () => page.locator('.home-stats div', { hasText: 'reviews due' }).locator('b').textContent()
  const learnedTile = async () => page.locator('.home-stats div', { hasText: 'Learned' }).locator('b').textContent()
  const status = id => page.locator(`li[data-pack="${id}"] .pack-status`).textContent()
  /** Plays a Clip with `control` and waits for one whose path passes `test` (a function's source) to end. */
  async function heard(control, test) {
    await page.evaluate(() => { window.endedClips = [] })
    await control.click()
    const find = `window.endedClips.find(c => (${test})(c.path))`
    await page.waitForFunction(find, null, { timeout: 20000 })
    return page.evaluate(find)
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
  async function review(question, done) {
    await tab('Home')
    await click('Continue · review 1')
    await visible(question)
    await click('I said it, show options')
    return async (pick, check) => {
      const options = await page.locator('.option').allTextContents()
      assert.equal(options.length, 4)
      for (const o of options) check(o)
      await page.locator('.option').filter({ hasText: pick }).click()
      await click('Next')
      await visible(done)
      await click('Done')
    }
  }

  // 1. A new visitor's landing page loads no pack; the app opens in Korean.
  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
  await page.waitForLoadState('networkidle')
  assert.ok(!requests.some(p => p.includes('/packs/')), 'the landing page loads no pack')
  await page.getByRole('link', { name: 'Start learning', exact: true }).click()
  await page.waitForURL(base)
  assert.equal(await hero(), '안녕하세요!')
  assert.ok(!requests.some(p => p.includes('/packs/')), 'opening the app in Korean loads no pack')

  // A page opened after the service worker activated is controlled by it, so the app loads offline later.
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

  // 2. Install: not downloaded, then ready offline only after every file passed its check.
  await settings()
  assert.equal(await status(FIXTURE_ID), 'Not downloaded')
  assert.equal(await button(`Use ${FIXTURE_NAME}`).count(), 0)
  await click(`Download ${FIXTURE_NAME}`)
  await button(`Use ${FIXTURE_NAME}`).waitFor()
  assert.match(await status(FIXTURE_ID), /^Ready offline · \d+ KB$/)
  const cached = await page.evaluate(async c => (await (await caches.open(c)).keys()).map(r => new URL(r.url).pathname), `lingo-lite-pack-${FIXTURE_ID}-${VERSION}`)
  for (const path of files.keys()) assert.ok(cached.includes(`/packs/${FIXTURE_ID}/${VERSION}/${path}`), path)
  await page.locator('li[data-pack="ko"]').getByText('In use', { exact: true }).waitFor()
  out.install = `${files.size} files, ${await status(FIXTURE_ID)}`

  // 3. Offline from here on. Earlier learning, as a learner would have it on this same local day: in each pack hello is
  // introduced and due, one good review away from Learned, and one session finished minutes ago.
  await context.setOffline(true)
  const now = Date.now()
  const seed = (minutes, sessionId) => ({
    introductions: [{ expressionId: 'hello', at: now - 10 * DAY }],
    cards: [{
      key: 'hello:speak', expressionId: 'hello', direction: 'speak', difficulty: 5, scheduledDays: 3, learningSteps: 0, reps: 4, lapses: 0,
      due: now - 3600_000, stability: 3, state: 2, lastReview: now - 3 * DAY,
    }],
    sessions: [{ id: sessionId, type: 'review', startedAt: now - 60_000 - minutes * 60_000, endedAt: now - 60_000, practiceMs: minutes * 60_000, lastInputAt: now - 60_000 }],
  })
  const fill = async (name, rows) => idb(name, async (db, all, put, rows) => { for (const [s, r] of Object.entries(rows)) await put(s, r) }, rows)
  await fill(KO, seed(3, 'ko-earlier-today'))
  await fill(FR, seed(4, 'fr-earlier-today'))
  await page.reload()
  assert.equal(await due(), '1')
  assert.equal(await learnedTile(), '0')

  // 4. A Korean review: Korean options only; Korean hello becomes Learned. French's queue is not touched.
  const answerKo = await review('Say it in Korean', '잘했어요!')
  const isFrench = o => fixtureContent.expressions.some(e => o.includes(e.text))
  await answerKo(hangul('hello'), o => assert.ok(/[가-힣]/.test(o) && !isFrench(o), 'Korean options only: ' + o))
  const koAfterReview = await dump(KO)
  assert.ok(koAfterReview.cards.find(c => c.key === 'hello:speak').learnedAt, 'Korean hello is Learned')
  assert.equal(await due(), '0')
  assert.equal(await learnedTile(), '1')
  assert.equal((await dump(FR)).cards.find(c => c.key === 'hello:speak').learnedAt, undefined, 'French hello is untouched')

  // 5. Switch to French, offline. Its own text for the same local id, its own queue: French hello is still due.
  await settings()
  await click(`Use ${FIXTURE_NAME}`)
  await page.waitForFunction(t => document.querySelector('.home-hero h1')?.textContent === t, fr('hello').text)
  assert.equal(await page.locator('.home-hero h1').getAttribute('lang'), 'fr-FR')
  assert.equal(await due(), '1', 'French has its own review queue')
  assert.equal(await learnedTile(), '1', 'Learned is the shared count')
  await settings()
  assert.equal(await page.getByText('Echo', { exact: true }).count(), 0, 'Echo stays Korean-only')

  // 6. Lookup: French text, found with or without accents and by English; its own Clips at both speeds.
  await tab('Phrasebook')
  for (const query of ['ou sont les toilettes', 'Où sont', 'restroom']) {
    await page.getByRole('searchbox').fill(query)
    await button('Show Where is the restroom? full screen').waitFor()
  }
  assert.equal(await page.getByText(hangul('bathroom-where')).count(), 0, 'no Korean text in the French pack')
  await page.getByRole('searchbox').fill('card')
  const cardRow = page.locator('li.row', { has: button('Show Can I pay by card? full screen') })
  await cardRow.getByText(fr('card-ok').text, { exact: true }).waitFor()
  const normal = await heard(cardRow.getByRole('button', { name: 'Play', exact: true }), `p => p.startsWith('/packs/${FIXTURE_ID}/${VERSION}/audio/') && p.endsWith('/card-ok.wav')`)
  const voice = normal.path.split('/')[5]
  const slow = await heard(cardRow.getByRole('button', { name: 'Play slowly', exact: true }), `p => p === '/packs/${FIXTURE_ID}/${VERSION}/audio/${voice}/card-ok.slow.wav'`)
  assert.ok(Math.abs(slow.duration - normal.duration / 0.75) < 0.02, 'the Slow Clip is 0.75× speed')
  out.frenchClips = `${normal.path} ${normal.duration.toFixed(2)}s, slow ${slow.duration.toFixed(2)}s (test tones)`
  await click('Show Can I pay by card? full screen')
  const show = page.locator('.show')
  assert.equal(await show.locator('.show-hangul').textContent(), fr('card-ok').text)
  assert.equal(await show.locator('.show-hangul').getAttribute('lang'), 'fr-FR')
  assert.equal(await show.locator('.show-rom').count(), 0, 'one line of French, no pronunciation aid')
  await show.getByText('Tap anywhere to close').click()
  // Help, one tap away, is French's own.
  await page.locator('.help-button').first().click()
  const help = page.getByRole('dialog', { name: 'Help' })
  await visible('Ask for help', help)
  await help.getByText(fr('help-me-please').text, { exact: true }).waitFor()
  await page.keyboard.press('Escape')

  // 7. The French mini-lesson, offline: the pack's own "Say these first", both checks, French options.
  const lesson = fixtureContent.lessons[0]
  await tab('Home')
  await click(`Start Here · ${lesson.title}`)
  await visible(lesson.goal)
  await page.locator('li.row').filter({ hasText: fr('hello').text }).first().waitFor()
  await click('Try both checks')
  await heard(button('Listen'), `p => p.endsWith('/${lesson.listen}.wav')`)
  await heard(button('Slow'), `p => p.endsWith('/${lesson.listen}.slow.wav')`)
  await click(fr(lesson.listen).english)
  await click('I said it')
  for (const o of await page.locator('.option').allTextContents()) {
    assert.ok(fixtureContent.expressions.some(e => e.text === o), 'French options only: ' + o)
  }
  await page.locator('.option').filter({ hasText: fr(lesson.say).text }).click()
  await visible('Lesson complete.')
  const frAfterLesson = await dump(FR)
  assert.deepEqual(frAfterLesson.foundations, [{ id: lesson.id }])
  assert.equal(frAfterLesson.cards.length, 1, 'passing a lesson schedules nothing')
  await click('‹ Back')

  // 8. A French review, offline: French options only; French hello becomes Learned in its own database.
  const answerFr = await review('Say it', 'Well done!')
  await answerFr(fr('hello').text, o => assert.ok(fixtureContent.expressions.some(e => e.text === o), 'French options only: ' + o))
  assert.ok((await dump(FR)).cards.find(c => c.key === 'hello:speak').learnedAt, 'French hello is Learned')
  assert.equal(await due(), '0')
  assert.equal(await learnedTile(), '2', 'two distinct learned phrases')

  // 9. The French Conversation, Guided, offline: French Repair under the Lines, its own schedule.
  const shop = fixtureContent.conversations[0]
  await click('Conversations')
  await click(new RegExp('^' + shop.title))
  await click('Play with hints')
  let repairs = ''
  for (;;) {
    const state = await page.waitForFunction(() => {
      if ([...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Finish')) return 'end'
      const panel = document.querySelector('.reply-panel')
      if (panel && !panel.querySelector('.option:disabled')) return panel.dataset.turn
      const next = [...document.querySelectorAll('.session button.primary-action')].find(b => b.textContent.trim() === 'Next' && !b.closest('.reply-panel'))
      return next ? 'line' : false
    }).then(h => h.jsonValue())
    if (state === 'end') break
    // Repair is offered under the latest Line from the first Line on.
    if (!repairs && (await page.locator('.repair-chips').count())) {
      repairs = (await page.locator('.repair-chips button').allTextContents()).join(' | ')
    }
    if (state === 'line') {
      await click('Next')
      continue
    }
    const turn = shop.turns[state]
    const panel = page.locator(`.reply-panel[data-turn="${state}"]`)
    if (turn.kind === 'catch') await panel.getByRole('button', { name: turn.answer, exact: true }).click()
    else {
      await click('I said it, show options', panel)
      for (const o of await panel.locator('.option').allTextContents()) {
        assert.ok(fixtureContent.expressions.some(e => e.text === o), state + ': ' + o)
      }
      await panel.locator('.option').filter({ hasText: fr(turn.accepted[0].expressionId).text }).click()
    }
    await panel.getByRole('button', { name: 'Next', exact: true }).click()
    await page.waitForFunction(t => document.querySelector('.reply-panel')?.dataset.turn !== t, state)
  }
  assert.equal(repairs, ['pardon', 'slowly-please', 'speak-english'].map(id => fr(id).text).join(' | '), 'French Repair under the Line')
  out.repairs = repairs
  await click('Finish')
  await visible('Well done!')
  await click('Done')
  await click('Back to Conversations')
  await click('Back to Home')
  const frDb = await dump(FR)
  assert.deepEqual(frDb.conversationCards.map(c => c.conversationId), [shop.id])
  assert.equal(frDb.conversationRuns.length, 1)

  // 10. Stats from French: two phrases learned, one streak day (Korean and French on the same day), time added up.
  const sessions = [...(await dump(KO)).sessions, ...frDb.sessions].filter(s => s.endedAt)
  assert.equal(sessions.length, 5, 'two seeded, two reviews and a Conversation')
  const minutes = Math.round(sessions.reduce((n, s) => n + s.practiceMs, 0) / 60_000)
  const frStats = await stats()
  assert.equal(tile(frStats, 'phrases learned'), '2')
  assert.equal(tile(frStats, 'day streak'), '1')
  assert.equal(tile(frStats, 'longest streak'), '1')
  assert.equal(tile(frStats, 'practice time'), `${minutes} min`)
  assert.ok(minutes >= 7, 'Korean and French time add up')

  // 11. Back to Korean, offline: its own text, Clips, queue, lessons and Conversation state, untouched by French.
  const koreanBefore = koAfterReview
  await settings()
  await click('Use Korean')
  await page.waitForFunction(() => document.querySelector('.home-hero h1')?.textContent === '안녕하세요!')
  // Korean's queue is its own cards only: hello's Listen and See unlocked with its Speak answer and may be due now.
  const koDue = (await dump(KO)).cards.filter(c => c.due <= Date.now())
  assert.ok(koDue.every(c => c.expressionId === 'hello' && c.direction !== 'speak'), 'only Korean hello’s new Directions')
  assert.equal(await due(), String(koDue.length))
  assert.equal(await learnedTile(), '2')
  assert.deepEqual(await stats(), frStats, 'the same Stats in either pack')
  assert.deepEqual(await dump(KO), koreanBefore, 'French study never changes Korean Progress')
  assert.deepEqual(koreanBefore.foundations ?? [], [], 'French "Say these first" never completes Korean’s')
  await tab('Home')
  await button(`Start Here · ${koreanFirst.title}`).waitFor()
  await tab('Phrasebook')
  await page.getByRole('searchbox').fill('bathroom')
  const koRow = page.locator('li.row', { has: button('Show Where is the bathroom? full screen') })
  await koRow.getByText(hangul('bathroom-where'), { exact: true }).waitFor()
  assert.equal(await page.getByText(fr('bathroom-where').text).count(), 0, 'no French text in Korean')
  await heard(koRow.getByRole('button', { name: 'Play', exact: true }), `p => /^\\/audio\\/(female|male)\\/bathroom-where\\.mp3$/.test(p)`)
  out.stats = frStats.tiles.join(' | ')

  await context.setOffline(false)
  assert.deepEqual(outside, [], 'no request beyond the local server')
  assert.deepEqual(errors, [], 'no page errors')
  console.log('French pilot browser checks passed (test tones, offline on a service-worker-controlled page, loopback only):')
  for (const [k, v] of Object.entries(out)) console.log(`  ${k}: ${v}`)
} finally {
  await browser?.close()
  await new Promise(resolve => server.httpServer.close(resolve))
}
