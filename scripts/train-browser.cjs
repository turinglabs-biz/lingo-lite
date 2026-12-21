// Use an installed Playwright and Chromium. Route all requests to the local build.
// The generated service worker has its own offline test in train-cache.mjs.
const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { join } = require('node:path')
const root = '.cache/train-preview'
const base = 'https://train.invalid/train-preview/'

async function run() {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM })
  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' })
    const requests = []
    const errors = []
    await context.route('**/*', (route) => {
      const url = route.request().url()
      requests.push(url)
      if (!url.startsWith(base)) return route.abort()
      const file = new URL(url).pathname.slice('/train-preview/'.length) || 'index.html'
      return route.fulfill({ path: join(root, file) })
    })
    const page = await context.newPage()
    page.setDefaultTimeout(5000)
    page.on('pageerror', (err) => errors.push(err.message))
    await page.goto(base)
    const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
    const click = (name) => button(name).click()
    const visible = (text) => page.getByText(text, { exact: true }).waitFor()
    const position = () => Promise.all(['Listen', 'Slow'].map((name) => button(name).boundingBox()))
    const hear = async (label, pattern) => {
      const [req] = await Promise.all([page.waitForRequest(pattern), click(label)])
      return req.url()
    }
    const both = async (id) => {
      const normal = await hear('Listen', new RegExp('/' + id + '\\.mp3$'))
      const slow = await hear('Slow', new RegExp('/' + id + '\\.slow\\.mp3$'))
      assert.equal(slow, normal.replace('.mp3', '.slow.mp3'))
    }
    const search = page.getByRole('searchbox')
    await button('Listen').waitFor()
    assert.equal(await page.getByRole('listitem').count(), 3)
    const fixed = await position()
    assert.ok(fixed.every((rect) => rect && rect.height >= 44))
    const rows = page.locator('.reels')
    const dimensions = () => rows.evaluateAll((els) => els.map((row) => [row.childElementCount, row.clientHeight]))
    assert.deepEqual(await dimensions(), [[24, 40], [25, 40], [9, 40]])
    const settled = async (expected) => {
      await page.locator('.flap').first().waitFor({ state: 'detached', timeout: 10000 })
      assert.deepEqual(
        await rows.evaluateAll((els) =>
          els.map((row) => Array.from(row.children, (cell) => cell.dataset.face).join('').trimEnd()),
        ),
        expected,
      )
      assert.deepEqual(await position(), fixed)
    }
    const line = ['WHICH SUBWAY LINE IS IT?', 'MYEO-TO-SEO-NI-E-YO?', '몇 호선이에요?']
    const exit = ['WHICH EXIT NUMBER?', 'MYEOT-PPEON CHUL-GU-E-YO?', '몇 번 출구예요?']
    await settled(line)

    // Record the whole transition, including cells that finish before the final stop.
    await rows.evaluateAll((els) => {
      for (const row of els) {
        for (const cell of row.children) {
          // Record the committed stops, not CSS events: at 40ms a flap can be
          // replaced before its queued animationstart event is dispatched.
          new MutationObserver(() => {
            cell.dataset.turns = (cell.dataset.turns || '') + cell.dataset.face
          }).observe(cell, { attributes: true, attributeFilter: ['data-face'] })
        }
      }
    })
    await click('Next phrase')
    await page.locator('.flap').first().waitFor()
    // Sample one physical panel at two points on its own timeline, independent of host frame rate.
    const panel = await page.evaluate(() => {
      const flap = document.querySelector('.flap')
      const cell = flap.parentElement
      const [turn] = flap.getAnimations()
      const duration = turn.effect.getTiming().duration
      turn.pause()
      const samples = [0.25, 0.75].map((fraction) => {
        turn.currentTime = duration * fraction
        const matrix = new DOMMatrix(getComputedStyle(flap).transform)
        return { cos: matrix.m22, sin: matrix.m23 }
      })
      turn.play()
      return {
        samples,
        duration,
        perspective: getComputedStyle(cell).perspective,
        hinge: getComputedStyle(flap).transformOrigin.split(' ')[1],
        height: flap.offsetHeight,
        width: flap.offsetWidth,
        cellWidth: cell.offsetWidth,
        halves: Array.from(cell.querySelectorAll(':scope > .half'), (half) => [half.offsetTop, half.offsetHeight]),
        faces: Array.from(flap.children, (face) => {
          const style = getComputedStyle(face)
          return [style.backgroundColor, style.backgroundImage, style.backfaceVisibility, style.overflow, face.firstChild.offsetHeight]
        }),
      }
    })
    const [front, back] = panel.samples
    assert.ok(front.cos > 0 && back.cos < 0 && front.sin < 0 && back.sin < 0)
    assert.equal(panel.duration, 40)
    assert.notEqual(panel.perspective, 'none')
    assert.equal(panel.hinge, '20px')
    assert.equal(panel.height, 20)
    assert.equal(panel.width, panel.cellWidth)
    assert.deepEqual(panel.halves, [[0, 20], [20, 20]])
    assert.equal(panel.faces.length, 2)
    for (const [color, paint, ...face] of panel.faces) {
      assert.match(color, /^rgb\(/) // An opaque base under the lighting gradient.
      assert.match(paint, /gradient/)
      assert.deepEqual(face, ['hidden', 'hidden', 40])
    }
    assert.deepEqual(await position(), fixed)
    await settled(exit)
    const turns = await rows.evaluateAll((els) => els.map((row) => Array.from(row.children, (cell) => cell.dataset.turns || '')))
    for (const [r, row] of turns.entries()) {
      for (const [i, path] of row.entries()) {
        if ((line[r][i] ?? ' ') === (exit[r][i] ?? ' ')) assert.equal(path, '', `Unexpected motion at ${r},${i}`)
        else assert.equal(path.at(-1), exit[r][i] ?? ' ')
      }
    }
    assert.equal(turns[0][6], 'TUVWXYZ -?ABCDE') // S → E, including the wrap
    await click('Next phrase')
    await page.locator('.flap').first().waitFor()
    await click('Next phrase')
    await settled(line)
    const pace = (seconds) => button(seconds + 's')
    assert.equal(await pace(1).getAttribute('aria-pressed'), 'true')
    const sample = page.locator('.sample')
    async function journey(seconds, control) {
      // Observe actual commits in the page so host-side polling can't miss short turns.
      await sample.evaluate((el) => {
        const stops = []
        window.trip = new Promise((resolve) => {
          const observer = new MutationObserver(() => {
            const face = el.firstElementChild.dataset.face
            const flap = el.querySelector('.flap')
            const time = performance.now()
            const style = flap && getComputedStyle(flap)
            stops.push({ face, time, duration: parseFloat(style?.animationDuration), delay: parseFloat(style?.animationDelay) })
            if (face === 'Z') {
              observer.disconnect()
              resolve(stops)
            }
          })
          observer.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-face'] })
        })
      })
      await control.press(seconds === 1 ? 'Space' : 'Enter')
      assert.equal(await pace(seconds).getAttribute('aria-pressed'), 'true')
      assert.ok(await control.evaluate((el) => el === document.activeElement && el.matches(':focus-visible')))
      await sample.locator('[data-face="Z"]').waitFor({ timeout: 7500 })
      const stops = await page.evaluate(() => window.trip)
      assert.equal(stops.map((stop) => stop.face).join(''), 'ABCDEFGHIJKLMNOPQRSTUVWXYZ')
      const step = seconds * 40
      for (const [i, stop] of stops.entries()) {
        const elapsed = stop.time - stops[0].time
        assert.ok(Math.abs(elapsed - i * step) < 100, `${seconds}s at ${stop.face}: ${elapsed}ms`)
        if (i < 25) {
          assert.equal(stop.duration, step / 1000)
          assert.ok(stop.delay <= 0 && stop.delay >= -step / 2000)
          assert.ok(Math.abs(elapsed + stop.delay * 1000 - i * step) < 65)
        }
      }
      console.log(`${seconds}s A→Z: ${Math.round(stops[25].time - stops[0].time)}ms`)
      assert.deepEqual(await position(), fixed)
    }
    for (const seconds of [2, 3, 4, 5, 1]) await journey(seconds, pace(seconds))
    await journey(1, button('Replay'))
    await click('Next phrase')
    const starts = await page.locator('.reels .flap').evaluateAll((flaps) =>
      flaps.map((flap) => [flap.getAnimations()[0].startTime, getComputedStyle(flap).animationDuration]),
    )
    assert.ok(starts.length > 1)
    assert.ok(starts.every(([start, duration]) => start === starts[0][0] && duration === '0.04s'))
    await settled(exit)
    await click('Next phrase')
    await click('Next phrase')
    await settled(line)
    assert.ok(requests.every((url) => url.startsWith(base) && !/mp3|sw\.js|onnx|wasm/.test(url)))
    await click('Next phrase')
    await click('Replay')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.locator('.static').first().waitFor()
    assert.equal(await page.locator('.cell').count(), 0)
    await visible('몇 번 출구예요?')
    await page.reload()
    const reduced = await position()
    await pace(5).press('Space')
    assert.equal(await pace(5).getAttribute('aria-pressed'), 'true')
    assert.ok(await button('Replay').isDisabled())
    assert.equal(await sample.textContent(), 'Z')
    await click('Next phrase')
    assert.equal(await page.evaluate(() => document.getAnimations().length), 0)
    await visible('몇 번 출구예요?')
    assert.deepEqual(await position(), reduced)
    await both('which-exit')
    await click('Open train phrases')
    await search.fill('way out')
    await click(/Which exit number/)
    await visible('몇 번 출구예요?')
    const card = await position()
    await both('which-exit')
    await click('Train phrases')
    assert.equal(await search.inputValue(), 'way out')
    await search.fill('train')
    await click(/^train station/)
    assert.deepEqual(await position(), card)
    await both('train-station')
    await click('Train phrases')
    await search.fill('Busan')
    await visible('No matches. Try “exit” or “station”.')
    await search.clear()
    const lesson = (title) => button(new RegExp('^' + title))
    const status = async (title, text) => assert.match(await lesson(title).textContent(), new RegExp(title + text + '$'))
    await status('Say these first', 'Next')
    await status('Numbers', 'Sample only')
    await status('Months and dates', 'Reference only')
    await lesson('Months and dates').click()
    await visible('Booking phrases only. Month names and spoken dates are unavailable. Checks and completion are off.')
    assert.equal(await button('Start checks').count(), 0)
    await click('Train phrases')
    await lesson('Numbers').click()
    await visible('Sample only. General zero, 11–20 and the higher tens are missing. Practice won’t complete Numbers.')
    const example = page.getByRole('region', { name: 'one (Sino-Korean)' })
    await example.getByRole('button', { name: 'Slow' }).click()
    await click('Start checks')
    await click('3')
    await visible('Say four in Sino-Korean')
    await click('Train phrases')
    await lesson('Numbers').click()
    await click('Start checks')
    await page
      .getByRole('button', { name: /^[1245]$/ })
      .first()
      .click()
    await visible('Try again. Listen for sam.')
    await click('3')
    assert.equal(await button(/^sa 사$/).count(), 0)
    await click('I said it')
    await button(/^(il |i |sam |o )/)
      .first()
      .click()
    await visible('Try again. Listen for sa.')
    await click(/^sa 사$/)
    await visible('Both checks passed')
    await page.getByText(/^Practice only\. Sample only\./).waitFor()
    assert.equal(await page.getByText('Lesson complete.').count(), 0)
    await click('Next: Say these first')
    await visible('Get someone’s attention and ask for help politely. In search, tap a phrase to open its full-screen card.')
    const hello = page.getByRole('region', { name: 'Hello' })
    await Promise.all([page.waitForRequest(/\/hello\.slow\.mp3$/), hello.getByRole('button', { name: 'Slow' }).click()])
    await click('Start checks')
    await page.locator('.list button').filter({ hasNotText: 'Please speak slowly' }).first().click()
    await visible('Try again. Listen for cheon-cheon-hi mal-hae ju-se-yo.')
    await click('Please speak slowly')
    await visible('Ask someone for help politely.')
    await click('I said it')
    await button(/^(an-nyeong|jeo-gi|da-si|cheon-cheon|gam-sa)/)
      .first()
      .click()
    await visible('Try again. Listen for jom do-wa-ju-se-yo.')
    await click(/^jom do-wa/)
    await visible('Lesson complete.')
    await click('Next: Numbers')
    await page.getByRole('heading', { name: 'Numbers' }).waitFor()
    await click('Train phrases')
    await status('Say these first', 'Passed')
    await status('Numbers', 'Next · Sample only')
    await lesson('Build a useful sentence').click()
    await click('Train phrases')
    await status('Build a useful sentence', '')
    await page.reload()
    await status('Say these first', 'Next')
    await click('Train practice')
    await click('Start conversation')
    await click('I said it')
    await click(/^ji-ha-cheol/)
    await hear('Next', /male\/go-straight-right-heard\.mp3/)
    await hear('Repeat', /male\/go-straight-right-heard\.mp3/)
    await hear('Slower', /male\/go-straight-right-heard\.slow\.mp3/)
    await click('English')
    await visible('Go straight, then turn right at the intersection.')
    await click('Straight, then right at the intersection')
    await click('Next')
    await click('I said it')
    await click(/^gam-sa-ham/)
    await click('Next')
    await visible('3 of 3 answers correct')
    await click('Try Numbers')
    await page.getByRole('heading', { name: 'Numbers' }).waitFor()
    await click('Train phrases')
    await status('Numbers', 'Sample only')
    await click('Train practice')
    await click('Start conversation')
    await click('I said it')
    await click(/^myeot-ppeon/)
    await visible('The answer is')
    await click('Next')
    await click('Straight, then left')
    await visible('The answer is')
    await click('Next')
    await click('I said it')
    await click(/^gam-sa-ham/)
    await click('Next')
    await visible('1 of 3 answers correct')
    assert.deepEqual(await page.evaluate(async () => [localStorage.length, (await indexedDB.databases()).length]), [0, 0])
    assert.deepEqual(errors, [])
    console.log('Train browser checks passed')
    await require('./shop-browser.cjs')(browser)
  } finally {
    await browser.close()
  }
}
run().catch((error) => {
  console.error(error)
  process.exitCode = 1
})
