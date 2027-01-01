// Ticket 08 end to end in the production build: a fresh account looks up the pharmacy, help, symptom and repeat
// phrases with no lesson done (both speeds, on the list and the show card) and finds no allergy, emergency or medicine
// line among them, opens the pharmacy unit, Watches its Conversation (asking the pharmacist to repeat), plays it Free
// (getting attention, a vague 아파요, a bare 어제) and Guided (every Repair, a vague 아파요 marked wrong), passes the
// unit's checks and confirms that no Expression was introduced, scheduled or Learned.
// Deferred content (src/catalog/withheld.ts): the landing page, Phrasebook search and browse, Topic counts and the
// Conversations list never show an allergy, emergency, medicine or dosage line, or the original `pharmacy` script. A
// returning learner whose storage already holds Progress for that content keeps every stored row, but none of it is
// reviewed, Learned, in Focus or due.
// Run after npm run build (npm run test:pharmacy:browser does both). Local only: no network beyond loopback. Set
// PHARMACY_REAL_OFFLINE=1 to run it all offline on a browser whose service worker controls the page.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { allConversations, essentials } from '../catalog/conversations.ts'
import { expressionById } from '../src/catalog/index.ts'
import { withheld } from '../src/catalog/withheld.ts'
import { learnCatalog } from '../src/catalog/inventory.ts'
import { newDirectionCard } from '../src/domain/scheduler.ts'
import { heldForNativeReview } from '../src/foundations/safety.ts'
// Before lesson.ts, which reads them once: the Start Here lines the build puts into the app.
import './start-here-terms.ts'
import { firstLesson } from '../src/path/lesson.ts'
import { readAll } from './relaunch-scenarios.mjs'

