// R01B: objective baseline of the frozen pre-change app (v1.0.0, 0361806), built by scripts/legacy-shells.mjs.
// Drives it from the learner's entry point with seeded Math.random and a controlled clock, counts what a learner does,
// and checks each flow against the frozen source's own planning functions. Runs everything twice; the counts must match.
//
//   node scripts/baseline-browser.mjs
//
// Disposable only: new browser contexts, synthetic answers, loopback server. Chromium only; not a phone.
// Writes counts only (no picked answers, no search text) to .scratch/learning-loop-gamification/evidence/R01B/.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { distOf, shells, shellsDir } from './legacy-shells.mjs'

const root = resolve(import.meta.dirname, '..')
const evidence = join(root, '.scratch/learning-loop-gamification/evidence/R01B')
const shell = shells.find((s) => s.name === 'v1.0.0')
const dist = distOf(shell)
assert.ok(existsSync(join(dist, 'index.html')), 'run node scripts/legacy-shells.mjs first')
const build = JSON.parse(readFileSync(join(shellsDir, 'v1.0.0/shell.json'), 'utf8'))

// The frozen commit's own source, so the app is compared with the code it was built from.
const frozen = (path) => import(pathToFileURL(join(shellsDir, 'v1.0.0', path)))
const { expressionById } = await frozen('src/catalog/index.ts')
const { learnCatalog } = await frozen('src/catalog/inventory.ts')
const { planLearnSession } = await frozen('src/domain/learnPlan.ts')
const { nextBatch, dueCards } = await frozen('src/domain/progress.ts')
const { scheduledCards } = await frozen('src/domain/directions.ts')
const { longestIntendedPath } = await frozen('src/domain/conversation.ts')
const { essentials } = await frozen('catalog/conversations.ts')

const HEARD = new Set(learnCatalog.filter((e) => e.heard).map((e) => e.id))
const en = (id) => expressionById.get(id).english
const SEED = 1
const T0 = Date.parse('2027-01-04T09:00:00+09:00')
const DAY = 86_400_000
const TAP_MS = 5_000
const LOOKUPS = [
  { task: 'restroom', term: 'restroom', id: 'bathroom-where' },
  { task: 'card payment', term: 'card', id: 'card-ok' },
  { task: 'station', term: 'station', id: 'station-where' },
  { task: 'repeat', term: 'repeat', id: 'once-more' },
]

function mulberry32(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const TYPES = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml',
  '.png': 'image/png', '.ico': 'image/x-icon', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json',
}
const server = createServer((req, res) => {
  let path = join(dist, decodeURIComponent(new URL(req.url, 'http://x').pathname))
  if (existsSync(path) && statSync(path).isDirectory()) path = join(path, 'index.html')
  if (!existsSync(path)) return res.writeHead(404).end()
  res.writeHead(200, { 'Content-Type': TYPES[extname(path)] ?? 'application/octet-stream' }).end(readFileSync(path))
})
await new Promise((r) => server.listen(0, '127.0.0.1', r))
const base = `http://127.0.0.1:${server.address().port}/`

const browser = await chromium.launch()
const outside = []
const errors = []
const shotTaken = new Set()

