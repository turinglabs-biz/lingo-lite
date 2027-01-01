// Ticket 06 end to end in the production build: a fresh account looks up the taxi address card with no lesson done
// (both speeds), adds a destination to show the driver, opens the taxi unit,
// Watches its Conversation, plays it Free (straight to the stop) and Guided (with the ETA) with every Repair, passes the
// unit's checks and confirms that no Expression was introduced, scheduled or Learned and the address was never stored.
// Run after npm run build (npm run test:taxi:browser does both). Local only: no network beyond loopback. Set
// TAXI_REAL_OFFLINE=1 to run it all offline on a browser whose service worker controls the page.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { essentials } from '../catalog/conversations.ts'
import { expressionById } from '../src/catalog/index.ts'
// Before lesson.ts, which reads them once: the Start Here lines the build puts into the app.
import './start-here-terms.ts'
import { firstLesson } from '../src/path/lesson.ts'
import { readAll } from './relaunch-scenarios.mjs'

const ride = essentials.find(c => c.id === 'ko-take-taxi')
const hangul = id => expressionById.get(id).hangul
const english = id => expressionById.get(id).english
const ALT = Symbol('alternative')
// Seoul City Hall's public street address: a fixture, not anyone's data.
const ADDRESS = '서울특별시 중구 세종대로 110'

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const viewport = { width: 390, height: 844 }
  const context = await browser.newContext({ viewport })
  const realOffline = process.env.TAXI_REAL_OFFLINE === '1'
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
  async function addressNeverStored() {
    const db = JSON.stringify(await stored())
    const local = await page.evaluate(() => JSON.stringify({ ...localStorage }) + JSON.stringify({ ...sessionStorage }))
    for (const part of ['세종대로', ADDRESS]) {
      assert.ok(!db.includes(part), 'the address is not in IndexedDB')
      assert.ok(!local.includes(part), 'the address is not in Web Storage')
    }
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
  }

  // 1. A fresh account enters through the landing page. As in foundation-browser.mjs, real offline is opt-in: it needs a
  // browser whose service worker controls the page (Playwright's Chromium activates it but never hands it the page).
  // npm run test:foundations checks the production worker serves every taxi Clip with the network off.
  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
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

  // 2. Lookup with zero lessons complete: "taxi" finds the address card first; both speeds play offline.
  await click('Phrasebook')
  const search = page.getByRole('searchbox')
  await search.fill('taxi')
  const showAddress = `Show ${english('to-this-address')} full screen`
  const hits = await page.locator('.row-main[aria-label^="Show "]').evaluateAll(b => b.map(x => x.getAttribute('aria-label')))
  assert.equal(hits[0], showAddress, 'the address card is the first taxi result')
  for (const id of ['stop-here', 'how-long', 'taxi']) assert.ok(hits.includes(`Show ${english(id)} full screen`), id)
  await bothSpeeds(page.locator('li.row', { has: button(showAddress) }), 'to-this-address')
  for (const [q, id] of [['drop me off', 'stop-here'], ['eta', 'how-long'], ['destination', 'to-this-address']]) {
    await search.fill(q)
    await button(`Show ${english(id)} full screen`).waitFor()
  }
  await bothSpeeds(page.locator('li.row', { has: button(showAddress) }), 'to-this-address')

  // 3. The show card: both speeds, then the traveller's address added under the phrase, large, for the driver.
  await click(showAddress)
  const card = page.locator('section.show')
  await card.getByText(hangul('to-this-address'), { exact: true }).waitFor()
  await bothSpeeds(card, 'to-this-address')
  await click('Add the address', card)
  await page.getByLabel('Address to show').fill(ADDRESS)
  await click('Show the address', card)
  assert.equal(await card.locator('.show-address').textContent(), ADDRESS)
  const size = await card.locator('.show-address').evaluate(el => parseFloat(getComputedStyle(el).fontSize))
  assert.ok(size >= 24, 'the address is large: ' + size + 'px')
  await button('Change the address', card).waitFor()
  // Tapping the address doesn't close the card; tapping elsewhere does, and the address is there on reopening.
  await card.locator('.show-address').click()
  await card.locator('.show-address').waitFor()
  await card.getByText('Tap anywhere to close').click()
  await search.waitFor()
  await click(showAddress)
  assert.equal(await card.locator('.show-address').textContent(), ADDRESS)
  await card.getByText('Tap anywhere to close').click()
  // Only the address card offers one.
  await search.fill('drop me off')
  await click(`Show ${english('stop-here')} full screen`)
  await card.getByText(hangul('stop-here'), { exact: true }).waitFor()
  assert.equal(await button('Add the address', card).count() + await card.locator('.show-address').count(), 0)
  await card.getByText('Tap anywhere to close').click()
  await search.clear()
  await home()
  await nothingLearned()
  await addressNeverStored()

  // 4. The taxi unit is directly open, after the meal unit, and reuses Start Here phrases by id.
  await click('Topics')
  await page.getByRole('heading', { name: 'Travel situations', exact: true }).waitFor()
  await page.locator('button.row', { hasText: '9. Take a taxi' }).getByText('Start', { exact: true }).waitFor()
  await click(/^9\. Take a taxi/)
  await page.getByRole('heading', { name: 'Take a taxi', level: 1 }).waitFor()
  await visible('Greet the driver · from Say these first')
  await visible('Thank them · from Say these first')
  await bothSpeeds(page.locator('li.row', { has: button('Show Hello full screen') }), 'hello')
  await bothSpeeds(page.locator('li.row', { hasText: 'You may hear · how long it takes' }), 'twenty-minutes-heard')
  // The unit's address card shows the same address, kept in memory.
  await click(showAddress)
  const dialog = page.locator('dialog.foundation-show')
  assert.equal(await dialog.locator('.show-address').textContent(), ADDRESS)
  await bothSpeeds(dialog, 'to-this-address')
  await click('Close', dialog)
  await page.locator('summary', { hasText: 'If you don’t catch it' }).click()
  await bothSpeeds(page.locator('li.row', { has: button(`Show ${english('write-it-please')} full screen`) }), 'write-it-please')

  // 5. The Conversation needs no lesson and no Prepare.
  await click('Practise the conversation')
  await page.locator('.conversation-page .page-title', { hasText: 'Take a taxi' }).waitFor()
  await visible('No lessons needed. Playing never changes your phrase reviews or Learned count.')
  assert.equal(await button(/^Prepare/).count(), 0)
  await button('Play with hints').waitFor()
  await button('Play without hints').waitFor()

  // 6. Watch: the whole run with the ETA plays; any driver line replays slowly.
  await page.evaluate(() => { window.forcedRandom = 0 })
  await click('Watch')
  await visible(english('twenty-minutes-heard'))
  await hear(button('Play all'), 'thank-you.mp3')
  await hear(page.locator('.bubble.them', { hasText: hangul('twenty-minutes-heard') }).getByRole('button', { name: 'Play slowly' }), 'twenty-minutes-heard.slow.mp3')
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
      const turn = ride.turns[id]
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
        for (const text of shown) assert.ok(approved.some(e => text.includes(hangul(e)) && !expressionById.get(e).heard), id + ': ' + text)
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

  // 7. Free play, straight to the stop: naming the place and pointing are accepted; nothing is scheduled.
  const free = await play('free', 0.99, { destination: ALT, stop: ALT })
  assert.deepEqual(free.visited, ['greet', 'destination', 'confirm', 'stop', 'thanks'])
  assert.deepEqual(free.said, ['hello', 'to-seoul-station', 'over-there', 'thank-you'])
  assert.equal(free.accuracy, '100%')
  assert.ok(free.started.some(p => p.endsWith('/drop-off-heard.mp3')), 'the driver asks where to stop')
  assert.ok(!free.started.some(p => p.includes('/twenty-minutes-heard')), 'this Variant has no ETA')
  await button('Play with hints').waitFor()
  assert.deepEqual((await nothingLearned()).conversationCards, [], 'a Free run before any Guided run schedules nothing')

  // 8. Guided play with the ETA, every Repair on "Where to?" first: only the intent is right, Repairs are never graded.
  async function repairs() {
    assert.ok((await page.evaluate(() => window.startedClips)).some(p => p.endsWith('/where-to-heard.mp3')), 'the driver asked')
    const chips = page.locator('.repair-chips')
    for (const [repair, replay] of [['pardon', 'where-to-heard.mp3'], ['slowly-please', 'where-to-heard.slow.mp3']]) {
      await reset()
      await chips.getByRole('button', { name: hangul(repair), exact: true }).click()
      await ended(repair + '.mp3')
      await ended(replay)
    }
    await chips.getByRole('button', { name: hangul('speak-english'), exact: true }).click()
    await page.locator('.bubble.them', { hasText: english('where-to-heard') }).waitFor()
  }
  const guided = await play('guided', 0, { destination: 'to-seoul-station' }, { before: { destination: repairs } })
  assert.deepEqual(guided.visited, ['greet', 'destination', 'confirm', 'ask-eta', 'eta-catch', 'stop', 'thanks'])
  assert.equal(guided.accuracy, '86%', '6 of 7: naming the place does not show the address')
  assert.ok(guided.started.some(p => p.endsWith('/twenty-minutes-heard.mp3')), 'the ETA plays')
  assert.ok(guided.started.some(p => p.endsWith('/to-this-address.mp3')), 'the intended Reply is played after the miss')
  // The first Guided run puts the Conversation, and only it, in its own schedule.
  await button('Practise with hints').waitFor()
  let db = await nothingLearned()
  assert.deepEqual(db.conversationCards.map(c => c.conversationId), ['ko-take-taxi'])
  assert.deepEqual(db.conversationRuns.map(r => r.mode), ['free', 'guided'])
  assert.deepEqual(db.foundations, [])

  // 9. Back through Conversations to the unit; Essentials are listed without legacy scripts.
  await click('Back to Conversations')
  assert.deepEqual(await page.locator('.conversations-page h2').allTextContents(), ['Essentials'])
  const firstList = page.locator('.conversations-page h2 + ul').first()
  for (const title of ['Order food or drinks', 'Take a taxi']) await firstList.getByText(title, { exact: true }).waitFor()
  await click('Back to Home')
  await page.getByRole('heading', { name: 'Take a taxi', level: 1 }).waitFor()

  // 10. The unit's checks complete only this unit; the recommendation stays on the earliest unfinished foundation.
  await click('Try both checks')
  await hear(button('Listen'), 'twenty-minutes-heard.mp3')
  await hear(button('Slow'), 'twenty-minutes-heard.slow.mp3')
  await click(english('twenty-minutes-heard'))
  await click('I said it')
  await page.locator('.option').filter({ has: page.getByText(hangul('to-this-address'), { exact: true }) }).click()
  await visible('Lesson complete.')
  await button('Next · Say these first').waitFor()
  await home()
  db = await nothingLearned()
  assert.deepEqual(db.foundations, [{ id: 'taxi' }])
  // The two runs' answers are kept as Conversation answers (no phrase answer, introduction or Learned: nothingLearned).
  assert.deepEqual(['reply', 'catch'].map(kind => db.answers.filter(a => a.kind === kind).length), [9, 3])
  // Stats is the practice calendar: these activities earned no practised day.
  await click('Stats')
  await page.getByRole('heading', { name: 'Your practice', exact: true }).waitFor()
  await page.locator('.calendar-table').waitFor()
  assert.equal(await page.locator('td.is-practised').count(), 0, 'no practised day')
  assert.match(await page.locator('.calendar-facts').innerText(), /Longest streak\s+0 days/)
  await addressNeverStored()

  // 11. Reload: progress persists, the address does not, and a simulated installed entry opens the app.
  await page.reload()
  await home()
  await click('Topics')
  await page.locator('button.row', { hasText: '9. Take a taxi' }).getByText('Done', { exact: true }).waitFor()
  await page.locator('button.row', { hasText: '1. Say these first' }).getByText('Up next', { exact: true }).waitFor()
  await click('Phrasebook')
  await page.getByRole('searchbox').fill('address')
  await click(showAddress)
  await button('Add the address', card).waitFor()
  await bothSpeeds(card, 'to-this-address')
  const installed = await context.newPage()
  await installed.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await installed.goto(base)
  await installed.getByRole('button', { name: 'Continue', exact: true }).waitFor()
  assert.equal(await installed.locator('.home-hero h1').textContent(), firstLesson.title)
  assert.equal(installed.url(), base)
  await installed.locator('nav.tabs').getByRole('button', { name: 'Topics', exact: true }).click()
  await installed.locator('button.row', { hasText: '1. Say these first' }).getByText('Up next', { exact: true }).waitFor()

  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [])
  console.log('Taxi unit browser checks passed (' + (realOffline ? 'offline' : 'online, loopback only') + '): fresh entry, "taxi" lookup at both speeds, address card, unit, Watch, Free, Guided, Repair, unit checks, reload, installed entry; no Expression introduced, scheduled or Learned; address never stored')
} finally {
  await browser?.close()
  await server.close()
}
