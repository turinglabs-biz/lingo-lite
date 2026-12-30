// toSummary (scripts/relaunch-scenarios.mjs) while an async finish replaces the screen under it, at a chosen moment.
//   node scripts/to-summary-regression.mjs [chromium|webkit]
// An invented page, so no build is needed.
import assert from 'node:assert/strict'
import * as playwright from 'playwright'
import { toSummary } from './relaunch-scenarios.mjs'

const args = process.argv.slice(2)
const engines = ['chromium', 'webkit'].filter((e) => !args.length || args.includes(e))

const SUMMARY = '<section class="session summary"><div class="summary-grid"><div><span>accuracy</span></div></div><button class="primary-action">Done</button></section>'
const session = (inside) => `<section class="session">${inside}</section>`
const FINISH = session('<button class="primary-action">Finish</button>')
const OPTIONS = session('<div class="options"><button>one</button><button>two</button></div>')

const show = (page, html) => page.evaluate((html) => { document.body.innerHTML = html }, html)

/** Runs `then` once, around the first call of `method` that `when` accepts. Returns how to undo it. */
function around(object, method, moment, then, when = () => true) {
  const proto = Object.getPrototypeOf(object)
  const real = proto[method]
  let done = false
  proto[method] = async function (...rest) {
    const mine = !done && when(this)
    if (mine) done = true
    if (mine && moment === 'before') await then()
    const result = await real.apply(this, rest)
    if (mine && moment === 'after') await then()
    return result
  }
  return () => {
    proto[method] = real
    assert.ok(done, `the transition at ${method} never happened`)
  }
}

/** The summary replaces the screen as the first click starts, whether that is a locator's or a handle's. */
async function replacedAtClick(page) {
  let done = false
  const undo = [page.locator('body'), await page.$('body')].map((object) => {
    const proto = Object.getPrototypeOf(object)
    const real = proto.click
    proto.click = async function (...rest) {
      if (!done) { done = true; await show(page, SUMMARY) }
      return real.apply(this, rest)
    }
    return () => { proto.click = real }
  })
  return () => {
    undo.forEach((u) => u())
    assert.ok(done, 'the transition at click never happened')
  }
}

const finishes = {
  /** The reported failure: the pending save ends after the summary was looked for and before the button is. */
  async afterLookingForSummary(page) {
    await show(page, FINISH)
    return around(page.locator('body'), 'count', 'after', () => show(page, SUMMARY), (l) => String(l).includes('.session.summary'))
  },
  /** The main button is found, and is gone when it is clicked. */
  async beforeClickingMain(page) {
    await show(page, FINISH)
    return replacedAtClick(page)
  },
  /** The same for an option. */
  async beforeClickingOption(page) {
    await show(page, OPTIONS)
    return replacedAtClick(page)
  },
  /** Nothing is on screen for a moment: the helper waits for the summary. */
  async throughAnEmptyScreen(page) {
    await show(page, FINISH)
    return around(page.locator('body'), 'count', 'after', async () => {
      await show(page, '')
      await page.evaluate((html) => { setTimeout(() => { document.body.innerHTML = html }, 300) }, SUMMARY)
    }, (l) => String(l).includes('.session.summary'))
  },
  /** No transition under it: it really clicks an option, then the main button, and reads the summary they lead to. */
  async ordinarySession(page) {
    await show(page, OPTIONS)
    await page.evaluate(([finish, summary]) => {
      window.clicked = []
      document.addEventListener('click', (e) => {
        window.clicked.push([e.target.textContent, e.isTrusted])
        if (e.target.textContent === 'Finish') setTimeout(() => { document.body.innerHTML = summary }, 5)
        else document.body.innerHTML = finish
      })
    }, [FINISH, SUMMARY])
    return async () => {
      const clicked = await page.evaluate(() => window.clicked)
      assert.deepEqual(clicked.slice(0, 2), [['one', true], ['Finish', true]])
    }
  },
}

/** What must still fail. */
const failures = {
  coveredButton: FINISH + '<div style="position:fixed;inset:0"></div>',
  coveredOption: OPTIONS + '<div style="position:fixed;inset:0"></div>',
  noNextState: session(''),
}

let failed = 0
for (const engine of engines) {
  const browser = await playwright[engine].launch()
  const run = async (name, timeout, body) => {
    const page = await browser.newPage()
    page.setDefaultTimeout(timeout)
    try {
      await body(page)
      console.log(`ok   ${engine} ${name}`)
    } catch (err) {
      failed++
      console.log(`FAIL ${engine} ${name}\n${err.stack}`)
    } finally { await page.close() }
  }
  for (const [name, arrange] of Object.entries(finishes)) {
    await run(name, 5000, async (page) => {
      const after = await arrange(page)
      try {
        assert.deepEqual(await toSummary(page), ['accuracy'])
      } finally { await after() }
    })
  }
  for (const [name, html] of Object.entries(failures)) {
    await run(`${name} still times out`, 1000, async (page) => {
      await show(page, html)
      await assert.rejects(toSummary(page), { name: 'TimeoutError' })
    })
  }
  await browser.close()
}
process.exit(failed ? 1 : 0)
