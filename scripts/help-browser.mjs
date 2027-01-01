// Ticket 09 end to end in the production build, in Chromium at phone width (390×844, then 320×568): Quick Phrases and
// Help for a fresh account with no lesson done.
// - Phrasebook: search first, the pinned Quick Phrases (repair first) next, then the core browsed by situation, Basics
//   first. Search covers the core only: aliases, romanization and Hangul find the right card, "This one, please" and
//   "For here / To go" are single grouped results, Heard Expressions come last, listen only, with no Show and no Echo.
//   Omitted and withheld lines are never found.
// - Help is one tap from every screen: Home, Topics, Phrasebook and its show card, Stats, Settings, the Echo lab, a
//   Start Here lesson, its full-screen card and its check, Conversations, a Conversation's page, Watch, a Guided
//   Conversation mid-turn, a Topic's Learn session, a session summary and a new phrase in a path lesson. Each time, the
//   screen underneath is exactly where it was after Help closes, and storage is unchanged by Help.
//   Where Help does change something, a path lesson's or a review's waiting question, scripts/loop-browser.mjs
//   lookupReturn and reviewsAndHelp check it. The old Focus page and Review session no longer have a way in: Focus and
//   reviews are practised in the path's own sessions.
// - Keyboard: Help is reachable with Tab, opens with Enter, keeps focus inside, closes with Escape and returns focus.
// - No lookup or Help use introduces, schedules, Learns or completes anything.
// Run after npm run build (npm run test:help:browser does both). Local only: no network beyond loopback.
// Not covered here (release checks on a real iPhone, Ticket 10): VoiceOver, iOS Dynamic Type, airplane-mode audio.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { essentials } from '../catalog/conversations.ts'
import { expressionById } from '../src/catalog/index.ts'
import { core, helpSections, quickPhrases, situations } from '../src/catalog/essentials.ts'
import { withheld } from '../src/catalog/withheld.ts'
// Before lesson.ts, which reads them once: the Start Here lines the build puts into the app.
import './start-here-terms.ts'
import { firstLesson } from '../src/path/lesson.ts'
import { readAll } from './relaunch-scenarios.mjs'

