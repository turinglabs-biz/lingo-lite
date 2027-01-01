// Voluntary usage counts (ADR 0012), in the real nginx image with the built app (npm run build first) and Chromium. A
// container on a private network stands in for PostHog. The token is made up and nothing is sent to PostHog.
//   node scripts/analytics-browser.mjs        needs Docker; CONTAINER=podman uses Podman
// Not covered: the encrypted connection to PostHog and what PostHog does with an event. Those need the real one.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { request } from 'node:http'
import { join, sep } from 'node:path'
import { chromium } from 'playwright'
import { readAll } from './relaunch-scenarios.mjs'

const TOKEN = 'phc_fake_token_for_tests'
const ENGINE = process.env.CONTAINER ?? 'docker'
const run = `lingo-analytics-${process.pid}`
const cli = (...args) => execFileSync(ENGINE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim()
const wait = (ms) => new Promise((r) => setTimeout(r, ms))
async function until(check, what) {
  for (const from = Date.now(); Date.now() - from < 15_000; await wait(100)) if (await check()) return
  assert.fail(`timed out: ${what}`)
}

assert.ok(existsSync('dist/index.html'), 'dist is missing: use npm run build')
mkdirSync('.cache', { recursive: true })
const context = mkdtempSync(join('.cache', 'analytics-image-'))
const containers = []
let browser

/** The last stage of the real Dockerfile, with this build's files instead of building them again. */
function buildImage() {
  const dockerfile = readFileSync('Dockerfile', 'utf8')
  const copy = 'COPY --from=build /app/dist '
  const stage = dockerfile.slice(dockerfile.lastIndexOf('\nFROM ') + 1)
  assert.ok(stage.startsWith('FROM nginx:') && stage.includes(copy), 'the Dockerfile’s last stage has changed')
  writeFileSync(join(context, 'Dockerfile'), stage.replace(copy, 'COPY dist '))
  cpSync('nginx.conf', join(context, 'nginx.conf'))
  // The Echo models are large and not needed.
  cpSync('dist', join(context, 'dist'), { recursive: true, filter: (from) => !from.startsWith(join('dist', 'models') + sep) })
  cli('build', '-t', run, context)
}

function start(name, args) {
  const id = `${run}-${name}`
  containers.push(id)
  cli('run', '-d', '--name', id, '--network', run, ...args)
  return id
}

/** One request with exactly these headers. */
const ask = (base, method, path, headers = {}, body) => new Promise((resolve, reject) => {
  const req = request(new URL(path, base), { method, headers }, (res) => {
    let text = ''
    res.on('data', (d) => { text += d }).on('end', () => resolve({ status: res.statusCode, text }))
  })
  req.on('error', reject).end(body)
})

/** Why a container doesn't answer: whether it runs, what it said, and whether it answers from inside. Made-up data only. */
function whyNot(id, last) {
  const tell = (...args) => {
    try {
      return execFileSync(ENGINE, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 10_000 }).trim()
    } catch (err) {
      return `failed: ${String(err.stderr || err.message).trim()}`
    }
  }
  let logs
  try {
    logs = execFileSync('sh', ['-c', `${ENGINE} logs --tail 30 ${id} 2>&1`], { encoding: 'utf8', timeout: 10_000 }).trim()
  } catch (err) {
    logs = `failed: ${err.message}`
  }
  return [
    `last answer from this computer: ${last}`,
    `container: ${tell('inspect', '-f', '{{.State.Status}}, exit code {{.State.ExitCode}}', id)}`,
    `from inside it: ${tell('exec', id, 'wget', '-T', '5', '-qO', '/dev/null', 'http://127.0.0.1/') || 'ok'}`,
    `its last lines:\n${logs}`,
  ].join('\n').replaceAll(TOKEN, '[token]')
}

