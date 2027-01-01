// Ticket 05 end to end in the production build: a fresh account looks up restaurant phrases (both speeds) with no lesson
// done, opens the meal unit, Watches its Conversation, plays it Free (café Variant) and Guided (restaurant Variant)
// with every Repair, passes the unit's checks and confirms that no Expression was introduced, scheduled or Learned.
// Run after npm run build (npm run test:meal:browser does both). Local only: no network beyond loopback.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { essentials } from '../catalog/conversations.ts'
import { expressionById } from '../src/catalog/index.ts'
// Before lesson.ts, which reads them once: the Start Here lines the build puts into the app.
import './start-here-terms.ts'
import { firstLesson } from '../src/path/lesson.ts'
import { readAll } from './relaunch-scenarios.mjs'

const order = essentials.find(c => c.id === 'ko-order-food')
const hangul = id => expressionById.get(id).hangul
const english = id => expressionById.get(id).english
const ALT = Symbol('alternative')

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const viewport = { width: 390, height: 844 }
  const context = await browser.newContext({ viewport })
  // Only loopback: any other request fails the run.
  const outside = []
  await context.route(url => !url.href.startsWith(base), route => { outside.push(route.request().url()); return route.abort() })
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
      // A Clip that plays to its end fires pause, then ended. The app chains the next Clip on that pause (Repair:
      // 네?, then the Line), which replaces the source before ended is dispatched, so count a pause at the end too.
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
  async function bothSpeeds(row, id) {
    await hear(button('Play', row), id + '.mp3')
    await hear(button('Play slowly', row), id + '.slow.mp3')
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

  // 1. A fresh account enters through the landing page, with nothing done.
  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
  await page.getByRole('link', { name: 'Start learning', exact: true }).click()
  await home()

  // 2. Lookup with zero lessons complete: a restaurant phrase at both speeds, then the one grouped For here / To go result.
  await click('Phrasebook')
  const search = page.getByRole('searchbox')
  await search.fill('menu')
  const menu = page.locator('li.row', { has: button(`Show ${english('menu-please')} full screen`) })
  await bothSpeeds(menu, 'menu-please')
  await button(`Show ${english('english-menu')} full screen`).waitFor()
  for (const q of ['to go', 'for here', 'takeaway', '포장']) {
    await search.fill(q)
    const group = page.getByRole('group', { name: 'For here / To go', exact: true })
    assert.equal(await group.count(), 1, q + ': one grouped result, named by its heading')
    for (const id of ['to-go', 'eat-here', 'for-here', 'take-away']) {
      // Each form is reachable inside the group, and nowhere else on the page.
      assert.equal(await button(`Show ${english(id)} full screen`).count(), 1, q + ': ' + id)
      assert.equal(await button(`Show ${english(id)} full screen`, group).count(), 1, q + ': ' + id + ' in the group')
    }
    assert.equal(await button(`Show ${english('for-here-heard')} full screen`).count(), 0, 'the Heard line is listen only')
  }
  const group = page.getByRole('group', { name: 'For here / To go', exact: true })
  await group.getByText('A natural answer at a café counter.').waitFor()
  await bothSpeeds(group.locator('li.row', { has: button(`Show ${english('take-away')} full screen`) }), 'take-away')
  // The Heard line is the last list, after "You may hear" (its Hangul also appears in a form's note).
  await bothSpeeds(group.locator(':scope > ul').last().locator('li.row'), 'for-here-heard')
  await search.clear()
  await home()
  await nothingLearned()

  // 3. The meal unit is directly open, after the five foundations, and reuses their phrases by id.
  await click('Topics')
  await page.getByRole('heading', { name: 'Travel situations', exact: true }).waitFor()
  await click(/^6\. Order food or drinks/)
  await page.getByRole('heading', { name: 'Order food or drinks', level: 1 }).waitFor()
  await visible('Greet the server · from Say these first')
  await visible('Say how many · from Numbers')
  await bothSpeeds(page.locator('li.row', { has: button('Show Hello full screen') }), 'hello')
  await page.locator('summary', { hasText: 'For here / To go' }).click()
  await page.getByText('The usual short answer to 드시고 가세요? at a café counter, for drinks too.').waitFor()

  // 4. The Conversation needs no lesson and no Prepare.
  await click('Practise the conversation')
  await page.locator('.conversation-page .page-title', { hasText: 'Order food or drinks' }).waitFor()
  await visible('No lessons needed. Playing never changes your phrase reviews or Learned count.')
  assert.equal(await button(/^Prepare/).count(), 0)
  await button('Play with hints').waitFor()
  await button('Play without hints').waitFor()

  // 5. Watch: the whole restaurant run plays; any line replays slowly.
  await page.evaluate(() => { window.forcedRandom = 0 })
  await click('Watch')
  await visible(english('how-many-heard'))
  await hear(button('Play all'), 'thank-you.mp3')
  await hear(page.locator('.bubble.them', { hasText: hangul('how-many-heard') }).getByRole('button', { name: 'Play slowly' }), 'how-many-heard.slow.mp3')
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
      const turn = order.turns[id]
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
        // ALT: the accepted alternative on screen (Free play shows the intended Reply and one alternative).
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

  // 6. Free play, café Variant: the approved alternatives are accepted, cash skips the card line, nothing is scheduled.
  const free = await play('free', 0.99, { 'counter-order-reply': ALT, 'for-here-reply': ALT, pay: ALT })
  assert.deepEqual(free.visited, ['greet', 'counter-order-reply', 'for-here-reply', 'total-catch', 'pay', 'thanks'])
  assert.deepEqual(free.said, ['hello', 'this-one-please', 'take-away', 'pay-cash', 'thank-you'])
  assert.equal(free.accuracy, '100%')
  assert.ok(free.started.some(p => p.endsWith('/for-here-heard.mp3')), 'the café asks for here')
  assert.ok(!free.started.some(p => p.endsWith('/insert-card-heard.mp3')), 'cash skips the card instruction')
  await button('Play with hints').waitFor()
  assert.deepEqual((await nothingLearned()).conversationCards, [], 'a Free run before any Guided run schedules nothing')

  // 7. Guided play, restaurant Variant, with every Repair first: only the intent is right, Repairs are never graded.
  async function repairs() {
    const line = (await page.evaluate(() => window.startedClips)).findLast(p => p.includes('/welcome-heard'))
    assert.ok(line, 'the welcome line played')
    const chips = page.locator('.repair-chips')
    for (const [repair, replay] of [['pardon', 'welcome-heard.mp3'], ['slowly-please', 'welcome-heard.slow.mp3']]) {
      await reset()
      await chips.getByRole('button', { name: hangul(repair), exact: true }).click()
      await ended(repair + '.mp3')
      await ended(replay)
    }
    await chips.getByRole('button', { name: hangul('speak-english'), exact: true }).click()
    await page.locator('.bubble.them', { hasText: english('welcome-heard') }).waitFor()
  }
  const guided = await play('guided', 0, { party: 'one-person' }, { before: { greet: repairs } })
  assert.deepEqual(guided.visited, ['greet', 'party', 'table-order-reply', 'total-catch', 'pay', 'thanks'])
  assert.equal(guided.accuracy, '83%', '5 of 6: "just one person" does not say there are two of you')
  assert.ok(guided.started.some(p => p.endsWith('/insert-card-heard.mp3')), 'card payment hears the card instruction')
  assert.ok(!guided.started.some(p => p.endsWith('/for-here-heard.mp3')), 'the restaurant never asks for here')
  // The first Guided run puts the Conversation, and only it, in its own schedule.
  await button('Play', page.locator('.conversation-page')).waitFor()
  await button('Practise with hints').waitFor()
  let db = await nothingLearned()
  assert.deepEqual(db.conversationCards.map(c => c.conversationId), ['ko-order-food'])
  assert.deepEqual(db.conversationRuns.map(r => r.mode), ['free', 'guided'])
  assert.deepEqual(db.foundations, [])

  // 8. Back through Conversations to the unit; Essentials are listed first.
  await click('Back to Conversations')
  const lists = await page.locator('.conversations-page h2').allTextContents()
  assert.deepEqual(lists, ['Essentials'])
  await click('Back to Home')
  await page.getByRole('heading', { name: 'Order food or drinks', level: 1 }).waitFor()

  // 9. The unit's checks complete only this unit; the recommendation stays on the earliest unfinished foundation.
  await click('Try both checks')
  await hear(button('Listen'), 'how-many-heard.mp3')
  await hear(button('Slow'), 'how-many-heard.slow.mp3')
  await click(english('how-many-heard'))
  await click('I said it')
  await page.locator('.option').filter({ has: page.getByText(hangul('two-people'), { exact: true }) }).click()
  await visible('Lesson complete.')
  await button('Next · Say these first').waitFor()
  await home()
  db = await nothingLearned()
  assert.deepEqual(db.foundations, [{ id: 'meal' }])
  // The two runs' answers are kept as Conversation answers (no phrase answer, introduction or Learned: nothingLearned).
  assert.deepEqual(['reply', 'catch'].map(kind => db.answers.filter(a => a.kind === kind).length), [10, 2])
  // Stats is the practice calendar: these activities earned no practised day.
  await click('Stats')
  await page.getByRole('heading', { name: 'Your practice', exact: true }).waitFor()
  await page.locator('.calendar-table').waitFor()
  assert.equal(await page.locator('td.is-practised').count(), 0, 'no practised day')
  assert.match(await page.locator('.calendar-facts').innerText(), /Longest streak\s+0 days/)

  // 10. It persists, and a simulated installed entry opens the app on the same recommendation.
  await page.reload()
  await home()
  await click('Topics')
  await page.locator('button.row', { hasText: '6. Order food or drinks' }).getByText('Done', { exact: true }).waitFor()
  await page.locator('button.row', { hasText: '1. Say these first' }).getByText('Up next', { exact: true }).waitFor()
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
  console.log('Meal unit browser checks passed: fresh entry, lookup at both speeds, grouped For here / To go, Watch, Free, Guided, Repair, unit checks, installed entry; no Expression introduced, scheduled or Learned')
} finally {
  await browser?.close()
  await server.close()
}