/** One throwaway learner: a page, a clock and the counters. */
async function learner() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, timezoneId: 'Asia/Seoul', locale: 'en-US', serviceWorkers: 'block' })
  await context.route((url) => !url.href.startsWith(base), (route) => { outside.push(route.request().url()); return route.abort() })
  await context.addInitScript(({ seed, source }) => {
    const make = (0, eval)(`(${source})`)
    window.reseed = (s) => { Math.random = make(s) }
    window.reseed(seed)
    window.plays = []
    const Native = window.Audio
    window.Audio = function (...args) {
      const audio = new Native(...args)
      const play = audio.play.bind(audio)
      audio.play = () => { window.plays.push(new URL(audio.src).pathname); return play() }
      return audio
    }
  }, { seed: SEED, source: mulberry32.toString() })
  let now = T0
  await context.clock.setFixedTime(now)
  const page = await context.newPage()
  page.setDefaultTimeout(15_000)
  page.on('pageerror', (e) => errors.push(e.message))

  const l = { page, context, flow: null }
  l.now = () => now
  l.sleepUntil = async (t) => { now = t; await context.clock.setFixedTime(now) }
  l.begin = (name) => (l.flow = { name, screens: [], taps: 0, choicesAnswered: 0, spokenConfirmations: 0, newExpressions: 0, audioPlays: 0 })
  l.end = async () => {
    const flow = l.flow
    flow.screenCount = flow.screens.length
    l.flow = null
    return flow
  }
  l.screen = async (label) => {
    l.flow?.screens.push(label)
    const file = label.replace(/[^a-z0-9]+/gi, '-').toLowerCase()
    if (!shotTaken.has(file)) {
      shotTaken.add(file)
      await page.screenshot({ path: join(evidence, 'screens', `${file}.png`) })
    }
  }
  l.tap = async (locator) => {
    now += TAP_MS
    await context.clock.setFixedTime(now)
    await locator.click()
    if (l.flow) l.flow.taps++
  }
  l.button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
  l.tabButton = (name) => page.locator('nav.tabs').getByRole('button', { name, exact: true })
  l.playCount = () => page.evaluate(() => window.plays.length)
  /** The id of the Clip started after the first `after` plays. */
  l.clipAfter = async (after) => {
    await page.waitForFunction((n) => window.plays.length > n, after)
    const path = await page.evaluate((n) => window.plays[n], after)
    return path.split('/').at(-1).replace(/(\.slow)?\.mp3$/, '')
  }
  l.rows = (store) => page.evaluate(async (store) => {
    const db = await new Promise((ok, no) => { const r = indexedDB.open('lingo-lite'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error) })
    const all = await new Promise((ok) => { const r = db.transaction(store).objectStore(store).getAll(); r.onsuccess = () => ok(r.result) })
    db.close()
    return all
  }, store)
  l.until = async (check, what) => {
    for (let i = 0; i < 200; i++) {
      if (await check()) return
      await page.waitForTimeout(25)
    }
    assert.fail(`timed out: ${what}`)
  }
  l.home = async () => {
    await page.locator('.home-hero h1').waitFor()
    // Home reads the clock when the app mounts and then once a minute, so a fast driver sees a stale due count. Ask the
    // app to refresh as it does on coming back to the foreground.
    await page.evaluate(async () => {
      document.dispatchEvent(new Event('visibilitychange'))
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
    })
    const stats =await page.locator('.home-stats div').allInnerTexts()
    return {
      stats: stats.map((s) => s.replace(/\s+/g, ' ').trim()),
      actions: (await page.locator('.screen.home button').allInnerTexts()).map((s) => s.trim()),
    }
  }
  /** From the address, through the landing page, to Home. */
  l.enter = async () => {
    await page.goto(base)
    await page.getByRole('link', { name: 'Start learning', exact: true }).waitFor()
    await l.screen('landing')
    await l.tap(page.getByRole('link', { name: 'Start learning', exact: true }))
    await page.locator('.home-hero h1').waitFor()
    await l.screen('home')
  }
  /** Taps the option that says `id`, and checks the app marked it right. */
  l.pick = async (id, language) => {
    const e = expressionById.get(id)
    const texts = await page.locator('.options button').evaluateAll((bs) => bs.map((b) => b.textContent.trim()))
    const wanted = language === 'english' ? [e.english] : [e.romanization + e.hangul, e.hangul + e.romanization]
    const at = texts.findIndex((t) => wanted.includes(t))
    assert.ok(at >= 0, `${id} is offered (${language})`)
    const option = page.locator('.options button').nth(at)
    await l.tap(option)
    await page.locator('.options button.right').first().waitFor()
    assert.match(await option.getAttribute('class'), /right/, `${id} is marked right`)
    l.flow.choicesAnswered++
  }
  return l
}

const position = (l, at, of) => l.page.locator(`.session-progress[aria-label="${at} of ${of}"]`).waitFor()
const sessionReady = (l, count) => l.until(async () => (await l.rows('sessions')).length === count, `session ${count} started`)