async function site(name, env) {
  const id = start(name, ['-p', '127.0.0.1::80', ...Object.entries(env).flatMap(([k, v]) => ['-e', `${k}=${v}`]), run])
  const base = `http://127.0.0.1:${cli('port', id, '80/tcp').split('\n')[0].split(':').at(-1)}/`
  let last = 'none'
  const answers = () => ask(base, 'GET', '/').then((r) => { last = r.status; return r.status === 200 }, (err) => { last = err.code ?? err.message; return false })
  try {
    await until(answers, `${name} serves the app`)
  } catch (err) {
    // Before the clean-up removes the container.
    console.error(whyNot(id, last))
    throw err
  }
  return { id, base }
}

/** Everything the stand-in got, as it got it. */
let sink
const received = () => cli('logs', sink).split('\n').filter((line) => line.startsWith('{')).map((line) => JSON.parse(line))
const names = (from = 0) => received().slice(from).map(({ body }) => {
  const { event, properties: p } = JSON.parse(body)
  return [event, p.kind, p.return, p.code].filter(Boolean).join('/')
})

const events = [
  'sharing_enabled', 'practice_started/lesson', 'practice_started/review',
  ...['lesson', 'review'].flatMap((kind) => ['none', 'same_day', 'days_1_6', 'days_7_29', 'days_30_plus'].map((r) => `practice_finished/${kind}/${r}`)),
  'app_problem/open_failed', 'app_problem/save_failed', 'app_problem/audio_failed',
]
const own = (name) => {
  const [event, first, second] = name.split('/')
  return { event, own: event === 'app_problem' ? { code: first } : { ...(first && { kind: first }), ...(second && { return: second }) } }
}

async function relay(target) {
  const off = await site('off', {})
  assert.deepEqual(await ask(off.base, 'GET', '/analytics/available'), { status: 200, text: 'off' })
  assert.equal((await ask(off.base, 'POST', '/analytics/sharing_enabled')).status, 404)
  assert.deepEqual(received(), [], 'nothing is sent without a token')

  const lost = await site('lost', { POSTHOG_PROJECT_TOKEN: TOKEN, POSTHOG_HOST: 'http://nowhere.invalid' })
  assert.ok((await ask(lost.base, 'POST', '/analytics/sharing_enabled')).status >= 500)
  assert.equal((await ask(lost.base, 'GET', '/')).status, 200, 'the app is served when PostHog can’t be found')

  const on = await site('relay', { POSTHOG_PROJECT_TOKEN: TOKEN, POSTHOG_HOST: target })
  assert.equal((await ask(on.base, 'GET', '/analytics/available')).status, 204)
  for (const [method, path, headers, status] of [
    ['POST', '/analytics/', {}, 404], ['POST', '/analytics/other', {}, 404], ['POST', '/analytics/practice_started', {}, 404],
    ['POST', '/analytics/practice_started/hello', {}, 404], ['POST', '/analytics/sharing_enabled/x', {}, 404],
    ['GET', '/analytics/sharing_enabled', {}, 405], ['POST', '/analytics/sharing_enabled', { 'Sec-Fetch-Site': 'cross-site' }, 403],
  ]) assert.equal((await ask(on.base, method, path, headers)).status, status, `${method} ${path}`)
  assert.deepEqual(received(), [], 'only listed events are passed on')

  const planted = {
    'User-Agent': 'planted-agent', Cookie: 'planted=1', Referer: 'http://planted.invalid/', 'X-Forwarded-For': '203.0.113.7',
    'X-Real-Ip': '203.0.113.7', 'Accept-Language': 'planted', 'Content-Type': 'application/json',
  }
  const today = () => `${new Date().toISOString().slice(0, 10)}T00:00:00Z`
  const days = [today()]
  for (const name of events) assert.equal((await ask(on.base, 'POST', `/analytics/${name}?planted=1`, planted, '{"planted":1}')).status, 200, name)
  days.push(today())
  await until(() => received().length === events.length, 'every listed event arrives')
  const got = received()
  assert.ok(!/planted|203\.0\.113/.test(JSON.stringify(got)), 'nothing of the visitor’s request goes on')
  const ids = new Set()
  got.forEach(({ method, url, headers, body }, i) => {
    assert.deepEqual([method, url], ['POST', '/i/v0/e/'])
    // Newer nginx leaves out Connection.
    assert.deepEqual(Object.keys(headers).filter((h) => h !== 'connection').sort(), ['content-length', 'content-type', 'host'])
    const { distinct_id: id, timestamp, ...rest } = JSON.parse(body)
    assert.match(id, /^[0-9a-f]{32}$/)
    ids.add(id)
    assert.ok(days.includes(timestamp), `only the day: ${timestamp}`)
    const { event, own: properties } = own(events[i])
    assert.deepEqual(rest, {
      api_key: TOKEN, event,
      properties: { ...properties, app: 'lingo-lite', environment: 'production', schema_version: 1, $process_person_profile: false, $geoip_disable: true },
    })
  })
  assert.equal(ids.size, events.length, 'a new ID for every event')

  let last
  for (let i = 0; i < 20; i++) last = (await ask(on.base, 'POST', '/analytics/sharing_enabled')).status
  assert.equal(last, 429)
  // The burst, one more, and at most two for minutes that passed.
  assert.ok(received().length <= 23, `the shared limit holds: ${received().length}`)

  await ask(on.base, 'GET', '/?ordinary-visit')
  for (const { id } of [off, lost, on]) {
    const logs = execFileSync('sh', ['-c', `${ENGINE} logs ${id} 2>&1`], { encoding: 'utf8' })
    assert.ok(!logs.includes('/analytics/'), 'events are not logged')
    if (id === on.id) assert.ok(logs.includes('ordinary-visit'), 'ordinary visits are logged as before')
  }
}