const counter = essentials.find(c => c.id === 'ko-pharmacy-help')
const original = allConversations.find(c => c.id === 'pharmacy')
const hangul = id => expressionById.get(id).hangul
const english = id => expressionById.get(id).english
const show = id => `Show ${english(id)} full screen`
const held = new Set(heldForNativeReview)
assert.deepEqual([...withheld].sort(), [...held].sort(), 'every held line is withheld: no native approval is recorded')
const heldHangul = new Set([...held].map(hangul))
const heldShows = new Set([...held].map(show))
const ALT = Symbol('alternative')

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const realOffline = process.env.PHARMACY_REAL_OFFLINE === '1'
  // Only loopback: any other request fails the run. (Offline, the browser blocks them; routing is left off then, since
  // routed navigations bypass the service worker.)
  const outside = []
  if (!realOffline) await context.route(url => !url.href.startsWith(base), route => { outside.push(route.request().url()); return route.abort() })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(10000)
  await page.addInitScript(() => {
    // Observe real Clip endings on the app's one detached Audio element, and every Clip started.
    window.endedClips = []
    window.startedClips = []
    const NativeAudio = window.Audio
    window.Audio = function (...args) {
      const audio = new NativeAudio(...args)
      // A Clip that plays to its end fires pause, then ended; Repair chains the next Clip on that pause.
      const finished = () => { if (audio.ended) window.endedClips.push(new URL(audio.currentSrc).pathname) }
      audio.addEventListener('pause', finished)
      audio.addEventListener('ended', finished)
      window.audioEvents = []
      for (const e of ['playing', 'pause', 'ended', 'error', 'emptied', 'abort', 'stalled']) {
        audio.addEventListener(e, () => window.audioEvents.push(e + ' ' + new URL(audio.currentSrc || audio.src).pathname.split('/').slice(-2).join('/')))
      }
      const play = audio.play.bind(audio)
      audio.play = () => { window.startedClips.push(new URL(audio.src).pathname); return play() }
      return audio
    }
    // Lets a run pick its Variant; null leaves Math.random alone.
    const random = Math.random
    window.forcedRandom = null
    Math.random = () => window.forcedRandom ?? random()
  })
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const click = (name, scope) => button(name, scope).click()
  const visible = text => page.getByText(text, { exact: true }).first().waitFor()
  const reset = () => page.evaluate(() => { window.endedClips = []; window.startedClips = [] })
  const ended = file => page.waitForFunction(f => window.endedClips.some(p => p.endsWith('/' + f)), file, { timeout: 30000 })
    .catch(async err => {
      const clips = await page.evaluate(() => ({ started: window.startedClips, ended: window.endedClips, events: window.audioEvents.slice(-12) }))
      throw new Error(`${file} never ended: ${JSON.stringify(clips)}`, { cause: err })
    })
  async function hear(control, file) {
    await reset()
    await control.click()
    await ended(file)
  }
  async function bothSpeeds(scope, id) {
    await hear(button('Play', scope), id + '.mp3')
    await hear(button('Play slowly', scope), id + '.slow.mp3')
  }
  const row = id => page.locator('li.row', { has: button(show(id)) })
  // Every table the learner's progress lives in, read straight from IndexedDB. readAll opens only the databases that
  // exist, so it never creates one.
  const stored = () => page.evaluate(readAll)
  async function nothingLearned() {
    const saved = await stored()
    const db = saved['lingo-lite-manual'].stores
    assert.deepEqual(db.cards, [], 'no Expression card')
    assert.deepEqual(db.introductions, [], 'no Expression introduced')
    assert.deepEqual(db.stars, [], 'no Topic stars')
    assert.deepEqual(db.focus, [], 'nothing put in Focus')
    assert.ok(!('ignored' in db), 'nothing can be Ignored: there is no ignored store')
    assert.ok(db.answers.every(a => a.kind === 'reply' || a.kind === 'catch'), 'only Conversation answers')
    assert.ok(db.sessions.every(s => s.type === 'conversation'), 'only Conversation sessions')
    const loop = saved['lingo-lite-loop.ko'].stores
    for (const name of ['runs', 'responses', 'finishes', 'introductions', 'cards']) assert.deepEqual(loop[name], [], `the learning loop has no ${name}`)
    const shared = saved['lingo-lite-loop'].stores
    for (const name of ['days', 'counted', 'awards']) assert.deepEqual(shared[name], [], `no daily credit: no ${name}`)
    return db
  }
  // The departure board belongs to the signed-out landing only; the signed-in app never renders it.
  async function noBoard() {
    assert.equal(await page.locator('.board, .flap, [aria-label="Departures"]').count(), 0, 'no departure board in the app')
  }
  // Home is the learning path: its first lesson is still next and no review is due. Start Here is reached from Topics.
  async function home() {
    await click('Home')
    await button('Continue').waitFor()
    assert.equal(await page.locator('.home-hero h1').textContent(), firstLesson.title)
    await page.getByText(`Learn ${firstLesson.teach.length} new phrases and use them.`, { exact: true }).waitFor()
    // Reviews and Conversations are on Your path, one tap from Home.
    await click('Your path')
    await button('Conversations').waitFor()
    assert.equal(await page.getByText(/reviews? (is|are) due/).count(), 0, 'no review is due')
    await click('Back to Home')
    await button('Continue').waitFor()
    await noBoard()
  }
  const hitsOnScreen = () => page.locator('.row-main[aria-label^="Show "]').evaluateAll(b => b.map(x => x.getAttribute('aria-label')))
  /** Fails if the screen renders any withheld Expression: its Hangul (matched exactly, so 약 never matches 약국) or its Show action. */
  async function noWithheldOnScreen(where, scope = page) {
    const korean = await scope.locator('[lang="ko"]').allTextContents()
    for (const text of korean) assert.ok(!heldHangul.has(text.trim()), `${where}: shows withheld ${text}`)
    for (const label of await hitsOnScreen()) assert.ok(!heldShows.has(label), `${where}: offers withheld ${label}`)
  }

  // 1. A fresh account enters through the landing page. As in foundation-browser.mjs, real offline is opt-in: it needs a
  // browser whose service worker controls the page (Playwright's Chromium activates it but never hands it the page).
  // npm run test:foundations checks the production worker serves every pharmacy Clip with the network off.
  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
  // The landing page counts and shows only the public Catalog: no withheld line on its board.
  await page.locator('.board-rows li').first().waitFor()
  assert.match(await page.locator('.about').textContent(), new RegExp(`\\b${learnCatalog.length} everyday travel phrases`))
  const boardText = []
  for (let i = 0; i < 3; i++) {
    boardText.push(...await page.locator('.board-rows .sr').allTextContents())
    await page.getByRole('button', { name: 'Next phrase', exact: true }).click()
  }
  assert.equal(new Set(boardText).size, 9, 'the board shows three phrases, in English, Romanization and Hangul')
  const heldRomanization = new Set([...held].map(id => expressionById.get(id).romanization))
  for (const text of boardText) assert.ok(!heldRomanization.has(text), 'landing board shows withheld ' + text)
  await noWithheldOnScreen('landing')
  await page.getByRole('link', { name: 'Start learning', exact: true }).click()
  await home()
  if (realOffline) {
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 90000 })
    await page.reload()
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await context.setOffline(true)
    await page.reload()
    await home()
  }

  // 2. Lookup with zero lessons complete: "pharmacy" finds the place, help and the simple symptoms, and none of the
  // allergy, emergency or medicine lines held for native review; both speeds play from the list.
  await click('Phrasebook')
  const search = page.getByRole('searchbox')
  await search.fill('pharmacy')
  await button(show('pharmacy-where')).waitFor()
  assert.deepEqual((await hitsOnScreen()).sort(),
    ['help-me-please', 'pharmacy-where', 'headache', 'stomach-ache', 'fever', 'it-hurts'].map(show).sort())
  await bothSpeeds(row('pharmacy-where'), 'pharmacy-where')
  for (const [q, id] of [['chemist', 'pharmacy-where'], ['약국', 'pharmacy-where'], ['help me', 'help-me-please'],
    ['symptom', 'headache'], ['tummy', 'stomach-ache'], ['repeat', 'once-more'], ['say again', 'once-more']]) {
    await search.fill(q)
    await button(show(id)).waitFor()
    const heldShown = [...held].filter(h => expressionById.has(h)).map(show)
    for (const label of await hitsOnScreen()) assert.ok(!heldShown.includes(label), `${q}: ${label} is held for native review`)
  }
  await search.fill('repeat')
  await bothSpeeds(row('once-more'), 'once-more')
  // Deferred content: searches aimed straight at the withheld allergy, emergency, medicine and dosage lines find
  // nothing of them, in English, romanization or Hangul.
  for (const q of ['allergy', 'peanut', 'ambulance', 'police', 'emergency', 'urgent', 'medicine', 'cold medicine', 'dosage',
    'three times a day', 'drowsy', '119', '112', '알레르기', '구급차', '감기약', 'al-le-reu-gi', 'gu-geup-cha']) {
    await search.fill(q)
    await page.waitForFunction(v => document.querySelector('#phrasebook-search')?.value === v, q)
    await noWithheldOnScreen('search ' + q)
  }
  for (const q of ['allergy', 'ambulance', 'dosage', '알레르기']) {
    await search.fill(q)
    await visible(`Nothing matches “${q}”.`)
  }
  // "help" still finds the everyday request, not the emergency shout.
  await search.fill('help')
  await button(show('help-me-please')).waitFor()
  await noWithheldOnScreen('search help')
  // Browsing everything, and the Pharmacy and help situation on its own, shows none of it either. (Ticket 09 replaced
  // the Topic chips with situations.)
  await search.clear()
  await button(show('pharmacy-where')).waitFor()
  await noWithheldOnScreen('browse all')
  await click('Pharmacy and help')
  await button(show('headache')).waitFor()
  await noWithheldOnScreen('browse Pharmacy and help')
  await click('All')

  // 3. Show cards: the phrase large with both speeds, no address field; tapping anywhere closes.
  const card = page.locator('section.show')
  for (const [q, id] of [['chemist', 'pharmacy-where'], ['help me', 'help-me-please'], ['headache', 'headache'], ['repeat', 'once-more']]) {
    await search.fill(q)
    await click(show(id))
    await card.getByText(hangul(id), { exact: true }).waitFor()
    await bothSpeeds(card, id)
    assert.equal(await button('Add the address', card).count(), 0, id + ' has no address field')
    await card.getByText('Tap anywhere to close').click()
    await search.waitFor()
  }
  await search.clear()
  await home()
  await nothingLearned()

  // 4. The pharmacy unit is directly open, last of the travel situations, and reuses Start Here phrases by id.
  await click('Topics')
  await page.getByRole('heading', { name: 'Travel situations', exact: true }).waitFor()
  // Topic counts and Learn buttons cover the public Catalog only.
  const publicHealth = learnCatalog.filter(e => e.topic === 'health').length
  await page.locator('li.row.topic', { hasText: 'Health & emergencies' }).getByText(`0/${publicHealth} introduced · 0 Learned`).waitFor()
  await page.locator('li.row.topic', { hasText: 'Health & emergencies' }).getByRole('button', { name: `Learn ${Math.min(publicHealth, 15)} new` }).waitFor()
  await page.locator('button.row', { hasText: '11. Ask for help at a pharmacy' }).getByText('Start', { exact: true }).waitFor()
  await click(/^11\. Ask for help at a pharmacy/)
  await page.getByRole('heading', { name: 'Ask for help at a pharmacy', level: 1 }).waitFor()
  await page.getByText(/they are not medical advice/).waitFor()
  await visible('Ask for help · from Say these first')
  await visible('Ask them to repeat · from Say these first')
  await bothSpeeds(row('help-me-please'), 'help-me-please')
  await bothSpeeds(page.locator('li.row', { hasText: 'You may hear · since when' }), 'since-when-heard')
  await click(show('headache'))
  const dialog = page.locator('dialog.foundation-show')
  await bothSpeeds(dialog, 'headache')
  await click('Close', dialog)
  // Pharmacist lines play at both speeds but are listen-only: no Show action.
  await page.locator('summary', { hasText: /^You may hear$/ }).click()
  for (const id of ['problem-heard', 'where-hurts-heard']) {
    const line = page.locator('details[open] li.row', { hasText: hangul(id) })
    await bothSpeeds(line, id)
    assert.equal(await line.locator('.row-main').count(), 0, id + ' has no Show action')
  }
  await page.locator('summary', { hasText: 'Other simple symptoms' }).click()
  await bothSpeeds(row('stomach-ache'), 'stomach-ache')
  const unitText = await page.locator('main, body').first().textContent()
  assert.doesNotMatch(unitText, /allerg|dosage|times a day|ambulance|medicine/i, 'no allergy, emergency, medicine or dosage wording in the unit')

  // 5. The Conversation needs no lesson and no Prepare.
  await click('Practise the conversation')
  await page.locator('.conversation-page .page-title', { hasText: 'Ask for help at a pharmacy' }).waitFor()
  await visible('No lessons needed. Playing never changes your phrase reviews or Learned count.')
  assert.equal(await button(/^Prepare/).count(), 0)
  await button('Play with hints').waitFor()
  await button('Play without hints').waitFor()

  // 6. Watch, not catching "since when?" the first time: you ask the pharmacist to repeat; any line replays slowly.
  await page.evaluate(() => { window.forcedRandom = 0.99 })
  await click('Watch')
  await visible(english('once-more'))
  await visible(english('since-yesterday'))
  await hear(button('Play all'), 'thank-you.mp3')
  await hear(page.locator('.bubble.them', { hasText: hangul('since-when-heard') }).first().getByRole('button', { name: 'Play slowly' }), 'since-when-heard.slow.mp3')
  await click('Back')
  await page.evaluate(() => { window.forcedRandom = null })

  /**
   * One run. `picks` is what to choose at each Reply or Catch (by Turn id); unlisted Replies take the intended one.
   * Checks the prompt for the mode and that the choices are exactly four authored, sayable options.
   */
  async function play(mode, random, picks, { before } = {}) {
    await page.evaluate(r => { window.forcedRandom = r }, random)
    await reset()
    await click(mode === 'guided' ? 'Play with hints' : 'Play without hints')
    const visited = []
    const said = []
    for (;;) {
      const state = await page.waitForFunction(() => {
        const finish = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Finish')
        if (finish) return 'end'
        const panel = document.querySelector('.reply-panel')
        if (panel && !panel.querySelector('.option:disabled')) return panel.dataset.turn
        const next = [...document.querySelectorAll('.session > button.primary-action, .session button.primary-action')]
          .find(b => b.textContent.trim() === 'Next' && !b.closest('.reply-panel'))
        return next ? 'line' : false
      }).then(h => h.jsonValue())
      if (state === 'end') break
      if (state === 'line') { await click('Next'); continue }
      const id = state
      const turn = counter.turns[id]
      visited.push(id)
      if (before?.[id]) await before[id]()
      const panel = page.locator(`.reply-panel[data-turn="${id}"]`)
      if (turn.kind === 'catch') {
        const answer = picks[id] ?? turn.answer
        await panel.getByRole('button', { name: answer, exact: true }).click()
      } else {
        await panel.getByText(mode === 'guided' ? turn.intent : 'What do you say?', { exact: true }).waitFor()
        await click('I said it, show options', panel)
        const options = panel.locator('.option')
        await options.first().waitFor()
        const shown = await options.allTextContents()
        const approved = [...turn.accepted.map(a => a.expressionId), ...(turn.distractors ?? [])]
        assert.equal(shown.length, 4, id)
        for (const text of shown) {
          assert.ok(approved.some(e => text.includes(hangul(e)) && !expressionById.get(e).heard), id + ': ' + text)
          assert.ok(![...held].some(h => text.includes(hangul(h))), id + ': a held line is offered: ' + text)
        }
        const alternatives = turn.accepted.slice(1).map(a => a.expressionId).filter(e => shown.some(t => t.includes(hangul(e))))
        if (picks[id] === ALT) assert.equal(alternatives.length, 1, id + ': Free play offers one alternative')
        const want = picks[id] === ALT ? alternatives[0] : picks[id] ?? turn.accepted[0].expressionId
        said.push(want)
        await options.filter({ has: page.getByText(hangul(want), { exact: true }) }).click()
      }
      await panel.getByRole('button', { name: 'Next', exact: true }).click()
      await page.waitForFunction(t => document.querySelector('.reply-panel')?.dataset.turn !== t, id)
    }
    await click('Finish')
    await page.evaluate(() => { window.forcedRandom = null })
    await visible('잘했어요!')
    assert.equal(await page.getByText('Newly Learned').count(), 0, 'a Conversation never makes a phrase Learned')
    const accuracy = await page.locator('.summary-grid div', { hasText: 'accuracy' }).locator('b').textContent()
    assert.deepEqual(await page.locator('.summary-grid > div span').allTextContents(), ['accuracy'], 'no XP or streak')
    const started = await page.evaluate(() => window.startedClips)
    await click('Done')
    return { visited, said, accuracy, started }
  }

  // 7. Free play, caught first time: getting attention asks for help, a vague 아파요 brings "Where does it hurt?", and a
  // bare 어제 answers "since when?". All accepted; nothing is scheduled.
  const free = await play('free', 0, { ask: ALT, symptom: ALT, since: ALT })
  assert.deepEqual(free.visited, ['ask', 'symptom', 'head', 'since-catch', 'since', 'thanks'])
  assert.deepEqual(free.said, ['excuse-me-attention', 'it-hurts', 'headache', 'yesterday', 'thank-you'])
  assert.equal(free.accuracy, '100%')
  assert.ok(free.started.some(p => p.endsWith('/where-hurts-heard.mp3')), 'the pharmacist asks where it hurts')
  assert.ok(!free.started.some(p => p.includes('/once-more')), 'this Variant needs no repeat')
  await button('Play with hints').waitFor()
  assert.deepEqual((await nothingLearned()).conversationCards, [], 'a Free run before any Guided run schedules nothing')

  // 8. Guided play, not catching "since when?": every Repair on "What seems to be the problem?" first (never graded),
  // then a vague 아파요, which doesn't say a headache, is a miss; asking to repeat replays the question.
  async function repairs() {
    assert.ok((await page.evaluate(() => window.startedClips)).some(p => p.endsWith('/problem-heard.mp3')), 'the pharmacist asked')
    const chips = page.locator('.repair-chips')
    for (const [repair, replay] of [['pardon', 'problem-heard.mp3'], ['slowly-please', 'problem-heard.slow.mp3']]) {
      await reset()
      await chips.getByRole('button', { name: hangul(repair), exact: true }).click()
      await ended(repair + '.mp3')
      await ended(replay)
    }
    await chips.getByRole('button', { name: hangul('speak-english'), exact: true }).click()
    await page.locator('.bubble.them', { hasText: english('problem-heard') }).waitFor()
  }
  const guided = await play('guided', 0.99, { symptom: 'it-hurts' }, { before: { symptom: repairs } })
  assert.deepEqual(guided.visited, ['ask', 'symptom', 'repeat', 'since-catch', 'since', 'thanks'])
  assert.deepEqual(guided.said, ['help-me-please', 'it-hurts', 'once-more', 'since-yesterday', 'thank-you'])
  assert.equal(guided.accuracy, '83%', '5 of 6: a vague 아파요 does not say you have a headache')
  assert.ok(guided.started.some(p => p.endsWith('/headache.mp3')), 'the intended Reply is played after the miss')
  assert.equal(guided.started.filter(p => /\/since-when-heard\.mp3$/.test(p)).length, 2, 'the pharmacist repeats the question')
  assert.ok(!guided.started.some(p => p.includes('/where-hurts-heard')), 'a miss continues along the intended path')
  // The first Guided run puts the Conversation, and only it, in its own schedule.
  await button('Practise with hints').waitFor()
  let db = await nothingLearned()
  assert.deepEqual(db.conversationCards.map(c => c.conversationId), ['ko-pharmacy-help'])
  assert.deepEqual(db.conversationRuns.map(r => r.mode), ['free', 'guided'])
  assert.deepEqual(db.foundations, [])

  // 9. Back through Conversations to the unit; the six Essentials are listed, original scripts are retired.
  await click('Back to Conversations')
  assert.deepEqual(await page.locator('.conversations-page h2').allTextContents(), ['Essentials'])
  const essentialList = page.locator('.conversations-page h2 + ul').first()
  for (const title of ['Order food or drinks', 'Take a taxi', 'Check in at a hotel', 'Ask for help at a pharmacy']) {
    await essentialList.getByText(title, { exact: true }).waitFor()
  }
  // The original `pharmacy` script, with its allergy reply and dosage line, is withheld: not listed anywhere. All original scripts are hidden.
  assert.equal(await page.locator('.conversations-page').getByText('Hotel check-in', { exact: true }).count(), 0, 'retired hotel script is not listed')
  assert.equal(await page.locator('.conversations-page').getByText(original.title, { exact: true }).count(), 0, 'the original pharmacy script is not listed')
  assert.equal(await page.locator('.conversations-page').getByText(original.setting, { exact: true }).count(), 0)
  await noWithheldOnScreen('conversations list')
  await click('Back to Home')
  await page.getByRole('heading', { name: 'Ask for help at a pharmacy', level: 1 }).waitFor()

  // 10. The unit's checks complete only this unit; the recommendation stays on the earliest unfinished foundation.
  await click('Try both checks')
  await hear(button('Listen'), 'since-when-heard.mp3')
  await hear(button('Slow'), 'since-when-heard.slow.mp3')
  await click(english('since-when-heard'))
  await click('I said it')
  await page.locator('.option').filter({ has: page.getByText(hangul('headache'), { exact: true }) }).click()
  await visible('Lesson complete.')
  await button('Next · Say these first').waitFor()
  await home()
  db = await nothingLearned()
  assert.deepEqual(db.foundations, [{ id: 'pharmacy' }])
  // The two runs' answers are kept as Conversation answers (no phrase answer, introduction or Learned: nothingLearned).
  assert.deepEqual(['reply', 'catch'].map(kind => db.answers.filter(a => a.kind === kind).length), [10, 2])
  // Stats is the practice calendar: these activities earned no practised day.
  await click('Stats')
  await page.getByRole('heading', { name: 'Your practice', exact: true }).waitFor()
  await page.locator('.calendar-table').waitFor()
  assert.equal(await page.locator('td.is-practised').count(), 0, 'no practised day')
  assert.match(await page.locator('.calendar-facts').innerText(), /Longest streak\s+0 days/)
  await noBoard()

  // 11. Reload: progress persists, and a simulated installed entry opens the app, not the landing.
  await page.reload()
  await home()
  await click('Topics')
  await page.locator('button.row', { hasText: '11. Ask for help at a pharmacy' }).getByText('Done', { exact: true }).waitFor()
  await page.locator('button.row', { hasText: '1. Say these first' }).getByText('Up next', { exact: true }).waitFor()
  await click('Phrasebook')
  await page.getByRole('searchbox').fill('pharmacy')
  await click(show('headache'))
  await bothSpeeds(card, 'headache')
  const installed = await context.newPage()
  await installed.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await installed.goto(base)
  await installed.getByRole('button', { name: 'Continue', exact: true }).waitFor()
  assert.equal(await installed.locator('.home-hero h1').textContent(), firstLesson.title)
  assert.equal(installed.url(), base)
  await installed.locator('nav.tabs').getByRole('button', { name: 'Topics', exact: true }).click()
  await installed.locator('button.row', { hasText: '1. Say these first' }).getByText('Up next', { exact: true }).waitFor()

  // 12. A returning learner whose storage already holds Progress for withheld content (from before Ticket 08): an
  // introduced allergy line due for review, a Learned peanut-allergy card, the medicine line in Focus and the original
  // pharmacy script due. One ordinary due card (thank-you) shows the filter is selective. Nothing stored is deleted or
  // changed, but none of the withheld Progress is reviewed, Learned, in Focus, due or listed. The same cards are seeded
  // in the manual Progress and in the learning loop, whose reviews are the ones the app offers.
  const returning = await browser.newContext({ viewport: { width: 390, height: 844 } })
  if (!realOffline) await returning.route(url => !url.href.startsWith(base), route => { outside.push(route.request().url()); return route.abort() })
  const back = await returning.newPage()
  back.on('pageerror', err => errors.push(err.message))
  back.setDefaultTimeout(10000)
  await back.goto(base + '?start')
  await back.getByRole('button', { name: 'Continue', exact: true }).waitFor()
  const past = Date.now() - 86_400_000
  const due = (id, direction, extra = {}) => ({ ...newDirectionCard(id, direction, past), due: past, ...extra })
  const { key: _k, expressionId: _e, direction: _d, ...schedule } = due('thank-you', 'speak')
  const seeded = {
    introductions: ['allergy', 'peanut-allergy', 'medicine', 'thank-you'].map(expressionId => ({ expressionId, at: past })),
    cards: [due('allergy', 'speak'), due('peanut-allergy', 'speak', { stability: 1000, due: past + 400 * 86_400_000, learnedAt: past }), due('medicine', 'listen'), due('thank-you', 'speak')],
    focus: [{ expressionId: 'medicine', at: past }],
    conversationCards: [{ ...schedule, conversationId: 'pharmacy' }],
  }
  const backStored = async () => {
    const saved = await back.evaluate(readAll)
    const manual = saved['lingo-lite-manual'].stores
    return { ...Object.fromEntries(Object.keys(seeded).map(name => [name, manual[name]])), loopCards: saved['lingo-lite-loop.ko'].stores.cards }
  }
  await back.evaluate(async writes => {
    for (const [dbName, rows] of writes) {
      const db = await new Promise((resolve, reject) => { const r = indexedDB.open(dbName); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
      const tx = db.transaction(Object.keys(rows), 'readwrite')
      for (const [name, list] of Object.entries(rows)) for (const row of list) tx.objectStore(name).put(row)
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
      db.close()
    }
  }, [['lingo-lite-manual', seeded], ['lingo-lite-loop.ko', { cards: seeded.cards }]])
  const sorted = db => Object.fromEntries(Object.entries(db).map(([k, v]) => [k, [...v].sort((a, b) => JSON.stringify(a) < JSON.stringify(b) ? -1 : 1)]))
  const before = sorted(await backStored())
  await back.reload()
  const toRoute = () => back.getByRole('button', { name: 'Your path', exact: true }).click()
  await toRoute()
  await back.getByText('1 review is due.', { exact: true }).waitFor() // only the ordinary card is due
  await back.getByRole('button', { name: 'Review due phrases', exact: true }).waitFor()
  await back.getByRole('button', { name: 'Conversations', exact: true }).waitFor()
  // Focus: the withheld medicine line, in Focus and due, gives no Focus practice.
  assert.equal(await back.getByRole('button', { name: 'Practise Focus phrases', exact: true }).count(), 0)
  // Learned is counted in Topics: the withheld Learned card does not count.
  await back.getByRole('button', { name: 'Topics', exact: true }).click()
  await back.locator('li.row.topic', { hasText: 'Health & emergencies' }).getByText(`0/${publicHealth} introduced · 0 Learned`).waitFor()
  for (const text of await back.locator('li.row.topic').allTextContents()) assert.match(text, /· 0 Learned/)
  await back.getByRole('button', { name: 'Home', exact: true }).click()
  // Conversations: the due original script is neither listed nor counted.
  await toRoute()
  await back.getByRole('button', { name: 'Conversations', exact: true }).click()
  await back.locator('.conversations-page').getByText('Ask for help at a pharmacy', { exact: true }).waitFor()
  assert.equal(await back.locator('.conversations-page').getByText(original.title, { exact: true }).count(), 0)
  assert.equal(await back.locator('.conversations-page .status-label.due').count(), 0, 'nothing is due')
  await back.getByRole('button', { name: 'Back to Home', exact: true }).click()
  // Phrasebook: the introduced allergy line is still not found.
  await back.getByRole('button', { name: 'Phrasebook', exact: true }).click()
  await back.getByRole('searchbox').fill('allergy')
  await back.getByText('Nothing matches “allergy”.', { exact: true }).waitFor()
  await back.getByRole('button', { name: 'Home', exact: true }).click()
  // Storage is exactly as seeded: nothing was deleted, rewritten or re-dated.
  assert.deepEqual(sorted(await backStored()), before, 'withheld Progress is kept untouched in storage')
  for (const [name, rows] of Object.entries({ ...seeded, loopCards: seeded.cards })) assert.equal(before[name].length, rows.length, name)
  // The review session is the ordinary card alone, and offers no withheld line as a Korean option.
  await toRoute()
  await back.getByRole('button', { name: 'Review due phrases', exact: true }).click()
  // Position counts from 0: one question in all.
  await back.locator('.session-progress[aria-label="0 of 1"]').waitFor({ state: 'attached' })
  const said = back.getByRole('button', { name: 'I’ve thought or said it', exact: true })
  const options = back.locator('.path-option')
  await said.or(options).first().waitFor()
  if (await said.count()) await said.click()
  await options.first().waitFor()
  for (const text of await back.locator('.options [lang="ko"], .session [lang="ko"]').allTextContents()) {
    assert.ok(!heldHangul.has(text.trim()), 'review offers withheld ' + text)
  }
  const [run] = (await back.evaluate(readAll))['lingo-lite-loop.ko'].stores.runs
  assert.deepEqual(run.plan.challenges.map(c => c.target), ['thank-you'], 'the review asks the ordinary card alone')
  for (const id of run.plan.challenges[0].options) assert.ok(!held.has(id), 'review offers withheld ' + id)
  await returning.close()

  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [])
  console.log('Pharmacy unit browser checks passed (' + (realOffline ? 'offline' : 'online, loopback only') + '): fresh entry, pharmacy/help/symptom/repeat lookup and show cards at both speeds with no held safety line, unit with listen-only staff lines, Watch, Free, Guided, Repair, unit checks, reload, installed entry; no Expression introduced, scheduled or Learned; no departure board in the app; deferred safety content absent from the landing page, search, browse, Topic counts and the Conversations list; a returning learner\'s stored withheld Progress kept untouched but never reviewed, Learned, in Focus or due')
} finally {
  await browser?.close()
  await server.close()
}
