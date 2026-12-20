import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync, copyFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, expect, it } from 'vitest'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { checkPair, generate, MAX_CALLS, MAX_REQUESTS, plan, verify, type Paths } from '../../scripts/foundation-audio.ts'
import { VOICE_SOURCES } from '../../scripts/voice-sources.ts'
import { expressionById } from '../catalog/index.ts'

// No paid provider is called here. A fake service returns an existing Catalog Clip for every line.
const sample = readFileSync('public/audio/female/sino-1.mp3')
const dirs: string[] = []
afterEach(() => { for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true }) })
function sandbox(): Paths {
  const root = mkdtempSync(join(tmpdir(), 'start-here-audio-'))
  dirs.push(root)
  return { publicDir: join(root, 'public'), cacheDir: join(root, 'cache'), provenance: join(root, 'provenance.json') }
}
type Call = { url: string; headers: Record<string, string>; body: Record<string, string> }
function service(fail: (body: Record<string, string>) => number | undefined = () => undefined) {
  const calls: Call[] = []
  const fetch = async (url: string, init: { headers: Record<string, string>; body: string }) => {
    const body = JSON.parse(init.body)
    calls.push({ url, headers: init.headers, body })
    const status = fail(body)
    return {
      ok: !status, status: status ?? 200,
      arrayBuffer: async () => sample.buffer.slice(sample.byteOffset, sample.byteOffset + sample.length) as ArrayBuffer,
      text: async () => 'fake error',
    }
  }
  return { calls, fetch }
}
const quiet = { log: () => {}, wait: async () => {}, today: '2026-12-20', key: 'test-key-not-real' }

it('plans exactly the 48 draft lines in the two existing Voices, as plain Hangul outside the Catalog', () => {
  const jobs = plan()
  expect(jobs).toHaveLength(96)
  expect(MAX_REQUESTS).toBe(96)
  expect(new Set(jobs.map(j => j.id))).toEqual(new Set(drafts.map(d => d.id)))
  for (const job of jobs) {
    expect(expressionById.has(job.id)).toBe(false)
    expect(job.input).toMatch(/^[가-힣 .?]+$/)
    expect({ model: job.model, voice: job.voiceId }).toEqual(VOICE_SOURCES[job.voice])
  }
  expect(jobs.flatMap(j => [j.normal, j.slow])).toHaveLength(192)
})

it('sends only the line, resumes after a failure without staging, then stages 192 checked Clips once', async () => {
  const paths = sandbox()
  const first = service(body => (body.input === '십육' ? 400 : undefined))
  await expect(generate({ ...quiet, paths, fetch: first.fetch })).rejects.toThrow(/2 failed; nothing staged/)
  expect(first.calls).toHaveLength(96)
  expect(existsSync(paths.publicDir)).toBe(false)
  expect(existsSync(paths.provenance)).toBe(false)
  for (const call of first.calls) {
    expect(call.url).toBe('https://openrouter.ai/api/v1/audio/speech')
    expect(Object.keys(call.headers).toSorted()).toEqual(['Authorization', 'Content-Type'])
    expect(Object.keys(call.body).toSorted()).toEqual(['input', 'model', 'response_format', 'voice'])
    expect(drafts.map(d => d.hangul)).toContain(call.body.input)
  }

  const second = service()
  await generate({ ...quiet, paths, fetch: second.fetch })
  expect(second.calls.map(c => c.body.input)).toEqual(['십육', '십육'])
  expect(readdirSync(join(paths.publicDir, 'audio/female'))).toHaveLength(96)
  expect(readdirSync(join(paths.publicDir, 'audio/male'))).toHaveLength(96)
  expect(verify(paths)).toEqual([])
  const provenance = JSON.parse(readFileSync(paths.provenance, 'utf8'))
  expect(provenance).toMatchObject({ nativeReview: 'none' })
  expect(provenance.clips['male/sino-16']).toMatchObject({ input: '십육', voice: 'Korean_CalmGentleman', generated: '2026-12-20' })

  const third = service()
  await expect(generate({ ...quiet, paths, fetch: third.fetch })).rejects.toThrow(/refusing to overwrite/)
  expect(third.calls).toHaveLength(0)

  provenance.clips['female/month-6'].input = '육월'
  writeFileSync(paths.provenance, JSON.stringify(provenance))
  copyFileSync(join(paths.publicDir, 'audio/female/sino-0.mp3'), join(paths.publicDir, 'audio/female/sino-0.slow.mp3'))
  expect(verify(paths)).toEqual(expect.arrayContaining([
    'female/month-6 was generated from "육월"',
    expect.stringMatching(/sino-0\.slow\.mp3 is 1\.00× the Normal Clip/),
    expect.stringMatching(/sino-0\.slow\.mp3 differs from its provenance/),
  ]))
}, 180_000)

it('stops at the request cap when the service keeps failing, and never retries a rejected request', async () => {
  const busy = service(() => 503)
  await expect(generate({ ...quiet, paths: sandbox(), fetch: busy.fetch })).rejects.toThrow(/nothing staged/)
  expect(busy.calls.length).toBeLessThanOrEqual(MAX_CALLS)
  const rejected = service(() => 401)
  await expect(generate({ ...quiet, paths: sandbox(), fetch: rejected.fetch })).rejects.toThrow(/96 failed/)
  expect(rejected.calls).toHaveLength(96)
  await expect(generate({ ...quiet, key: '', paths: sandbox(), fetch: rejected.fetch })).rejects.toThrow(/OPENROUTER_KEY/)
})

it('accepts the existing Catalog pairs and rejects missing ones', () => {
  for (const id of ['sino-1', 'sino-100', 'what-time-open', 'checkin-from-three-heard']) {
    for (const voice of ['female', 'male']) {
      expect(checkPair(`public/audio/${voice}/${id}.mp3`, `public/audio/${voice}/${id}.slow.mp3`)).toEqual([])
    }
  }
  expect(checkPair('public/audio/female/none.mp3', 'public/audio/female/sino-1.slow.mp3')).toEqual(['public/audio/female/none.mp3 missing'])
})
