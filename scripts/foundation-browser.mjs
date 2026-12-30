// Fresh local contexts only. Run after npm run build, with no other server needed.
// Start Here is opened from Topics, which also recommends its next lesson; Home is the learning path.
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { publishedFoundations } from './foundation-review.ts'
import { readAll } from './relaunch-scenarios.mjs'
import { course } from '../src/foundations/course.ts'
import { units } from '../src/foundations/units.ts'
import { learnCatalog } from '../src/catalog/inventory.ts'

const lessons = course(publishedFoundations())

const server = await preview({ preview: { host: '127.0.0.1', port: 0, open: false } })
const base = 'http://127.0.0.1:' + server.httpServer.address().port + '/'
let browser
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined })
  const viewport = { width: 390, height: 844 }
  const context = await browser.newContext({ viewport })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', err => errors.push(err.message))
  page.setDefaultTimeout(10000)
  const button = name => page.getByRole('button', { name, exact: typeof name === 'string' })
  const click = name => button(name).click()
  const visible = text => page.getByText(text, { exact: true }).waitFor()
  const home = () => button('Continue').waitFor()
  const first = /^1\. Say these first/
  const openFirst = async () => { await click('Topics'); await click(first) }
  /** Topics recommends exactly one Start Here lesson: the first unfinished one. */
  async function upNext(title) {
    await click('Topics')
    const next = page.locator('.screen ol button.row', { hasText: 'Up next' })
    await next.filter({ hasText: title }).waitFor()
    assert.equal(await next.count(), 1, 'one lesson is up next')
  }
  // Observe actual media endings, including playback on the app's detached Audio element.
  await page.addInitScript(() => {
    window.endedClips = []
    const NativeAudio = window.Audio
    window.Audio = function (...args) {
      const audio = new NativeAudio(...args)
      audio.addEventListener('ended', () => window.endedClips.push(audio.currentSrc))
      return audio
    }
  })
  async function hear(name, file) {
    await page.evaluate(() => { window.endedClips = [] })
    await click(name)
    await page.waitForFunction(path => window.endedClips.some(src => src.endsWith('/' + path)), file)
  }

  async function practise(lesson) {
    await click('Try both checks')
    await hear('Listen', lesson.listen.id + '.mp3')
    await hear('Slow', lesson.listen.id + '.slow.mp3')
    await click(lesson.listen.english)
    await click('I said it')
    await page.locator('.option').filter({ hasText: lesson.say.hangul }).click()
    await visible(lesson.gap ? 'Practice finished. This lesson is still in progress.' : 'Lesson complete.')
  }

  await page.goto(base)
  await page.waitForURL(base + 'welcome/')
  await page.getByRole('link', { name: 'Start learning', exact: true }).click()
  await home()
  // The standard command verifies the production worker separately, then tests
  // the app in a real browser. Opt in to real offline navigation on a browser
  // that controls the app with its service worker.
  const realOffline = process.env.FOUNDATIONS_REAL_OFFLINE === '1'
  if (realOffline) {
    await page.waitForFunction(async () => (await navigator.serviceWorker.getRegistration())?.active?.state === 'activated', null, { timeout: 90000 })
    await page.reload()
    await page.waitForFunction(() => !!navigator.serviceWorker.controller)
    await context.setOffline(true)
    await page.reload()
  }
  await upNext('1. Say these first')
  await click(/^2\. Numbers/)
  await visible('Numbers')
  await click('11–20')
  await visible('11 = 10 + 1')
  await click('Next number')
  await visible('12 = 10 + 2')
  await click('21, 34, 58')
  await visible('21 = 2 × 10 + 1')
  await page.getByText('Exits, prices and minutes', { exact: true }).click()
  await visible('Take exit 6.')
  assert.equal(await button(/Show Take exit/).count(), 0)
  await click(/^5\. Build a useful sentence/)
  await practise(lessons[4])
  await openFirst()
  await click('Show Hello full screen')
  const show = page.locator('.show')
  for (const [label, file] of [['Play', 'hello.mp3'], ['Play slowly', 'hello.slow.mp3']]) {
    await page.evaluate(() => { window.endedClips = [] })
    await show.getByRole('button', { name: label, exact: true }).click()
    await page.waitForFunction(path => window.endedClips.some(src => src.endsWith('/' + path)), file)
  }
  await show.getByText('Tap anywhere to close').click()
  await click('Try both checks')
  await hear('Listen', 'slowly-please.mp3')
  await page.locator('.option').filter({ hasNotText: 'Please speak slowly' }).first().click()
  await visible('Try again.')
  await click('Please speak slowly')
  await page.reload()
  // Leaving halfway saved nothing: the lesson is still the one up next.
  await upNext('1. Say these first')
  await click(first)
  await click('Try both checks')
  await hear('Slow', 'slowly-please.slow.mp3')
  await click('Please speak slowly')
  await click('I said it')
  await page.locator('.option').filter({ hasNotText: '좀 도와주세요' }).first().click()
  await visible('Try again.')
  await page.locator('.option').filter({ hasText: '좀 도와주세요' }).click()
  await visible('Lesson complete.')
  await page.reload()
  await upNext('2. Numbers')
  for (const lesson of lessons.slice(1, 4)) {
    await click('Topics')
    await click(new RegExp('^' + (lessons.indexOf(lesson) + 1) + '[.] '))
    await practise(lesson)
  }
  await page.reload()
  await home()
  if (lessons[1].gap) await upNext('2. Numbers')
  else await upNext(`6. ${units[0].title}`)
  // Topics cover the public Catalog: withheld safety content (src/catalog/withheld.ts) is never learnable. Start Here
  // introduces, Learns and rewards nothing.
  const counts = (await page.locator('li.row.topic .muted').allTextContents()).map(text => /^0\/(\d+) introduced · 0 Learned$/.exec(text.trim()))
  assert.ok(counts.every(Boolean), 'nothing is introduced or Learned')
  assert.equal(counts.reduce((sum, m) => sum + Number(m[1]), 0), learnCatalog.length)
  await click('Stats')
  assert.match(await page.locator('.calendar-facts').innerText(), /Current streak\s+0 days/)
  await visible('Today’s goal: one full lesson')
  const saved = await page.evaluate(readAll)
  assert.deepEqual(saved['lingo-lite-manual'].stores.foundations.map(f => f.id).sort(), lessons.filter(l => !l.gap).map(l => l.id).sort())
  assert.deepEqual(saved['lingo-lite-loop'].stores.days, [], 'no practised day')
  await click('Phrasebook')
  await page.getByRole('searchbox').fill('bathroom')
  await button('Show Where is the bathroom? full screen').waitFor()
  await click('Settings')
  await click('Reset')
  await click('Delete everything')
  await home()
  await upNext('1. Say these first')
  assert.deepEqual((await page.evaluate(readAll))['lingo-lite-manual'].stores.foundations, [])

  const installed = await browser.newPage({ viewport })
  await installed.addInitScript(() => Object.defineProperty(navigator, 'standalone', { value: true }))
  await installed.goto(base)
  await installed.getByRole('button', { name: 'Continue', exact: true }).waitFor()
  assert.equal(installed.url(), base)
  assert.deepEqual(errors, [])
  console.log('Welcome, both audio speeds, retry, save, reset and simulated standalone entry passed (' + (realOffline ? 'offline' : 'online') + ')')
} finally {
  await browser?.close()
  await server.close()
}