const button = (page, name) => page.getByRole('button', { name, exact: true })
const share = (page) => page.getByRole('checkbox', { name: 'Share usage counts' })
const runs = async (page) => (await page.evaluate(readAll))['lingo-lite-loop.ko'].stores.runs

/** Answers the open lesson, in Quiet, to its result. */
async function finish(page) {
  const plan = (await runs(page)).sort((a, b) => a.startedAt - b.startedAt).at(-1).plan
  const result = page.locator('.path-result')
  const onward = button(page, 'Next').or(button(page, 'See results')).or(button(page, 'I’ve thought or said it'))
  const option = page.locator('.path-option input:not(:disabled)')
  for (let i = 0; i < 200; i++) {
    await result.or(onward).or(option).first().waitFor()
    if (await result.count()) return
    if (await onward.count()) await onward.first().click()
    else {
      const n = Number(/^(\d+) of/.exec(await page.locator('.session-title').innerText())[1])
      const { options, target: right } = plan.challenges[n - 1]
      await option.nth(options.indexOf(right)).click()
      await button(page, 'Check').click()
    }
    await page.waitForTimeout(50)
  }
  assert.fail('the lesson did not end')
}

async function app(target) {
  const { base } = await site('app', { POSTHOG_PROJECT_TOKEN: TOKEN, POSTHOG_HOST: target })
  const from = received().length
  const expected = []
  /** Exactly these so far, with time for one too many to show. */
  const arrived = async (what, ...more) => {
    expected.push(...more)
    await until(() => names(from).length >= expected.length, what)
    await wait(700)
    assert.deepEqual(names(from), expected, what)
  }
  browser = await chromium.launch()
  const profile = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const asked = []
  const paused = (page) => page.getByText(/^Paused: \d+ of \d+ answered\.$/)
  const problems = []
  profile.on('request', (r) => { if (new URL(r.url()).pathname.startsWith('/analytics')) asked.push([r.method(), new URL(r.url()).pathname, r.postData()]) })
  profile.on('weberror', (e) => problems.push(e.error().message))

  const page = await profile.newPage()
  await page.goto(`${base}?start`)
  await button(page, 'Continue').waitFor()
  await page.getByRole('switch', { name: 'Quiet', exact: true }).click()
  await button(page, 'Continue').click()
  await button(page, 'Pause lesson').click()
  await paused(page).waitFor()
  assert.deepEqual(asked, [], 'nothing is asked or sent before Settings is opened')

  const other = await profile.newPage()
  await other.goto(base)
  await button(other, 'Settings').click()
  await share(other).waitFor()
  assert.equal(await share(other).isChecked(), false, 'off until the learner turns it on')
  await arrived('nothing before opting in')
  await share(other).check()
  await arrived('turning it on', 'sharing_enabled')

  // Started before opting in, so only its finish counts.
  await paused(page).waitFor()
  await button(page, 'Continue').click()
  await finish(page)
  await arrived('a finish', 'practice_finished/lesson/same_day')
  await page.reload()
  await button(page, 'Continue').click()
  await arrived('a new lesson, and nothing again for the old one', 'practice_started/lesson')
  await page.locator('.session-title').waitFor()
  await page.reload()
  await paused(page).waitFor()
  await button(page, 'Continue').click()
  await arrived('resuming is not a new start')

  await share(other).uncheck()
  await finish(page)
  assert.equal(await page.evaluate(() => localStorage.getItem('lingo-lite.analytics')), null)
  await arrived('nothing after turning it off in another tab')

  await share(other).check()
  await arrived('turning it on again', 'sharing_enabled')
  await page.getByRole('button', { name: /^Done for (now|today)$/ }).click()
  await button(page, 'Continue').waitFor()
  const before = (await runs(page)).length
  await profile.setOffline(true)
  await button(page, 'Continue').click()
  await page.locator('.session-title').waitFor()
  assert.equal((await runs(page)).length, before + 1, 'study goes on offline')
  await profile.setOffline(false)
  await wait(1500)
  await arrived('nothing waits to be sent on coming back online')

  await button(other, 'Reset').click()
  await button(other, 'Delete everything').click()
  await button(other, 'Continue').waitFor()
  assert.equal(await other.evaluate(() => localStorage.getItem('lingo-lite.analytics')), null, 'Reset Progress turns it off')
  await arrived('and sends nothing')

  for (const [method, path, body] of asked) {
    assert.equal(body, null, 'the browser sends no content')
    assert.ok(method === 'GET' ? path === '/analytics/available' : events.includes(path.slice('/analytics/'.length)), `${method} ${path}`)
  }
  assert.deepEqual(problems, [])
}

