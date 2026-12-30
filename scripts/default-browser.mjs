// The per-feature browser suites on what a release ships, on one build instead of one each (npm run test:default:browser
// builds dist and the test packs first). Lessons are in loop-browser.mjs, the relaunch in relaunch-browser.mjs.
// Each suite runs in its own process, with its own server port and browser. The landing suite measures
// how long its animation takes, so it runs alone, before the others.
import { execFile } from 'node:child_process'

const ALONE = ['landing']
const TOGETHER = ['packs', 'foundations', 'help', 'essentials', 'meal', 'taxi', 'hotel', 'pharmacy']
const FILES = { foundations: ['foundation-offline', 'foundation-browser'] }
const AT_ONCE = 4

const run = (file) => new Promise((resolve) => {
  execFile(process.execPath, [`scripts/${file}.mjs`], { maxBuffer: 1 << 26 }, (err, stdout, stderr) => resolve({ ok: !err, output: stdout + stderr }))
})

let failed = 0
async function suite(name) {
  const from = Date.now()
  for (const file of FILES[name] ?? [`${name}-browser`]) {
    const { ok, output } = await run(file)
    if (ok) continue
    failed++
    console.log(`FAIL ${name} (${file})\n${output}`)
    return
  }
  console.log(`ok   ${name} (${((Date.now() - from) / 1000).toFixed(1)}s)`)
}

const began = Date.now()
for (const name of ALONE) await suite(name)
const waiting = [...TOGETHER]
await Promise.all(Array.from({ length: AT_ONCE }, async () => {
  for (let name = waiting.shift(); name; name = waiting.shift()) await suite(name)
}))
const total = ALONE.length + TOGETHER.length
console.log(`${total - failed} of ${total} suites passed in ${((Date.now() - began) / 1000).toFixed(0)}s`)
process.exit(failed ? 1 : 0)