/** One Learn or Review question, answered correctly, ending on the "Next" tap. */
async function answerStep(l, { title, id, playsBefore }) {
  assert.equal((await l.page.locator('.session-title').innerText()).trim().toLowerCase(), title.toLowerCase())
  const answersBefore = (await l.rows('answers')).length
  if (title === 'New') {
    assert.equal(await l.clipAfter(playsBefore), id, 'the new Expression plays')
    await l.screen('learn new')
    l.flow.newExpressions++
    return nextStep(l)
  }
  if (title === 'Listen' || title === 'Listen and pick') {
    assert.equal(await l.clipAfter(playsBefore), id, 'the planned Clip plays')
    await l.screen(`question ${title}`)
    await l.pick(id, 'english')
  } else {
    const prompt = title === 'See' ? '.see-meaning' : '.english-prompt'
    assert.equal((await l.page.locator(prompt).innerText()).trim(), en(id), 'the planned prompt')
    await l.screen(`question ${title}`)
    if (title === 'Say it') {
      await l.tap(l.button('I said it, show options'))
      l.flow.spokenConfirmations++
      await l.screen('question Say it options')
    }
    await l.pick(id, 'korean')
  }
  await l.until(async () => (await l.rows('answers')).length === answersBefore + 1, 'answer saved')
  await l.screen(`feedback ${title}`)
  return nextStep(l)
}

/** Taps Next and returns how many Clips had started before it: the next step's Clip is the first after those. */
async function nextStep(l) {
  const played = await l.playCount()
  await l.tap(l.button('Next'))
  return played
}

async function summary(l) {
  await l.button('Done').waitFor()
  await l.screen('session summary')
  const shown = (await l.page.locator('.summary-grid div').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim())
  await l.tap(l.button('Done'))
  return shown
}

async function startHere(l) {
  l.begin('Start Here, lesson 1')
  await l.tap(l.button('Start Here · Say these first'))
  await l.button('Try both checks').waitFor()
  await l.screen('start here study')
  const shown = await l.page.locator('.foundation > ul.list > li').count()
  const folded = await l.page.locator('.foundation details li').count()
  await l.tap(l.button('Try both checks'))
  await l.button('Listen').waitFor()
  await l.screen('start here check listen')
  await l.tap(l.button('Listen'))
  await l.page.locator('.options button.option').first().waitFor()
  await l.screen('start here check meaning')
  // Start Here marks no option "right": it moves on when the pick is correct.
  await l.tap(l.page.locator('.options button.option').filter({ hasText: en('slowly-please') }))
  l.flow.choicesAnswered++
  await l.button('I said it').waitFor()
  await l.screen('start here say')
  await l.tap(l.button('I said it'))
  l.flow.spokenConfirmations++
  await l.page.locator('.options button.option').first().waitFor()
  await l.screen('start here korean')
  await l.tap(l.page.locator('.options button.option').filter({ hasText: expressionById.get('help-me-please').hangul }))
  l.flow.choicesAnswered++
  await l.page.getByRole('status').filter({ hasText: 'Lesson complete.' }).waitFor()
  await l.screen('start here complete')
  await l.tap(l.tabButton('Home'))
  const flow = l.flow
  flow.audioPlays = await l.playCount()
  flow.phrasesShown = shown
  flow.phrasesFoldedAway = folded
  flow.home = await l.home()
  assert.deepEqual((await l.rows('foundations')).map((r) => r.id), ['greetings'])
  assert.equal((await l.rows('introductions')).length, 0, 'Start Here schedules nothing')
  return l.end()
}

