// Ticket 10 release blockers, end to end in the production build at 390×844 (loopback only):
// - The landing page and the app show only the course (src/catalog/inventory.ts): its count, no omitted phrase.
// - With zero lessons, lookup finds the train/exit and payment phrases and plays them at both speeds.
// - The two ported units, Buy and pay at a shop and Find the right train or exit, open directly from Topics, play at
//   both speeds, and lead into their Essentials Conversations: Watch, Free (with the approved alternative), Guided
//   (opposite reply marked wrong) with every Repair, and Help over an active Conversation. Their checks complete only
//   themselves; no Expression is introduced, scheduled or Learned.
// - Conversations lists the six Essentials and nothing else; no original script is listed.
// - Stored Progress for omitted Expressions and a retired script's schedule is kept untouched, but never due, in Focus,
//   counted or listed.
// - The path starts with Hello, and a Topic's Learn session introduces its part of the course in order.
// Run after npm run build (npm run test:essentials:browser does both).
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { conversations, essentials } from '../catalog/conversations.ts'
import { expressionById } from '../src/catalog/index.ts'
import { koreanCourse, learnCatalog } from '../src/catalog/inventory.ts'
import { newConversationCard, newDirectionCard } from '../src/domain/scheduler.ts'
// Before lesson.ts, which reads them once: the Start Here lines the build puts into the app.
import './start-here-terms.ts'
import { firstLesson } from '../src/path/lesson.ts'
import { readAll } from './relaunch-scenarios.mjs'

