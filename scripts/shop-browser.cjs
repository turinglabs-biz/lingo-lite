// Serve only the private build on loopback so Chrome can install the real worker.
const assert = require('node:assert/strict')
const { createServer } = require('node:http')
const { readFileSync, readdirSync } = require('node:fs')
const { extname, join } = require('node:path')
const { once } = require('node:events')

module.exports = async function checkShop(browser) {
  const root = '.cache/train-preview'
  const types = {
    '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.png': 'image/png',
    '.mp3': 'audio/mpeg', '.webmanifest': 'application/manifest+json',
  }
  const files = new Set(readdirSync(root, { recursive: true }))
  const server = createServer((req, res) => {
    const file = req.url.slice('/train-preview/'.length) || 'index.html'
    const type = types[extname(file)]
    if (!req.url.startsWith('/train-preview/') || !type || !files.has(file)) return res.writeHead(404).end()
    res.writeHead(200, { 'Content-Type': type }).end(readFileSync(join(root, file)))
  })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  try {
    await context.addInitScript(() => {
      const play = HTMLMediaElement.prototype.play
      window.playedClips = []
      HTMLMediaElement.prototype.play = function (...args) {
        const src = this.src
        const promise = play.apply(this, args)
        promise.then(() => window.playedClips.push(new URL(src).pathname), () => {})
        return promise
      }
    })
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = 'http://127.0.0.1:' + server.address().port + '/train-preview/'
    const page = await context.newPage()
    page.setDefaultTimeout(6000)
    const errors = []
    page.on('pageerror', (err) => errors.push(err.message))
    const button = (name) => page.getByRole('button', { name, exact: typeof name === 'string' })
    const click = (name) => button(name).click()
    const visible = (text) => page.getByText(text, { exact: true }).waitFor()
    const search = page.getByRole('searchbox')
    async function cachedClip(name, filename) {
      const [response] = await Promise.all([
        page.waitForResponse((r) => r.url().endsWith('/' + filename)),
        click(name),
      ])
      assert.ok(response.ok() && response.fromServiceWorker(), filename)
    }

    await page.goto(base)
    assert.equal(await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length), 0)
    await click('Shop and pay')
    await visible('Saved for offline use')
    await context.setOffline(true)
    await page.reload()
    await visible('Saved for offline use')
    await search.fill('credit card')
    await click(/^Can I pay by card/)
    await visible('카드 돼요?')
    await cachedClip('Listen', 'card-ok.mp3')
    await cachedClip('Slow', 'card-ok.slow.mp3')
    await click('Shop and pay')
    assert.equal(await search.inputValue(), 'credit card')
    await search.fill('cash')
    assert.equal(await button(/Sorry, cash only/).count(), 0)
    await cachedClip('Listen', 'cash-only-heard.mp3')
    await cachedClip('Slow', 'cash-only-heard.slow.mp3')
    await search.clear()
    await click('Quick guide')
    await click('I said it')
    await click(/^gam-sa-ham/)
    await visible('How much is it?')
    await visible('Can I pay by card?')
    await visible("I'll pay in cash")
    await click('Shop and pay')
    await click('Watch')
    await visible("That's 4,500 won.")
    await visible('Thank you')
    await cachedClip('Play all', 'price-4500-heard.mp3')
    await click('Shop and pay')
    async function reply(choice) {
      await click('I said it')
      await click(choice)
      await click('Next')
    }

    await click('Guided play')
    await visible('How much is the total?')
    assert.equal(await page.getByText("That's 4,500 won.").count(), 0)
    // Chromium can replay a Clip from its own media cache without another
    // response event. Verify that both the utterance and replay actually play.
    async function repairPlays(action, utterance, replay) {
      await page.evaluate(() => { window.playedClips = [] })
      await click(action)
      await page.waitForFunction(([request, clip]) => {
        const i = window.playedClips.findIndex((path) => path.endsWith(request))
        return i >= 0 && window.playedClips.slice(i + 1).some((path) => path.endsWith(clip))
      }, [utterance, replay])
    }
    await repairPlays('Repeat', '/pardon.mp3', '/price-4500-heard.mp3')
    await repairPlays('Slower', '/slowly-please.mp3', '/price-4500-heard.slow.mp3')
    await click('English')
    await visible("That's 4,500 won.")
    await click('4,500 won')
    await click('Next')
    await visible('Ask if you can pay by card.')
    await click('I said it')
    await click(/^hyeon-geu/)
    await visible('The answer is')
    await visible('카드 돼요?')
    await click('Next')
    // The total's English repair must not expose the new clerk line.
    await button('English').waitFor()
    assert.equal(await page.getByText(/Sorry, cash only|Please insert your card/).count(), 0)
    await click('English')
    await page.getByText(/Sorry, cash only|Please insert your card/).waitFor()
    const cashOnly = await page.getByText('Sorry, cash only.').isVisible()
    if (cashOnly) await reply(/^hyeon-geu/)
    await reply(/^gam-sa-ham/)
    await visible(cashOnly ? '3 of 4 answers correct' : '2 of 3 answers correct')
    await click('Free play')
    await click('4,500 won')
    await click('Next')
    await visible('Your reply')
    assert.equal(await page.getByText('Ask if you can pay by card.').count(), 0)
    await reply(/^hyeon-geu/)
    await visible('Payment complete.')
    await reply(/^gam-sa-ham/)
    await visible('3 of 3 answers correct')
    await click('Shop and pay')
    await click('Train phrases')
    await button(/^Numbers/).waitFor()
    await search.fill('price')
    await click(/^How much is it/)
    await visible('얼마예요?')
    await click('Train phrases')
    await click('Shop and pay')
    await button('Quick guide').waitFor()
    assert.deepEqual(await page.evaluate(async () => [localStorage.length, (await indexedDB.databases()).length]), [0, 0])
    assert.deepEqual(errors, [])
    console.log('Offline Shop browser checks passed')
  } finally {
    await context.close()
    server.close()
  }
}