async function batch(l) {
  const batchIds = nextBatch(learnCatalog, new Set()).map((e) => e.id)
  l.begin('Batch')
  const playsAtStart = await l.playCount()
  await l.page.evaluate((s) => window.reseed(s), SEED + 1)
  const plan = planLearnSession(batchIds, mulberry32(SEED + 1), HEARD)
  await l.tap(l.button(`Continue · learn ${batchIds.length} new`))
  const titles = { expose: 'New', check: 'Listen and pick', speak: 'Say it', listen: 'Listen' }
  let plays = playsAtStart
  for (const [i, step] of plan.entries()) {
    await position(l, i, plan.length)
    plays = await answerStep(l, { title: titles[step.kind], id: step.id, playsBefore: plays })
  }
  const shown = await summary(l)
  const flow = l.flow
  flow.audioPlays = (await l.playCount()) - playsAtStart
  flow.summary = shown
  flow.home = await l.home()
  const kinds = (k) => plan.filter((s) => s.kind === k).length
  flow.plan = {
    expressions: batchIds.length,
    heard: batchIds.filter((id) => HEARD.has(id)).length,
    steps: plan.length,
    expose: kinds('expose'), check: kinds('check'), speak: kinds('speak'), listen: kinds('listen'),
    sha256: createHash('sha256').update(JSON.stringify(plan)).digest('hex'),
  }
  assert.equal(flow.newExpressions, flow.plan.expose)
  assert.equal(flow.choicesAnswered, plan.length - flow.plan.expose)
  assert.equal(flow.spokenConfirmations, flow.plan.speak)
  const cards = await l.rows('cards')
  const by = (d) => cards.filter((c) => c.direction === d).length
  flow.cardsAfter = { speak: by('speak'), listen: by('listen'), see: by('see'), dueNow: cards.filter((c) => c.due <= l.now()).length }
  return l.end()
}

/** One day later: the review queue the app builds, against dueCards on the rows it built it from. */
async function review(l) {
  await l.sleepUntil(T0 + DAY)
  await l.page.reload()
  await l.page.locator('.home-hero h1').waitFor()
  l.begin('Review, one day later')
  const playsAtStart = await l.playCount()
  const before = await l.home()
  const stored = await l.rows('cards')
  const sessions = (await l.rows('sessions')).length
  await l.page.evaluate((s) => window.reseed(s), SEED + 2)
  const action = l.page.getByRole('button', { name: /^Continue · review/ })
  const startsAt = l.now() + TAP_MS
  const queue = dueCards(scheduledCards(stored, HEARD), startsAt, 20)
  await l.tap(action)
  await sessionReady(l, sessions + 1)
  const titles = { speak: 'Say it', listen: 'Listen', see: 'See' }
  let plays = playsAtStart
  for (const [i, card] of queue.entries()) {
    await position(l, i, queue.length)
    plays = await answerStep(l, { title: titles[card.direction], id: card.expressionId, playsBefore: plays })
  }
  const shown = await summary(l)
  const flow = l.flow
  flow.audioPlays = (await l.playCount()) - playsAtStart
  flow.summary = shown
  flow.homeBefore = before
  flow.home = await l.home()
  const by = (d) => queue.filter((c) => c.direction === d).length
  flow.plan = { dueBefore: dueCards(scheduledCards(stored, HEARD), startsAt).length, queued: queue.length, speak: by('speak'), listen: by('listen'), see: by('see') }
  assert.equal(flow.choicesAnswered, queue.length)
  return l.end()
}

/** Every path through a Conversation's Variants that takes the picked Replies. */
function paths(c, picked, id = c.start, seen = [], reply = 0) {
  const t = c.turns[id]
  if (t.kind === 'end') return [seen]
  if (t.kind === 'variant') return t.options.flatMap((o) => paths(c, picked, o.next, seen, reply))
  if (t.kind === 'reply') {
    const took = t.accepted.find((a) => a.expressionId === picked[reply])
    return took ? paths(c, picked, took.next, [...seen, { id, ...t }], reply + 1) : []
  }
  return paths(c, picked, t.next, [...seen, { id, ...t }], reply)
}