const shop = essentials.find(c => c.id === 'ko-shop-pay')
const train = essentials.find(c => c.id === 'ko-train-exit')
const hangul = id => expressionById.get(id).hangul
const english = id => expressionById.get(id).english
const ALT = Symbol('alternative')
const OMITTED = ['keep-up-good-work', 'ticket-to-busan', 'gift-wrap-heard', 'thanks-for-help']

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const outside = []
  await context.route(url => !url.href.startsWith(base), route => { outside.push(route.request().url()); return route.abort() })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(10000)
  await page.addInitScript(() => {
    window.endedClips = []
    window.startedClips = []
    window.runStartedClips = []
    const NativeAudio = window.Audio
    window.Audio = function (...args) {
      const audio = new NativeAudio(...args)
      const finished = () => { if (audio.ended) window.endedClips.push(new URL(audio.currentSrc).pathname) }
      audio.addEventListener('pause', finished)
      audio.addEventListener('ended', finished)
      const play = audio.play.bind(audio)
      audio.play = () => { const path = new URL(audio.src).pathname; window.startedClips.push(path); window.runStartedClips.push(path); return play() }
      return audio
    }
    const random = Math.random
    window.forcedRandom = null
    Math.random = () => window.forcedRandom ?? random()
  })
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const click = (name, scope) => button(name, scope).click()
  const visible = (text, scope = page) => scope.getByText(text, { exact: true }).first().waitFor()
  const reset = () => page.evaluate(() => { window.endedClips = []; window.startedClips = [] })
  const ended = file => page.waitForFunction(f => window.endedClips.some(p => p.endsWith('/' + f)), file, { timeout: 30000 })
    .catch(async err => {
      const clips = await page.evaluate(() => ({ started: window.startedClips, ended: window.endedClips }))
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
  /** The Progress of every screen but the path's lessons, whose own tables are still empty (`path`). */
  const stored = async ({ path = [] } = {}) => {
    const all = await page.evaluate(readAll)
    for (const name of ['runs', 'responses', 'finishes', 'introductions']) assert.deepEqual(all['lingo-lite-loop.ko'].stores[name], [], `the path has no ${name}`)
    assert.deepEqual(all['lingo-lite-loop.ko'].stores.cards, path)
    assert.deepEqual(all['lingo-lite-loop'].stores.days, [], 'no practised day')
    return all['lingo-lite-manual'].stores
  }
  // Stored Progress seeded in step 3: omitted Expressions and a retired script, as an older install could hold them.
  const past = Date.now() - 3 * 86_400_000
  const learnedCard = id => ({ ...newDirectionCard(id, 'speak', past), stability: 30, learnedAt: past, due: past })
  const seeded = {
    introductions: [{ expressionId: 'keep-up-good-work', at: past }, { expressionId: 'ticket-to-busan', at: past }],
    cards: [learnedCard('keep-up-good-work'), learnedCard('ticket-to-busan')],
    focus: [{ expressionId: 'ticket-to-busan', at: past }],
    conversationCards: [{ ...newConversationCard('convenience-store', past), due: past }],
  }
  const isSeeded = (name, row) => (seeded[name] ?? []).some(s => JSON.stringify(s) === JSON.stringify(row))
  /** Nothing but Conversation practice was written, apart from the untouched seeded rows. */
  async function nothingLearned() {
    const db = await stored()
    for (const name of Object.keys(db)) db[name] = db[name].filter(row => !isSeeded(name, row))
    assert.deepEqual(db.cards, [], 'no Expression card')
    assert.deepEqual(db.introductions, [], 'no Expression introduced')
    assert.deepEqual(db.focus, [], 'nothing put in Focus')
    assert.deepEqual(db.stars, [], 'no Topic stars')
    assert.ok(db.answers.every(a => a.kind === 'reply' || a.kind === 'catch'), 'only Conversation answers')
    return db
  }
  async function home() {
    await click('Home')
    await button('Continue').waitFor()
  }
  /** Topics count the course, all of it and nothing else, and nothing in it is introduced or Learned. */
  async function untouchedCourse() {
    await click('Topics')
    await page.locator('li.row.topic').first().waitFor()
    const counts = (await page.locator('li.row.topic .muted').allTextContents()).map(text => /^0\/(\d+) introduced · 0 Learned$/.exec(text.trim()))
    assert.ok(counts.every(Boolean), 'nothing is introduced or Learned')
    assert.equal(counts.reduce((sum, m) => sum + Number(m[1]), 0), learnCatalog.length, 'the whole course and nothing else')
  }

  // 1. The landing page: the course's count, and no omitted phrase on its board.
  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
  await page.locator('.board-rows li').first().waitFor()
  assert.match(await page.locator('.about').textContent(), new RegExp(`\\b${learnCatalog.length} everyday travel phrases`))
  const boardText = []
  for (let i = 0; i < 3; i++) {
    boardText.push(...await page.locator('.board-rows .sr').allTextContents())
    await page.getByRole('button', { name: 'Next phrase', exact: true }).click()
  }
  assert.equal(new Set(boardText).size, 9, 'the board shows three phrases, in English, Romanization and Hangul')
  for (const id of OMITTED) for (const text of [english(id), expressionById.get(id).romanization]) assert.ok(!boardText.includes(text), 'not on the landing board: ' + id)
  const landing = await page.locator('body').textContent()
  for (const id of OMITTED) assert.ok(!landing.includes(expressionById.get(id).romanization), 'not on the landing page: ' + id)
  await page.getByRole('link', { name: 'Start learning', exact: true }).click()
  await home()
  await untouchedCourse()

  // 2. Lookup with zero lessons: station, exit and card payment cards at both speeds; "cash only" is listen only.
  await click('Phrasebook')
  const search = page.getByRole('searchbox')
  for (const [q, id] of [['exit', 'which-exit'], ['station', 'station-where'], ['train line', 'which-line'], ['pay by card', 'card-ok'], ['price', 'how-much']]) {
    await search.fill(q)
    await bothSpeeds(page.locator('li.row', { has: button(`Show ${english(id)} full screen`) }), id)
  }
  await click(`Show ${english('how-much')} full screen`)
  const card = page.locator('section.show')
  await card.getByText(hangul('how-much'), { exact: true }).waitFor()
  await bothSpeeds(card, 'how-much')
  await card.getByText('Tap anywhere to close').click()
  await search.fill('cash only')
  const heardRow = page.locator('li.row.heard', { hasText: hangul('cash-only-heard') })
  await bothSpeeds(heardRow, 'cash-only-heard')
  assert.equal(await heardRow.getByRole('button', { name: /^Show / }).count(), 0, 'a Heard line has no Show')
  for (const id of OMITTED) {
    await search.fill(english(id))
    assert.equal(await page.locator(`.row-main[aria-label="Show ${english(id)} full screen"]`).count(), 0, 'lookup never finds ' + id)
  }
  await search.clear()
  await home()
  await nothingLearned()

  // 3. Topics: the eleven Start Here steps, the two new units in place, and no Topic left with nothing to learn.
  await click('Topics')
  await page.getByRole('heading', { name: 'Travel situations', exact: true }).waitFor()
  const steps = await page.locator('.screen ol button.row').evaluateAll(b => b.map(x => x.firstElementChild.textContent))
  assert.deepEqual(steps, [
    '1. Say these first', '2. Numbers', '3. Days and relative time', '4. Months and dates', '5. Build a useful sentence',
    '6. Order food or drinks', '7. Buy and pay at a shop', '8. Find the right train or exit', '9. Take a taxi',
    '10. Check in at a hotel', '11. Ask for help at a pharmacy',
  ])
  assert.equal(await page.getByText('Small talk', { exact: true }).count(), 0, 'an omitted-only Topic is not listed')
  await page.locator('li.row.topic', { hasText: 'Greetings & courtesy' }).getByText('0/7 introduced · 0 Learned').waitFor()

  /** One Conversation run; `picks` chooses per Turn id, unlisted Replies take the intended one. */
  async function play(conversation, mode, random, picks, { before } = {}) {
    await page.evaluate(r => { window.forcedRandom = r; window.runStartedClips = [] }, random)
    await reset()
    const first = mode === 'guided' ? 'Play with hints' : 'Play without hints'
    const repeat = mode === 'guided' ? 'Practise with hints' : 'Play'
    await button(first).or(button(repeat)).click()
    const visited = []
    const said = []
    for (;;) {
      const state = await page.waitForFunction(() => {
        const finish = [...document.querySelectorAll('button')].find(b => b.textContent.trim() === 'Finish')
        if (finish) return 'end'
        const panel = document.querySelector('.reply-panel')
        if (panel && !panel.querySelector('.option:disabled')) return panel.dataset.turn
        const next = [...document.querySelectorAll('.session button.primary-action')]
          .find(b => b.textContent.trim() === 'Next' && !b.closest('.reply-panel'))
        return next ? 'line' : false
      }).then(h => h.jsonValue())
      if (state === 'end') break
      if (state === 'line') { await click('Next'); continue }
      const id = state
      const turn = conversation.turns[id]
      visited.push(id)
      if (before?.[id]) await before[id]()
      const panel = page.locator(`.reply-panel[data-turn="${id}"]`)
      if (turn.kind === 'catch') {
        await panel.getByRole('button', { name: picks[id] ?? turn.answer, exact: true }).click()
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
        if (picks[id] === ALT) assert.equal(alternatives.length, 1, id + ': Free play offers the alternative')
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
    const started = await page.evaluate(() => window.runStartedClips)
    await click('Done')
    return { visited, said, accuracy, started }
  }
  /** Every Repair on the latest Line: repeat, slower (each replays it), then English (its text appears). */
  async function repairs(line) {
    const chips = page.locator('.repair-chips')
    for (const [repair, replay] of [['pardon', line + '.mp3'], ['slowly-please', line + '.slow.mp3']]) {
      await reset()
      await chips.getByRole('button', { name: hangul(repair), exact: true }).click()
      await ended(repair + '.mp3')
      await ended(replay)
    }
    await chips.getByRole('button', { name: hangul('speak-english'), exact: true }).click()
    await page.locator('.bubble.them', { hasText: english(line) }).waitFor()
  }
  /** Help over the active Conversation: one tap, a dialog, Escape, and the same Turn is still there. */
  async function helpOver(turnId) {
    await click('Help')
    const dialog = page.getByRole('dialog', { name: 'Help' })
    await dialog.waitFor()
    await page.keyboard.press('Escape')
    await dialog.waitFor({ state: 'hidden' })
    await page.locator(`.reply-panel[data-turn="${turnId}"]`).waitFor()
  }

  // 4. Buy and pay at a shop, opened directly with zero lessons done.
  await page.locator('button.row', { hasText: '7. Buy and pay at a shop' }).getByText('Start', { exact: true }).waitFor()
  await click(/^7\. Buy and pay at a shop/)
  await page.getByRole('heading', { name: 'Buy and pay at a shop', level: 1 }).waitFor()
  await visible('Close with thanks · from Say these first')
  await bothSpeeds(page.locator('li.row', { has: button('Show Thank you full screen') }), 'thank-you')
  await bothSpeeds(page.locator('li.row', { hasText: 'You may hear · cash only' }), 'cash-only-heard')
  await click(`Show ${english('card-ok')} full screen`)
  const dialog = page.locator('dialog.foundation-show')
  await bothSpeeds(dialog, 'card-ok')
  await click('Close', dialog)
  await page.locator('summary', { hasText: 'You may hear' }).click()
  await bothSpeeds(page.locator('li.row', { hasText: hangul('price-4500-heard') }), 'price-4500-heard')
  await click('Practise the conversation')
  await page.locator('.conversation-page .page-title', { hasText: 'Buy and pay at a shop' }).waitFor()
  await visible('No lessons needed. Playing never changes your phrase reviews or Learned count.')
  assert.equal(await button(/^Prepare/).count(), 0)
  // A Conversation-only clerk line is never marked as a new phrase to learn; a course phrase is.
  assert.equal(await page.locator('.conversation-page li.row', { hasText: hangul('price-4500-heard') }).locator('.focus-not-met').count(), 0)
  assert.equal(await page.locator('.conversation-page li.row', { hasText: hangul('card-ok') }).locator('.focus-not-met').count(), 1)

  // Watch, card refused: the cash-only branch plays to the thanks; a clerk line replays slowly.
  await page.evaluate(() => { window.forcedRandom = 0.99 })
  await click('Watch')
  await visible(english('cash-only-heard'))
  await hear(button('Play all'), 'thank-you.mp3')
  await hear(page.locator('.bubble.them', { hasText: hangul('price-4500-heard') }).getByRole('button', { name: 'Play slowly' }), 'price-4500-heard.slow.mp3')
  await click('Back')
  await page.evaluate(() => { window.forcedRandom = null })

  // Free play: paying cash straight away is the approved alternative; nothing is scheduled.
  const shopFree = await play(shop, 'free', 0, { pay: ALT })
  assert.deepEqual(shopFree.visited, ['amount', 'pay', 'thanks'])
  assert.deepEqual(shopFree.said, ['pay-cash', 'thank-you'])
  assert.equal(shopFree.accuracy, '100%')
  assert.deepEqual((await nothingLearned()).conversationCards, [])

  // Guided play, cash only, every Repair and Help on the card question: cash is not what the intent asks.
  const shopGuided = await play(shop, 'guided', 0.99, { pay: 'pay-cash' }, {
    before: { pay: async () => { await repairs('price-4500-heard'); await helpOver('pay') } },
  })
  assert.deepEqual(shopGuided.visited, ['amount', 'pay', 'cash', 'thanks'])
  assert.equal(shopGuided.accuracy, '75%', '3 of 4: paying cash when asked about the card is wrong in Guided play')
  assert.ok(shopGuided.started.some(p => p.endsWith('/card-ok.mp3')), 'the intended Reply plays after the miss')
  assert.ok(shopGuided.started.some(p => p.endsWith('/cash-only-heard.mp3')), 'the card is refused')
  assert.deepEqual((await nothingLearned()).conversationCards.map(c => c.conversationId), ['ko-shop-pay'])

  // 5. Conversations lists the six Essentials, in Start Here order, and nothing else.
  await click('Back to Conversations')
  assert.deepEqual(await page.locator('.conversations-page h2').allTextContents(), ['Essentials'])
  const titles = await page.locator('.conversations-page .conversation-row .topic-main > span:first-child').allTextContents()
  assert.deepEqual([...titles].sort(), essentials.map(c => c.title).sort())
  const listed = await page.locator('.conversations-page').textContent()
  for (const c of conversations) assert.ok(!titles.includes(c.title), 'not listed: ' + c.id)
  assert.ok(!listed.includes('More conversations'))
  await click('Back to Home')
  await page.getByRole('heading', { name: 'Buy and pay at a shop', level: 1 }).waitFor()

  // The unit's checks: catch "cash only", ask about the card. Only this unit is completed.
  await click('Try both checks')
  await hear(button('Listen'), 'cash-only-heard.mp3')
  await hear(button('Slow'), 'cash-only-heard.slow.mp3')
  await click(english('cash-only-heard'))
  await click('I said it')
  await page.locator('.option').filter({ has: page.getByText(hangul('card-ok'), { exact: true }) }).click()
  await visible('Lesson complete.')
  await button('Next · Say these first').waitFor()
  assert.deepEqual((await nothingLearned()).foundations, [{ id: 'shop' }])

  // 6. Find the right train or exit, opened directly from Topics.
  await click('Topics')
  await click(/^8\. Find the right train or exit/)
  await page.getByRole('heading', { name: 'Find the right train or exit', level: 1 }).waitFor()
  await visible('Get their attention · from Say these first')
  for (const id of ['station-where', 'which-exit']) await bothSpeeds(page.locator('li.row', { has: button(`Show ${english(id)} full screen`) }), id)
  await bothSpeeds(page.locator('li.row', { hasText: 'You may hear · directions' }), 'go-straight-right-heard')
  await page.locator('summary', { hasText: 'Inside the station' }).click()
  await bothSpeeds(page.locator('li.row', { has: button(`Show ${english('where-transfer')} full screen`) }), 'where-transfer')
  await click('Practise the conversation')
  await page.locator('.conversation-page .page-title', { hasText: 'Find the right train or exit' }).waitFor()
  assert.equal(await button(/^Prepare/).count(), 0)
  await click('Watch')
  await visible(english('go-straight-right-heard'))
  await hear(button('Play all'), 'thank-you.mp3')
  await hear(page.locator('.bubble.them', { hasText: hangul('go-straight-right-heard') }).getByRole('button', { name: 'Play slowly' }), 'go-straight-right-heard.slow.mp3')
  await click('Back')
  // Guided first: asking which exit before finding the station is wrong; every Repair and Help on the directions.
  const trainGuided = await play(train, 'guided', 0, { ask: 'which-exit' }, {
    before: { thanks: async () => { await repairs('go-straight-right-heard'); await helpOver('thanks') } },
  })
  assert.deepEqual(trainGuided.visited, ['ask', 'catch', 'thanks'])
  assert.equal(trainGuided.accuracy, '67%')
  assert.ok(trainGuided.started.some(p => p.endsWith('/station-where.mp3')), 'the intended Reply plays after the miss')
  // Then Free: graded into the Conversation's own schedule, never an Expression's.
  const trainFree = await play(train, 'free', 0, {})
  assert.deepEqual(trainFree.visited, ['ask', 'catch', 'thanks'])
  assert.equal(trainFree.accuracy, '100%')
  let db = await nothingLearned()
  assert.deepEqual(db.conversationCards.map(c => c.conversationId).sort(), ['ko-shop-pay', 'ko-train-exit'])
  assert.deepEqual(db.conversationRuns.map(r => [r.conversationId, r.mode]), [
    ['ko-shop-pay', 'free'], ['ko-shop-pay', 'guided'], ['ko-train-exit', 'guided'], ['ko-train-exit', 'free'],
  ])
  await click('Back to Conversations')
  await click('Back to Home')
  await click('Try both checks')
  await hear(button('Listen'), 'go-straight-right-heard.mp3')
  await click(english('go-straight-right-heard'))
  await click('I said it')
  await page.locator('.option').filter({ has: page.getByText(hangul('station-where'), { exact: true }) }).click()
  await visible('Lesson complete.')
  db = await nothingLearned()
  assert.deepEqual(db.foundations, [{ id: 'shop' }, { id: 'train' }])
  await home()
  await untouchedCourse()

  // 7. Seed stored Progress for omitted Expressions and a retired script; kept untouched, never surfaced. The cards are
  // also put among the path's own, which are the ones its reviews come from.
  await page.evaluate(async writes => {
    for (const [name, rows] of writes) {
      const db = await new Promise((resolve, reject) => { const r = indexedDB.open(name); r.onsuccess = () => resolve(r.result); r.onerror = () => reject(r.error) })
      const tx = db.transaction(Object.keys(rows), 'readwrite')
      for (const [store, list] of Object.entries(rows)) for (const row of list) tx.objectStore(store).put(row)
      await new Promise((resolve, reject) => { tx.oncomplete = resolve; tx.onerror = () => reject(tx.error) })
      db.close()
    }
  }, [['lingo-lite-manual', seeded], ['lingo-lite-loop.ko', { cards: seeded.cards }]])
  await page.reload()
  await home()
  await page.getByText(`Learn ${firstLesson.teach.length} new phrases and use them.`, { exact: true }).waitFor()
  await click('Your path')
  await button('Conversations').waitFor()
  assert.equal(await page.getByText(/reviews? (is|are) due/).count(), 0, 'an omitted card is never due')
  assert.equal(await button(/^(Review due|Practise learned) phrases$/).count(), 0, 'nor offered as extra practice')
  assert.equal(await button('Practise Focus phrases').count(), 0, 'nor in Focus')
  await untouchedCourse()
  await home()
  await click('Your path')
  await click('Conversations')
  const list = await page.locator('.conversations-page').textContent()
  assert.ok(!list.includes('Convenience store') && !list.includes('Due'), 'the retired script is not listed or due')
  await click('Back to Home')
  await click('Stats')
  assert.match(await page.locator('.calendar-facts').innerText(), /Current streak\s+0 days\s+Longest streak\s+0 days/)
  await click('Topics')
  await page.locator('li.row.topic').first().waitFor()
  assert.equal(await page.getByText('Small talk', { exact: true }).count(), 0)
  const omittedCards = [...seeded.cards].sort((a, b) => a.key.localeCompare(b.key))
  db = await stored({ path: omittedCards })
  for (const [name, rows] of Object.entries(seeded)) for (const row of rows) assert.ok(db[name].some(r => JSON.stringify(r) === JSON.stringify(row)), 'kept untouched in ' + name)

  // 8. A Topic's Learn session introduces its part of the course in order: Say these first comes first.
  assert.deepEqual(koreanCourse.slice(0, 5), ['hello', 'thank-you', 'excuse-me-attention', 'help-me-please', 'once-more'])
  const greetings = koreanCourse.filter(id => expressionById.get(id).topic === 'greetings').slice(0, 5)
  assert.deepEqual(greetings.slice(0, 2), ['hello', 'thank-you'])
  await page.locator('li.row.topic', { hasText: 'Greetings & courtesy' }).locator('.topic-learn').click()
  for (const id of greetings) {
    await page.locator('.session-body').getByText(hangul(id), { exact: true }).first().waitFor()
    await click('Next')
  }
  await click('End session')
  await page.locator('li.row.topic').first().waitFor()
  db = await stored({ path: omittedCards })
  const fresh = db.introductions.map(i => i.expressionId).filter(id => !seeded.introductions.some(s => s.expressionId === id))
  assert.deepEqual(fresh.sort(), [...greetings].sort())

  // The path's first lesson: the greeting first, then its two other phrases.
  assert.deepEqual(firstLesson.teach.map(t => t.expressionId), ['hello', 'help-me-please', 'thank-you'])
  await home()
  await click('Continue')
  for (const { expressionId } of firstLesson.teach) {
    await page.getByRole('heading', { name: english(expressionId), exact: true }).waitFor()
    await click('Next')
  }

  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [])
  console.log('Essentials browser checks passed (online, loopback only): course-only landing and lookup at both speeds; ' +
    'shop and train units opened directly, Watch, Free (alternative), Guided (opposite wrong) with every Repair and Help, unit checks; ' +
    'six Essentials listed and no original script; omitted and retired stored records kept but never due, focused, counted or listed; ' +
    'the path and a fresh Learn session start with Hello')
} finally {
  await browser?.close()
  await server.close()
}