try {
  buildImage()
  cli('network', 'create', run)
  sink = start('sink', ['--network-alias', 'sink', 'node:24-alpine', 'node', '-e', `
    require('node:http').createServer((req, res) => {
      let body = ''
      req.on('data', (d) => { body += d }).on('end', () => {
        console.log(JSON.stringify({ method: req.method, url: req.url, headers: req.headers, body }))
        res.end('{"status":1}')
      })
    }).listen(8080, () => console.log('ready'))`])
  await until(() => cli('logs', sink).includes('ready'), 'the stand-in is ready')
  // Podman has no DNS at Docker's address, so there the stand-in is reached by number.
  const host = ENGINE === 'docker' ? 'sink' : cli('inspect', '-f', '{{range .NetworkSettings.Networks}}{{.IPAddress}}{{end}}', sink)
  await relay(`http://${host}:8080`)
  console.log('ok relay')
  await app(`http://${host}:8080`)
  console.log('ok app')
} finally {
  await browser?.close()
  for (const id of containers) try { cli('rm', '-f', id) } catch { /* It never started. */ }
  try { cli('network', 'rm', run) } catch { /* It was never made. */ }
  try { cli('rmi', '-f', run) } catch { /* It was never built. */ }
  rmSync(context, { recursive: true, force: true })
}