async function conversation(l, c, mode) {
  const free = mode === 'Free'
  l.begin(`Conversation, ${mode}`)
  const playsAtStart = await l.playCount()
  const sessions = (await l.rows('sessions')).length
  await l.page.evaluate((s) => window.reseed(s), SEED + (free ? 4 : 3))
  await l.tap(l.button(free ? 'Play' : 'Play with hints'))
  await sessionReady(l, sessions + 1)
  const picked = []
  const asked = []
  let catches = 0
  const spoke = l.button('I said it, show options')
  const next = l.button('Next')
  const finish = l.button('Finish')
  const catchPanel = l.page.locator('.reply-panel:has(.eyebrow:text-is("Did you catch it?"))')
  for (let guard = 0; guard < 40; guard++) {
    await spoke.or(next).or(finish).or(catchPanel).first().waitFor()
    if (await finish.count()) break
    if (await spoke.count()) {
      const turnId = await l.page.locator('.reply-panel').getAttribute('data-turn')
      await l.screen(`${mode} reply`)
      await l.tap(spoke)
      l.flow.spokenConfirmations++
      const options = l.page.locator('.options button')
      await options.nth(3).waitFor()
      await l.screen(`${mode} reply options`)
      const texts = await options.evaluateAll((bs) => bs.map((b) => b.textContent.trim()))
      const says = (id) => texts.findIndex((t) => [expressionById.get(id).romanization + expressionById.get(id).hangul].includes(t))
      const choice = c.turns[turnId].accepted.find((a) => says(a.expressionId) >= 0)
      assert.ok(choice, `an accepted Reply is offered at ${turnId}`)
      await l.tap(options.nth(says(choice.expressionId)))
      await next.waitFor()
      picked.push(choice.expressionId)
      asked.push(turnId)
      l.flow.choicesAnswered++
      await l.screen(`${mode} reply feedback`)
      await l.tap(next)
      // Wait for the panel of this turn to go before reading the next screen.
      await l.page.locator(`.reply-panel[data-turn="${turnId}"]`).waitFor({ state: 'detached' })
    } else if (await catchPanel.count()) {
      const turnId = await catchPanel.getAttribute('data-turn')
      await l.screen(`${mode} catch`)
      await l.tap(catchPanel.getByRole('button', { name: c.turns[turnId].answer, exact: true }))
      await next.waitFor()
      asked.push(turnId)
      catches++
      l.flow.choicesAnswered++
      await l.screen(`${mode} catch feedback`)
      await l.tap(next)
      await catchPanel.waitFor({ state: 'detached' })
    } else {
      await l.screen(`${mode} line`)
      const bubbles = await l.page.locator('.chat .bubble').count()
      await l.tap(next)
      await l.until(async () => (await l.page.locator('.chat .bubble').count()) > bubbles, 'the next Line')
    }
  }
  await l.screen(`${mode} end`)
  const played = await l.page.evaluate((n) => window.plays.slice(n), playsAtStart)
  await l.tap(finish)
  const shown = await summary(l)
  const flow = l.flow
  flow.audioPlays = (await l.playCount()) - playsAtStart
  flow.summary = shown
  // The other speaker keeps one Voice for the run, so their Lines are the plays in the first Voice heard.
  const theirs = played.filter((p) => p.split('/').at(-2) === played[0].split('/').at(-2)).map((p) => p.split('/').at(-1).replace('.mp3', ''))
  const matching = paths(c, picked).filter((path) =>
    JSON.stringify(path.filter((t) => t.kind !== 'line').map((t) => t.id)) === JSON.stringify(asked) &&
    JSON.stringify(path.filter((t) => t.kind === 'line').map((t) => t.expressionId)) === JSON.stringify(theirs))
  const distinct = new Set(matching.map((p) => p.map((t) => t.id).join()))
  assert.equal(distinct.size, 1, `the run is one path of ${c.id}`)
  flow.plan = { conversation: c.id, path: [...distinct][0].split(','), lines: theirs.length, replies: picked.length, catches, longestIntendedPath: longestIntendedPath(c) }
  return l.end()
}