const hangul = id => expressionById.get(id).hangul
const english = id => expressionById.get(id).english
const show = id => `Show ${english(id)} full screen`
const heldHangul = new Set([...withheld].map(hangul))
const pharmacy = essentials.find(c => c.id === 'ko-pharmacy-help')

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
const errors = []
const outside = []
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })

  async function open(viewport) {
    const context = await browser.newContext({ viewport })
    await context.route(url => !url.href.startsWith(base), route => { outside.push(route.request().url()); return route.abort() })
    const page = await context.newPage()
    page.on('pageerror', err => errors.push(err.message))
    page.setDefaultTimeout(10000)
    await page.addInitScript(() => {
      window.endedClips = []
      window.startedClips = []
      const NativeAudio = window.Audio
      window.Audio = function (...args) {
        const audio = new NativeAudio(...args)
        const finished = () => { if (audio.ended) window.endedClips.push(new URL(audio.currentSrc).pathname) }
        audio.addEventListener('pause', finished)
        audio.addEventListener('ended', finished)
        const play = audio.play.bind(audio)
        audio.play = () => { window.startedClips.push(new URL(audio.src).pathname); return play() }
        return audio
      }
      const random = Math.random
      window.forcedRandom = null
      Math.random = () => window.forcedRandom ?? random()
    })
    return { context, page }
  }

  const { page } = await open({ width: 390, height: 844 })
  const button = (name, scope = page) => scope.getByRole('button', { name, exact: typeof name === 'string' })
  const click = (name, scope) => button(name, scope).click()
  const visible = (text, scope = page) => scope.getByText(text, { exact: true }).first().waitFor()
  const reset = () => page.evaluate(() => { window.endedClips = []; window.startedClips = [] })
  const ended = file => page.waitForFunction(f => window.endedClips.some(p => p.endsWith('/' + f)), file, { timeout: 30000 })
  async function hear(control, file) {
    await reset()
    await control.click()
    await ended(file)
  }
  async function bothSpeeds(scope, id) {
    await hear(button('Play', scope), id + '.mp3')
    await hear(button('Play slowly', scope), id + '.slow.mp3')
  }
  /** Every row on the device, by "database/store". */
  const stored = async () => Object.fromEntries(Object.entries(await page.evaluate(readAll))
    .flatMap(([db, { stores }]) => Object.entries(stores).map(([name, rows]) => [`${db}/${name}`, rows])))
  async function nothingLearned() {
    const db = await stored()
    for (const table of ['cards', 'introductions', 'stars', 'focus', 'foundations', 'sessions', 'answers', 'conversationCards', 'conversationRuns']) {
      assert.deepEqual(db['lingo-lite-manual/' + table], [], table + ' is empty')
    }
    for (const table of ['runs', 'responses', 'finishes', 'introductions', 'cards']) assert.deepEqual(db['lingo-lite-loop.ko/' + table], [], `the path’s ${table} is empty`)
    for (const table of ['days', 'awards']) assert.deepEqual(db['lingo-lite-loop/' + table], [], table + ' is empty')
    assert.ok(!Object.keys(db).some(name => name.endsWith('/ignored')), 'there is no Ignore')
  }
  const home = () => button('Continue').waitFor()
  const noBoard = async () => assert.equal(await page.locator('.board, .flap, [aria-label="Departures"]').count(), 0, 'no departure board in the app')
  const helpDialog = page.getByRole('dialog', { name: 'Help' })
  const active = () => page.evaluate(() => {
    const el = document.activeElement
    return { id: el?.id, text: el?.textContent?.trim(), inHelp: !!el?.closest('dialog.help') }
  })
  /** Fails if the scope renders a withheld Expression: its exact Hangul, so 약 never matches 약국. */
  async function noWithheld(where, scope = page) {
    for (const text of await scope.locator('[lang="ko"]').allTextContents()) assert.ok(!heldHangul.has(text.trim()), `${where}: shows withheld ${text}`)
  }
  const sorted = db => Object.fromEntries(Object.entries(db).map(([k, v]) => [k, [...v].map(r => JSON.stringify(r)).sort()]))
  const viewport = () => page.viewportSize()

  /**
   * Help, one tap from the current screen: it is visible at the top without scrolling and clear of the header's own
   * controls, opens as a modal over the screen, shows a card and plays it at both speeds, then closes. `snapshot` reads
   * the screen's state, which must be the same afterwards; storage must be untouched by Help.
   */
  async function helpFrom(where, { snapshot = async () => null, scope = page, card = 'slowly-please', close = 'button' } = {}) {
    const helpButton = button('Help', scope)
    await helpButton.waitFor()
    const box = await helpButton.boundingBox()
    assert.ok(box.y >= 0 && box.y + box.height <= 80 && box.x + box.width <= viewport().width, `${where}: Help is at the top, on screen: ${JSON.stringify(box)}`)
    assert.ok(box.height >= 44, `${where}: Help is a 44px target`)
    // Nothing the header offers sits under Help.
    for (const other of await page.locator('.app-header > *, .session-head > *').all()) {
      if (!(await other.isVisible())) continue
      const b = await other.boundingBox()
      const overlap = b.x < box.x + box.width && box.x < b.x + b.width && b.y < box.y + box.height && box.y < b.y + b.height
      assert.ok(!overlap, `${where}: Help covers ${await other.evaluate(e => e.className)}`)
    }
    const state = await snapshot()
    const before = sorted(await stored())
    await helpButton.click()
    await helpDialog.waitFor()
    assert.ok(await page.locator('dialog.help').evaluate(d => d.matches(':modal')), `${where}: Help is modal`)
    assert.equal((await active()).id, 'help-title', `${where}: focus moves to the Help heading`)
    await noWithheld(where + ' Help', helpDialog)
    await click(show(card), helpDialog)
    await helpDialog.getByText(hangul(card), { exact: true }).waitFor()
    await bothSpeeds(helpDialog.locator('section.show'), card)
    await click('Back to Help', helpDialog)
    await button(show(card), helpDialog).waitFor()
    if (close === 'escape') await page.keyboard.press('Escape')
    else await click('Close', helpDialog)
    await helpDialog.waitFor({ state: 'detached' })
    assert.deepEqual(sorted(await stored()), before, `${where}: Help changed nothing in storage`)
    assert.deepEqual(await snapshot(), state, `${where}: the screen is where it was`)
    await noBoard()
  }

  // 1. A fresh account enters through the landing page; Help is on Home straight away.
  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
  await page.getByRole('link', { name: 'Start learning', exact: true }).click()
  await home()
  await helpFrom('Home', { snapshot: () => page.locator('.path-home').textContent() })

  // 2. Keyboard: Tab reaches Help, Enter opens it, Tab stays inside, Escape closes it and focus returns to Help.
  await page.locator('body').click({ position: { x: 5, y: 400 } })
  let reached = false
  for (let i = 0; i < 40 && !reached; i++) {
    await page.keyboard.press('Tab')
    reached = (await active()).text === 'Help'
  }
  assert.ok(reached, 'Help is reachable with Tab')
  await page.keyboard.press('Enter')
  await helpDialog.waitFor()
  assert.equal((await active()).id, 'help-title')
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press('Tab')
    assert.ok((await active()).inHelp, 'focus stays inside Help, tab ' + i)
  }
  // A card by keyboard: focus it, Enter shows it, Back to Help returns to the list's heading.
  await button(show('once-more'), helpDialog).focus()
  await page.keyboard.press('Enter')
  await helpDialog.getByText(hangul('once-more'), { exact: true }).waitFor()
  await button('Back to Help', helpDialog).focus()
  await page.keyboard.press('Enter')
  await button(show('once-more'), helpDialog).waitFor()
  assert.equal((await active()).id, 'help-title')
  await page.keyboard.press('Escape')
  await helpDialog.waitFor({ state: 'detached' })
  assert.equal((await active()).text, 'Help', 'focus returns to the Help button')

  // 3. Help's contents: everyday assistance only, no withheld line, no Focus, Ignore or Echo; its search covers the core.
  await click('Help')
  for (const s of helpSections) {
    await helpDialog.getByRole('heading', { name: s.title, exact: true }).waitFor()
    for (const id of s.ids) await button(show(id), helpDialog).waitFor()
  }
  assert.equal(await helpDialog.locator('.ignore-toggle, .focus-pin, .echo-button, [class*="echo"]').count(), 0, 'Help has no progress controls')
  await visible('Everyday help only. This version has no emergency or allergy cards.', helpDialog)
  const helpSearch = helpDialog.getByRole('searchbox', { name: 'Search all quick phrases' })
  await helpSearch.fill('card')
  await button(show('card-ok'), helpDialog).waitFor()
  for (const q of ['allergy', 'ambulance', 'police', 'medicine', 'dosage', '알레르기', '119']) {
    await helpSearch.fill(q)
    await visible(`Nothing matches “${q}”.`, helpDialog)
    await noWithheld('Help search ' + q, helpDialog)
  }
  await helpSearch.fill('help')
  await button(show('help-me-please'), helpDialog).waitFor()
  await noWithheld('Help search help', helpDialog)
  await click('Close', helpDialog)
  await nothingLearned()

  // 4. Phrasebook: search first, the Quick Phrases next (repair first), then the situations, Basics first.
  await click('Phrasebook')
  const search = page.getByRole('searchbox', { name: 'Search phrases' })
  const pins = page.locator('.pins .pin')
  const top = async l => (await l.boundingBox()).y
  assert.ok(await top(search) < await top(pins.first()), 'search is above the Quick Phrases')
  assert.deepEqual((await pins.allTextContents()).slice(0, 2), [english('once-more'), english('slowly-please')])
  assert.equal(await pins.count(), quickPhrases.length)
  let onScreen = 0
  for (const pin of await pins.all()) { const b = await pin.boundingBox(); if (b.y + b.height <= 844 - 62) onScreen++ }
  assert.ok(onScreen >= 4, 'several Quick Phrases are visible without scrolling: ' + onScreen)
  const headings = await page.locator('.phrasebook .group > h2').allTextContents()
  assert.deepEqual(headings, situations.map(s => s.label), 'browse by situation, Basics first')
  // A pinned phrase opens its show card in one tap; both speeds play; Back to Phrasebook works by keyboard.
  await pins.filter({ hasText: english('bathroom-where') }).click()
  const card = page.locator('section.show')
  await card.getByText(hangul('bathroom-where'), { exact: true }).waitFor()
  await bothSpeeds(card, 'bathroom-where')
  await helpFrom('Phrasebook show card', { snapshot: () => card.locator('.show-hangul').textContent(), close: 'escape' })
  await button('Back to Phrasebook').focus()
  await page.keyboard.press('Enter')
  await search.waitFor()
  await helpFrom('Phrasebook', { snapshot: () => search.inputValue() })

  // 5. Search covers the core: aliases, romanization, Hangul and a looser spelling find the right card.
  const hits = () => page.locator('.phrasebook .row-main[aria-label^="Show "]').evaluateAll(b => b.map(x => x.getAttribute('aria-label')))
  for (const [q, id] of [['restroom', 'bathroom-where'], ['credit card', 'card-ok'], ['say again', 'once-more'], ['slow down', 'slowly-please'],
    ['화장실', 'bathroom-where'], ['gamsahamnida', 'thank-you'], ['kamsahamnida', 'thank-you'], ['thänks', 'thank-you'], ['way out', 'which-exit']]) {
    await search.fill(q)
    await button(show(id)).waitFor()
    assert.equal((await hits())[0], show(id), `${q}: ${id} is the first card`)
  }
  // Omitted content is never a hit: one Thank you, no fixed prices, no one-off lines.
  await search.fill('thank you')
  assert.deepEqual((await hits()).filter(h => h.startsWith('Show Thank you')), [show('thank-you')])
  for (const q of ['ticket to Busan', 'staying for a month', '1,000 won', 'gift wrap', 'su-go-ha-se-yo', 'go-map-sseum-ni-da']) {
    await search.fill(q)
    await visible(`Nothing matches “${q}”.`)
  }
  for (const label of await hits()) assert.ok(false, 'unexpected hit ' + label)
  // Every hit on any search is a core Expression.
  for (const q of ['please', 'where', 'o', 'i']) {
    await search.fill(q)
    await page.locator('.phrasebook .group').first().waitFor()
    for (const label of await hits()) {
      const id = [...core].find(c => show(c) === label)
      assert.ok(id, `${q}: ${label} is in the core`)
    }
    const all = await hits()
    await noWithheld('search ' + q)
    // Each phrase once, even one browsed under two situations.
    assert.equal(new Set(all).size, all.length, q + ': no duplicate hits')
  }
  // "This one, please": one grouped result teaching all three forms, none of them a hit of its own.
  await search.fill('this one')
  const group = page.getByRole('group', { name: 'This one, please', exact: true })
  assert.equal(await group.count(), 1)
  for (const id of ['this-one-please', 'this-one', 'give-me-please']) {
    assert.equal(await button(show(id)).count(), 1, id)
    assert.equal(await button(show(id), group).count(), 1, id + ' in the group')
  }
  await group.getByText('Point and say the whole line. Works at a menu, a counter or a ticket desk.').waitFor()
  await bothSpeeds(group.locator('li.row', { has: button(show('this-one')) }), 'this-one')
  // Heard Expressions come after every say/show result, labelled, listen only: no Show and no Echo.
  await search.fill('cash')
  await button(show('pay-cash')).waitFor()
  const heardSection = page.locator('.heard-results')
  await heardSection.getByRole('heading', { name: 'You may hear', exact: true }).waitFor()
  const heardRow = heardSection.locator('li.row.heard', { hasText: hangul('cash-only-heard') })
  assert.equal(await heardRow.locator('.row-main, .row-controls-line, .echo-button').count(), 0, 'a Heard line has no Show and no Echo')
  const lastSay = await page.locator('.phrasebook .row-main').last().boundingBox()
  assert.ok((await heardRow.boundingBox()).y > lastSay.y, 'the Heard line ranks below every say/show result')
  await bothSpeeds(heardRow, 'cash-only-heard')
  // Situation chips narrow browse, and "You may hear" sits inside the situation.
  await search.clear()
  await click('Stay somewhere')
  assert.equal(await button('Stay somewhere').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(await page.locator('.phrasebook .group > h2').allTextContents(), ['Stay somewhere'])
  await visible('You may hear · listen only')
  assert.equal(await page.locator('.phrasebook li.row.heard .row-main').count(), 0)
  await click('All')
  await nothingLearned()

  // 6. Every tab, then the Echo lab.
  await click('Topics')
  await page.getByRole('heading', { name: 'Topics', level: 1, exact: true }).waitFor()
  await helpFrom('Topics', { snapshot: () => page.locator('h1').textContent() })
  await click('Stats')
  await helpFrom('Stats', { snapshot: () => page.locator('h1').textContent() })
  await click('Settings')
  await helpFrom('Settings', { snapshot: () => page.locator('h1').textContent() })
  await click(/Echo lab/)
  await button('Back to Settings').waitFor()
  await helpFrom('Echo lab', { snapshot: () => page.locator('.session-head').textContent() })
  await click('Back to Settings')
  await nothingLearned()

  // 7. A Start Here lesson: the page, its full-screen card (a modal with its own Help) and its check, mid-step.
  await click('Topics')
  await click(/^1\. Say these first/)
  await page.getByRole('heading', { name: 'Say these first', level: 1 }).waitFor()
  await helpFrom('Start Here lesson', { snapshot: () => page.evaluate(() => [window.scrollY, document.querySelector('h1').textContent]) })
  await button(show('hello')).first().click()
  const full = page.locator('dialog.foundation-show')
  await full.waitFor()
  await helpFrom('Start Here full-screen card', { scope: full, snapshot: () => full.evaluate(d => [d.open, d.textContent]) })
  await click('Close', full)
  await click('Try both checks')
  await visible('1 of 2 · What did you hear?')
  await helpFrom('Start Here check', { snapshot: () => page.locator('.options').textContent(), close: 'escape' })
  await visible('1 of 2 · What did you hear?')
  await click('‹ Back')
  await nothingLearned()

  // 8. Conversations, a Conversation's page, and Watch: Help stops Play all instead of talking over it.
  await click('Home')
  await click('Your path')
  await page.locator('.path-list').waitFor()
  await helpFrom('Your path', { snapshot: () => page.locator('.path-route').textContent() })
  await click('Conversations')
  await page.locator('.conversations-page').waitFor()
  await helpFrom('Conversations', { snapshot: () => page.locator('.conversations-page').textContent() })
  await page.locator('.conversations-page').getByText(pharmacy.title, { exact: true }).click()
  await button('Play with hints').waitFor()
  await helpFrom('Conversation page', { snapshot: () => page.locator('.page-title').textContent() })
  await click('Watch')
  await reset()
  await click('Play all')
  await page.waitForFunction(() => window.startedClips.length > 0)
  await click('Help')
  await helpDialog.waitFor()
  const startedAtHelp = await page.evaluate(() => window.startedClips.length)
  await page.waitForTimeout(3000)
  assert.equal(await page.evaluate(() => window.startedClips.length), startedAtHelp, 'Watch starts no further line while Help is open')
  await click('Close', helpDialog)
  await button('Play all').waitFor()
  assert.ok(await button('Play all').isEnabled(), 'Watch is ready to play again')
  await helpFrom('Watch', { snapshot: () => page.locator('.chat').textContent() })
  await click('Back')

  // 9. A Guided Conversation, mid-turn with its options showing; then mid-Catch; then to its summary.
  await page.evaluate(() => { window.forcedRandom = 0 })
  await click('Play with hints')
  async function step() {
    return page.waitForFunction(() => {
      if ([...document.querySelectorAll('button')].some(b => b.textContent.trim() === 'Finish')) return 'end'
      const panel = document.querySelector('.reply-panel')
      if (panel && !panel.querySelector('.option:disabled')) return panel.dataset.turn
      const next = [...document.querySelectorAll('.session button.primary-action')].find(b => b.textContent.trim() === 'Next' && !b.closest('.reply-panel'))
      return next ? 'line' : false
    }).then(h => h.jsonValue())
  }
  const chat = () => page.evaluate(() => [document.querySelector('.chat').textContent, document.querySelector('.reply-panel')?.dataset.turn,
    [...document.querySelectorAll('.reply-panel .option')].map(o => o.textContent).join('|'), document.querySelector('.session-progress').getAttribute('aria-label')])
  let midTurn = false
  let midCatch = false
  for (let state = await step(); state !== 'end'; state = await step()) {
    if (state === 'line') { await click('Next'); continue }
    const turn = pharmacy.turns[state]
    const panel = page.locator(`.reply-panel[data-turn="${state}"]`)
    if (turn.kind === 'catch') {
      if (!midCatch) { midCatch = true; await helpFrom('Conversation catch', { snapshot: chat, card: 'once-more' }) }
      await panel.getByRole('button', { name: turn.answer, exact: true }).click()
    } else {
      await click('I said it, show options', panel)
      await panel.locator('.option').first().waitFor()
      if (!midTurn) { midTurn = true; await helpFrom('Guided Conversation mid-turn', { snapshot: chat, close: 'escape' }) }
      await panel.locator('.option').filter({ has: page.getByText(hangul(turn.accepted[0].expressionId), { exact: true }) }).click()
    }
    await panel.getByRole('button', { name: 'Next', exact: true }).click()
    await page.waitForFunction(t => document.querySelector('.reply-panel')?.dataset.turn !== t, state)
  }
  assert.ok(midTurn && midCatch)
  await helpFrom('Conversation end', { snapshot: chat })
  await click('Finish')
  await visible('잘했어요!')
  await page.evaluate(() => { window.forcedRandom = null })
  await helpFrom('Session summary', { snapshot: () => page.locator('.summary').textContent() })
  await click('Done')
  await click('Back to Conversations')
  await click('Back to Home')

  // 10. A Topic's Learn session, a few steps in.
  await click('Topics')
  await page.locator('.topic-learn').first().click()
  await click('Next')
  await page.locator('.session-progress[aria-label^="1 of"]').waitFor({ state: 'attached' })
  // The Learn step's own write (introducing the Expression it shows) lands first; only Help's effect is compared.
  await page.waitForTimeout(500)
  await helpFrom('Learn session', { snapshot: () => page.evaluate(() => [document.querySelector('.session-progress').getAttribute('aria-label'), document.querySelector('.session-body').textContent]) })
  await click('End session')
  await page.locator('.topic-learn').first().waitFor()

  // 11. A path lesson, on its first new phrase: no question waits yet, so Help costs nothing there.
  await click('Home')
  await click('Continue')
  await page.getByRole('heading', { name: english(firstLesson.teach[0].expressionId), exact: true }).waitFor()
  // As above, the lesson's own write (the attempt it opens) lands first.
  await page.waitForTimeout(500)
  await helpFrom('Path lesson, new phrase', { snapshot: () => page.locator('.session').textContent() })
  await click('Pause lesson')
  await page.getByText(/^Paused: \d+ of \d+ answered\.$/).waitFor()
  await noBoard()

  // 12. A narrow phone (320×568) and a large-text approximation (root font size 200%; not iOS Dynamic Type): Help stays
  // on screen and clear of the header, the header and Help never scroll sideways, and its show card keeps both speeds in
  // view. The whole page is checked at normal text here; scripts/loop-browser.mjs keyboardLargeText checks it at 200%.
  const narrow = await open({ width: 320, height: 568 })
  const p2 = narrow.page
  await p2.goto(base + '?start')
  await p2.getByRole('button', { name: 'Continue', exact: true }).waitFor()
  for (const large of [false, true]) {
    if (large) await p2.addStyleTag({ content: 'html { font-size: 200% !important; }' })
    const help = p2.getByRole('button', { name: 'Help', exact: true })
    const box = await help.boundingBox()
    assert.ok(box.x >= 0 && box.x + box.width <= 320 && box.y >= 0, `narrow${large ? ', large text' : ''}: Help on screen`)
    for (const other of await p2.locator('.app-header > *').all()) {
      const b = await other.boundingBox()
      assert.ok(!(b.x < box.x + box.width && box.x < b.x + b.width && b.y < box.y + box.height && box.y < b.y + b.height), `narrow${large ? ', large text' : ''}: Help clear of the header`)
    }
    assert.ok(await p2.evaluate(() => { const h = document.querySelector('.app-header'); return h.scrollWidth <= h.clientWidth && h.getBoundingClientRect().right <= innerWidth }),
      `narrow${large ? ', large text' : ''}: the header does not scroll sideways`)
    if (!large) assert.ok(await p2.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'no sideways scroll on Home')
    await help.click()
    const d = p2.getByRole('dialog', { name: 'Help' })
    await d.waitFor()
    const sideways = await p2.evaluate(() => {
      const el = document.querySelector('dialog.help')
      const edge = el.getBoundingClientRect().left + el.clientWidth
      const past = [...el.querySelectorAll('*')].map(e => {
        const text = document.createRange()
        text.selectNodeContents(e)
        return { e, right: Math.max(e.getBoundingClientRect().right, text.getBoundingClientRect().right) }
      }).filter(({ right }) => right > edge).map(({ e, right }) => `${e.tagName} ${e.getAttribute('class') ?? ''} "${e.textContent.trim().slice(0, 30)}" to ${right.toFixed(1)}`)
      return { fits: el.scrollWidth <= el.clientWidth, sizes: `${el.scrollWidth} in ${el.clientWidth}`, past }
    })
    assert.ok(sideways.fits, `narrow${large ? ', large text' : ''}: Help does not scroll sideways: ${sideways.sizes}; past the edge: ${sideways.past.join(' | ')}`)
    await d.getByRole('button', { name: show('help-me-please'), exact: true }).click()
    const slow = d.locator('section.show').getByRole('button', { name: 'Play slowly', exact: true })
    await slow.scrollIntoViewIfNeeded()
    assert.ok(await slow.isVisible())
    await d.getByRole('button', { name: 'Back to Help', exact: true }).click()
    await d.getByRole('button', { name: 'Close', exact: true }).click()
    await d.waitFor({ state: 'detached' })
  }
  await narrow.context.close()

  assert.deepEqual(errors, [])
  assert.deepEqual(outside, [])
  console.log('Quick Phrases and Help browser checks passed (Chromium 390×844 and 320×568, loopback only): search first, Quick Phrases repair first, ' +
    'situations Basics first; core-only search with aliases, romanization, Hangul and a loose spelling; one grouped result each for This one, please; ' +
    'Heard lines last, listen only, no Show or Echo; no omitted or withheld line; Help one tap from ' +
    '19 screen states including a lesson check, a full-screen card, Watch (stopped), a Guided Conversation mid-turn and mid-Catch, a Learn session, a path lesson ' +
    'and the summary, each left exactly as it was with storage unchanged by Help; keyboard open, focus kept inside, Escape and focus return; ' +
    'no lookup or Help use introduced, scheduled, Learned or completed anything')
} finally {
  await browser?.close()
  await server.close()
}