async function lookups(l) {
  const stores = ['introductions', 'cards', 'answers', 'sessions', 'focus', 'ignored', 'foundations', 'conversationRuns', 'conversationCards']
  const stored = async () => JSON.stringify(await Promise.all(stores.map((s) => l.rows(s))))
  const before = await stored()
  const out = []
  for (const { task, term, id } of LOOKUPS) {
    for (const route of ['pinned', 'search']) {
      await l.tabButton('Home').click()
      await l.home()
      l.begin(`Lookup, ${task}, ${route}`)
      const playsAtStart = await l.playCount()
      await l.tap(l.tabButton('Phrasebook'))
      await l.screen('phrasebook')
      if (route === 'pinned') await l.tap(l.page.locator('.pins').getByRole('button', { name: en(id), exact: true }))
      else {
        const search = l.page.getByRole('searchbox', { name: 'Search phrases' })
        await l.tap(search)
        await search.fill(term)
        await l.screen('phrasebook search results')
        const first = l.page.locator('.phrasebook .row-main').first()
        assert.equal(await first.getAttribute('aria-label'), `Show ${en(id)} full screen`, `${task}: first hit`)
        await l.tap(first)
      }
      const card = l.page.locator('.show')
      await card.getByText(expressionById.get(id).hangul, { exact: true }).waitFor()
      await l.screen(`show card ${task}`)
      const tapsToCard = l.flow.taps
      await l.tap(card.getByRole('button', { name: 'Play', exact: true }))
      assert.equal(await l.clipAfter(playsAtStart), id)
      await l.tap(card.getByRole('button', { name: 'Play slowly', exact: true }))
      await l.tap(l.button('Back to Phrasebook'))
      const flow = l.flow
      flow.audioPlays = (await l.playCount()) - playsAtStart
      flow.tapsToCard = tapsToCard
      flow.needsTyping = route === 'search'
      out.push(await l.end())
      if (route === 'search') await l.page.getByRole('searchbox', { name: 'Search phrases' }).fill('')
    }
  }
  assert.equal(await stored(), before, 'lookup changes no progress')
  return out
}

/** What is kept when the learner leaves part way, and where they land. */
async function leaving() {
  const out = {}
  const state = async (l) => {
    const sessions = await l.rows('sessions')
    return {
      introduced: (await l.rows('introductions')).length,
      cards: (await l.rows('cards')).length,
      answers: (await l.rows('answers')).length,
      sessionsStarted: sessions.length,
      sessionsFinished: sessions.filter((s) => s.endedAt).length,
      startHereDone: (await l.rows('foundations')).length,
      conversationRuns: (await l.rows('conversationRuns')).length,
    }
  }
  const landed = async (l) => ({ home: await l.home(), stored: await state(l) })
  const learnTo = async (l, steps) => {
    const ids = nextBatch(learnCatalog, new Set()).map((e) => e.id)
    await l.page.evaluate((s) => window.reseed(s), SEED + 1)
    const plan = planLearnSession(ids, mulberry32(SEED + 1), HEARD)
    l.begin('partial Batch')
    await l.tap(l.button(`Continue · learn ${ids.length} new`))
    let plays = 0
    for (let i = 0; i < steps; i++) {
      await position(l, i, plan.length)
      plays = await answerStep(l, { title: plan[i].kind === 'expose' ? 'New' : 'Listen and pick', id: plan[i].id, playsBefore: plays })
    }
    await position(l, steps, plan.length)
    await l.end()
    return plan
  }
  const fresh = async () => {
    const l = await learner()
    await l.enter()
    return l
  }

  let l = await fresh()
  let plan = await learnTo(l, 7)
  await l.button('Help').click()
  await l.page.locator('dialog.help').getByRole('button', { name: 'Close', exact: true }).click()
  await position(l, 7, plan.length)
  out.helpDuringBatch = 'Help opened and closed: same step, nothing lost'
  await l.button('End session').click()
  out.quitBatch = { afterSteps: 7, ...(await landed(l)) }
  // The five met Expressions are due at once: quit that review after two answers.
  const stored = await l.rows('cards')
  const queue = dueCards(stored, l.now() + TAP_MS, 20)
  l.begin('partial review')
  await l.tap(l.page.getByRole('button', { name: /^Continue · review/ }))
  await sessionReady(l, 2)
  let plays = await l.playCount()
  for (let i = 0; i < 2; i++) {
    await position(l, i, queue.length)
    plays = await answerStep(l, { title: { speak: 'Say it', listen: 'Listen', see: 'See' }[queue[i].direction], id: queue[i].expressionId, playsBefore: plays })
  }
  await position(l, 2, queue.length)
  await l.end()
  await l.button('End session').click()
  out.quitReview = { queued: queue.length, afterAnswers: 2, ...(await landed(l)) }
  await l.context.close()

  l = await fresh()
  plan = await learnTo(l, 7)
  await l.page.reload()
  out.reloadDuringBatch = { afterSteps: 7, resumed: (await l.page.locator('.session').count()) > 0, ...(await landed(l)) }
  await l.context.close()

  l = await fresh()
  await l.button('Start Here · Say these first').click()
  await l.button('Try both checks').click()
  await l.button('Listen').click()
  await l.page.locator('.options button.option').filter({ hasText: en('slowly-please') }).click()
  await l.button('I said it').waitFor()
  await l.button('‹ Back').click()
  const afterBack = await landed(l)
  await l.button('Start Here · Say these first').click()
  out.leaveStartHereMidCheck = { ...afterBack, reopensAt: (await l.button('Try both checks').count()) ? 'study, check starts over' : 'other' }
  await l.context.close()

  for (const how of ['quit', 'reload']) {
    l = await fresh()
    await l.page.getByRole('button', { name: /^Conversations/ }).click()
    await l.page.getByRole('button', { name: new RegExp(`^${essentials[0].title}`) }).click()
    await l.button('Play with hints').click()
    await l.button('I said it, show options').click()
    await l.page.locator('.options button').nth(3).waitFor()
    await l.page.locator('.options button').first().click()
    await l.button('Next').waitFor()
    await l.until(async () => (await l.rows('answers')).length === 1, 'reply saved')
    if (how === 'quit') {
      await l.button('End session').click()
      await l.button('Play with hints').waitFor()
      out.quitConversation = { landsOn: 'the Conversation page', stored: await state(l) }
    } else {
      await l.page.reload()
      out.reloadDuringConversation = { resumed: (await l.page.locator('.session-progress').count()) > 0, ...(await landed(l)) }
    }
    await l.context.close()
  }
  return out
}

async function run() {
  const l = await learner()
  l.begin('Entry')
  await l.enter()
  l.flow.home = await l.home()
  const flows = [await l.end()]
  flows.push(await startHere(l))
  flows.push(await batch(l))
  flows.push(await review(l))
  const c = essentials[0]
  await l.tap(l.page.getByRole('button', { name: /^Conversations/ }))
  await l.tap(l.page.getByRole('button', { name: new RegExp(`^${c.title}`) }))
  flows.push(await conversation(l, c, 'Guided'))
  flows.push(await conversation(l, c, 'Free'))
  await l.tap(l.button('Back to Conversations'))
  await l.tap(l.button('Back to Home'))
  flows.push(...(await lookups(l)))
  await l.context.close()
  return { flows, leaving: await leaving() }
}

try {
  mkdirSync(join(evidence, 'screens'), { recursive: true })
  const first = await run()
  const second = await run()
  assert.deepEqual(second, first, 'two runs give identical counts')
  assert.deepEqual(errors, [], 'no page errors')
  assert.deepEqual(outside, [], 'nothing left loopback')
  const out = {
    what: 'R01B objective baseline: automated, synthetic, all answers correct. Not a human observation.',
    build,
    browser: `Chromium ${browser.version()}, 390×844`,
    seed: SEED,
    clockStart: '2027-01-04T09:00:00+09:00',
    msPerTap: TAP_MS,
    identicalRuns: 2,
    ...first,
  }
  const file = join(evidence, 'counts.json')
  const written = JSON.stringify(out, null, 2) + '\n'
  if (existsSync(file)) console.log(readFileSync(file, 'utf8') === written ? 'Same as the previous counts.json, byte for byte.' : 'DIFFERS from the previous counts.json.')
  writeFileSync(file, written)
  console.table(first.flows.map((f) => ({ flow: f.name, screens: f.screenCount, taps: f.taps, choices: f.choicesAnswered, spoken: f.spokenConfirmations, new: f.newExpressions, plays: f.audioPlays })))
  console.log(JSON.stringify(first.leaving, null, 2))
  console.log('Two identical runs.')
} finally {
  await browser.close()
  server.closeAllConnections()
  server.close()
}
