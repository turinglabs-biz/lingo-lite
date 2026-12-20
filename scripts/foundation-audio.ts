// Ticket 04: the Start Here Clips for the 48 AI-drafted foundation lines, under the owner decision in ADR 0006
// (AI Korean text and AI TTS, no native review). Scoped to catalog/foundation-drafts.ts: it never touches
// Catalog Clips or catalog/audio-manifest.json.
//
//   node scripts/foundation-audio.ts                               dry run: no network, no key, no writes
//   node --env-file=.env scripts/foundation-audio.ts --generate    paid run, at most 96 requests plus retries
//   node scripts/foundation-audio.ts --verify                      check staged Clips; print the revision to publish
//
// Each request sends only the model, the voice, the line's Hangul and the response format. Work in progress
// stays in .cache/ because Vite copies public/ wholesale. Clips are staged into public/audio/ only once all 192
// exist and pass the audio checks, and existing files are never overwritten.
import { execFileSync, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { drafts } from '../catalog/foundation-drafts.ts'
import { VOICES, type Voice } from '../src/audio/voices.ts'
import { expressionById } from '../src/catalog/index.ts'
import { SLOW_TEMPO, SPEECH_ENDPOINT, VOICE_SOURCES } from './voice-sources.ts'

export const MAX_REQUESTS = drafts.length * VOICES.length
export const MAX_CALLS = MAX_REQUESTS + 24
const ATTEMPTS = 3
const CONCURRENCY = 3

export type Job = { id: string; voice: Voice; model: string; voiceId: string; input: string; normal: string; slow: string }
export type ProvenanceEntry = { model: string; voice: string; input: string; slowTempo: number; normal: string; slow: string; generated: string }
export type Provenance = { decision: string; text: string; audio: string; nativeReview: 'none'; clips: Record<string, ProvenanceEntry> }
export type Paths = { publicDir: string; cacheDir: string; provenance: string }

export const defaultPaths: Paths = {
  publicDir: 'public',
  cacheDir: '.cache/foundation-audio',
  provenance: 'catalog/foundation-audio-provenance.json',
}

const sha256 = (data: Buffer) => createHash('sha256').update(data).digest('hex')
const HANGUL_LINE = /^[가-힣]+(?: [가-힣]+)*[.?]?$/

export function plan(): Job[] {
  const problems: string[] = []
  const ids = new Set<string>()
  for (const t of drafts) {
    if (ids.has(t.id)) problems.push('duplicate id ' + t.id)
    ids.add(t.id)
    if (expressionById.has(t.id)) problems.push('id collides with a Catalog Expression: ' + t.id)
    // Digits, Latin letters or stray symbols would leave the reading to the model.
    if (!HANGUL_LINE.test(t.hangul)) problems.push(`not plain Hangul: ${t.id} ${JSON.stringify(t.hangul)}`)
  }
  if (problems.length) throw new Error(problems.join('\n'))
  return drafts.flatMap(t => VOICES.map(voice => ({
    id: t.id, voice, model: VOICE_SOURCES[voice].model, voiceId: VOICE_SOURCES[voice].voice, input: t.hangul,
    normal: `audio/${voice}/${t.id}.mp3`, slow: `audio/${voice}/${t.id}.slow.mp3`,
  })))
}

/** The exact request body. Nothing else about the learner, the app or the project is sent. */
export const requestBody = (job: Job) => ({ model: job.model, input: job.input, voice: job.voiceId, response_format: 'mp3' })

type Probe = { codec: string; channels: number; rate: number; duration: number; peak: number }
export function probe(file: string): Probe {
  const info = JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries',
    'stream=codec_name,channels,sample_rate:format=duration', '-of', 'json', file], { encoding: 'utf8' }))
  // volumedetect reports on stderr.
  const levels = spawnSync('ffmpeg', ['-hide_banner', '-nostats', '-i', file, '-af', 'volumedetect', '-f', 'null', '-'],
    { encoding: 'utf8' }).stderr
  const stream = info.streams[0]
  return {
    codec: stream.codec_name, channels: stream.channels, rate: Number(stream.sample_rate),
    duration: Number(info.format.duration), peak: peakOf(levels),
  }
}
function peakOf(log: string) {
  const match = /max_volume: (-?[\d.]+) dB/.exec(log)
  return match ? Number(match[1]) : NaN
}

/** Problems with one Normal/Slow pair. Pronunciation is not checked: nobody listens under ADR 0006. */
export function checkPair(normalFile: string, slowFile: string): string[] {
  const problems: string[] = []
  for (const file of [normalFile, slowFile]) {
    if (!existsSync(file)) return [file + ' missing']
    if (statSync(file).size <= 1000) problems.push(file + ' is empty or truncated')
  }
  if (problems.length) return problems
  const normal = probe(normalFile)
  const slow = probe(slowFile)
  for (const [file, p] of [[normalFile, normal], [slowFile, slow]] as const) {
    if (p.codec !== 'mp3' || p.channels !== 1 || p.rate !== 24000) problems.push(`${file} is ${p.codec} ${p.channels}ch ${p.rate} Hz`)
    if (!(p.peak > -30)) problems.push(`${file} is nearly silent (peak ${p.peak} dB)`)
    if (p.peak >= 0) problems.push(`${file} may be clipped (peak ${p.peak} dB)`)
  }
  if (!(normal.duration >= 0.3 && normal.duration <= 12)) problems.push(`${normalFile} lasts ${normal.duration}s`)
  const ratio = slow.duration / normal.duration
  if (!(Math.abs(ratio - 1 / SLOW_TEMPO) < 0.08)) problems.push(`${slowFile} is ${ratio.toFixed(2)}× the Normal Clip`)
  return problems
}

function ffmpeg(args: string[]) {
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args])
}

type Fetch = (url: string, init: { method: string; headers: Record<string, string>; body: string }) =>
  Promise<{ ok: boolean; status: number; arrayBuffer(): Promise<ArrayBuffer>; text(): Promise<string> }>

export type Options = {
  key: string; fetch?: Fetch; paths?: Paths; endpoint?: string; today?: string
  log?: (line: string) => void; wait?: (ms: number) => Promise<void>
}

export async function generate(options: Options) {
  const { key, paths = defaultPaths, endpoint = SPEECH_ENDPOINT, log = console.log } = options
  const wait = options.wait ?? ((ms: number) => new Promise<void>(r => setTimeout(r, ms)))
  const send = options.fetch ?? (fetch as unknown as Fetch)
  const today = options.today ?? new Date().toISOString().slice(0, 10)
  if (!key) throw new Error('Set OPENROUTER_KEY in .env')
  const jobs = plan()
  if (jobs.length !== MAX_REQUESTS) throw new Error('Unexpected request count ' + jobs.length)
  const staged = jobs.flatMap(j => [j.normal, j.slow]).filter(p => existsSync(join(paths.publicDir, p)))
  if (staged.length) throw new Error(`${staged.length} Start Here Clips already in ${paths.publicDir}/; refusing to overwrite. Run --verify.`)

  const cached = (job: Job) => [job.normal, job.slow].map(p => join(paths.cacheDir, p))
  const sidecar = (job: Job) => join(paths.cacheDir, 'audio', job.voice, job.id + '.json')
  const done = (job: Job) => {
    const [normal, slow] = cached(job)
    if (!existsSync(sidecar(job)) || !existsSync(normal) || !existsSync(slow)) return false
    const entry: ProvenanceEntry = JSON.parse(readFileSync(sidecar(job), 'utf8'))
    return entry.input === job.input && entry.model === job.model && entry.voice === job.voiceId && entry.slowTempo === SLOW_TEMPO
  }
  const todo = jobs.filter(j => !done(j))
  log(`${jobs.length} Clip pairs, ${jobs.length - todo.length} already in ${paths.cacheDir}, ${todo.length} to request`)

  let calls = 0
  const failures: string[] = []
  async function synthesize(job: Job): Promise<Buffer> {
    for (let attempt = 1; ; attempt++) {
      if (++calls > MAX_CALLS) throw new Error(`stopped: request cap of ${MAX_CALLS} reached`)
      const res = await send(endpoint, {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(requestBody(job)),
      })
      if (res.ok) return Buffer.from(await res.arrayBuffer())
      // Never echo the response at length: it could repeat request headers.
      const detail = `${res.status} ${(await res.text()).slice(0, 120)}`
      const retryable = res.status === 429 || res.status >= 500
      if (!retryable || attempt >= ATTEMPTS) throw new Error(detail)
      await wait(1000 * 2 ** attempt)
    }
  }
  async function worker() {
    for (let job = todo.shift(); job; job = todo.shift()) {
      if (calls >= MAX_CALLS) { failures.push(`${job.voice}/${job.id}: request cap reached`); continue }
      const [normal, slow] = cached(job)
      try {
        mkdirSync(dirname(normal), { recursive: true })
        const raw = normal + '.src'
        writeFileSync(raw, await synthesize(job))
        ffmpeg(['-i', raw, '-ac', '1', '-ar', '24000', '-b:a', '48k', normal])
        ffmpeg(['-i', normal, '-filter:a', `atempo=${SLOW_TEMPO}`, '-ac', '1', '-b:a', '48k', slow])
        rmSync(raw)
        const entry: ProvenanceEntry = {
          model: job.model, voice: job.voiceId, input: job.input, slowTempo: SLOW_TEMPO,
          normal: sha256(readFileSync(normal)), slow: sha256(readFileSync(slow)), generated: today,
        }
        writeFileSync(sidecar(job), JSON.stringify(entry))
        log(`  ${job.voice}/${job.id}`)
      } catch (err) {
        failures.push(`${job.voice}/${job.id}: ${(err as Error).message}`)
      }
    }
  }
  await Promise.all(Array.from({ length: CONCURRENCY }, worker))
  log(`${calls} requests sent`)
  if (failures.length) throw new Error(`${failures.length} failed; nothing staged. Rerun to retry only these:\n${failures.join('\n')}`)

  const problems = jobs.flatMap(j => checkPair(...cached(j) as [string, string]))
  if (problems.length) throw new Error(`Audio checks failed; nothing staged:\n${problems.join('\n')}`)
  const provenance: Provenance = { ...PROVENANCE_HEADER, clips: {} }
  for (const job of jobs) {
    const entry: ProvenanceEntry = JSON.parse(readFileSync(sidecar(job), 'utf8'))
    const [normal, slow] = cached(job)
    if (entry.normal !== sha256(readFileSync(normal)) || entry.slow !== sha256(readFileSync(slow))) {
      throw new Error(`${job.voice}/${job.id} changed in ${paths.cacheDir}; delete it and rerun`)
    }
    provenance.clips[`${job.voice}/${job.id}`] = entry
  }
  for (const job of jobs) {
    for (const p of [job.normal, job.slow]) {
      mkdirSync(dirname(join(paths.publicDir, p)), { recursive: true })
      copyFileSync(join(paths.cacheDir, p), join(paths.publicDir, p), constants.COPYFILE_EXCL)
    }
  }
  const tmp = paths.provenance + '.tmp'
  writeFileSync(tmp, JSON.stringify(provenance, null, 1) + '\n')
  renameSync(tmp, paths.provenance)
  log(`Staged ${jobs.length * 2} Clips in ${paths.publicDir}/audio and wrote ${paths.provenance}. Next: node scripts/foundation-audio.ts --verify`)
  return { calls }
}

export const PROVENANCE_HEADER = {
  decision: 'Owner decision 2026-12-20 (ADR 0006): publish AI Korean text and AI TTS without native review',
  text: 'AI-drafted, catalog/foundation-drafts.ts',
  audio: `AI TTS via OpenRouter; Slow Clips derived with ffmpeg atempo=${SLOW_TEMPO}`,
  nativeReview: 'none',
} as const

/** Checks the staged Clips against the provenance and the current drafts. Returns problems; never calls out. */
export function verify(paths: Paths = defaultPaths): string[] {
  const jobs = plan()
  if (!existsSync(paths.provenance)) return [paths.provenance + ' missing']
  const provenance: Provenance = JSON.parse(readFileSync(paths.provenance, 'utf8'))
  const problems: string[] = []
  for (const [k, v] of Object.entries(PROVENANCE_HEADER)) {
    if (provenance[k as keyof typeof PROVENANCE_HEADER] !== v) problems.push(`provenance ${k} differs`)
  }
  const keys = jobs.map(j => `${j.voice}/${j.id}`)
  if (Object.keys(provenance.clips).toSorted().join() !== keys.toSorted().join()) problems.push('provenance covers different Clips')
  for (const job of jobs) {
    const entry = provenance.clips[`${job.voice}/${job.id}`]
    const [normal, slow] = [job.normal, job.slow].map(p => join(paths.publicDir, p))
    if (!entry) continue
    if (entry.input !== job.input) problems.push(`${job.voice}/${job.id} was generated from ${JSON.stringify(entry.input)}`)
    if (entry.model !== job.model || entry.voice !== job.voiceId || entry.slowTempo !== SLOW_TEMPO) {
      problems.push(`${job.voice}/${job.id} used another model, voice or tempo`)
    }
    const pair = checkPair(normal, slow)
    problems.push(...pair)
    if (pair.some(p => p.endsWith('missing'))) continue
    if (entry.normal !== sha256(readFileSync(normal))) problems.push(normal + ' differs from its provenance')
    if (entry.slow !== sha256(readFileSync(slow))) problems.push(slow + ' differs from its provenance')
  }
  return problems
}

function dryRun() {
  const jobs = plan()
  const outputs = jobs.flatMap(j => [j.normal, j.slow])
  const present = outputs.filter(p => existsSync(join(defaultPaths.publicDir, p)))
  for (const job of jobs) console.log(`${job.voice.padEnd(6)} ${job.id.padEnd(20)} ${JSON.stringify(requestBody(job))}`)
  console.log(`\nDry run: ${jobs.length} requests to ${SPEECH_ENDPOINT} (cap ${MAX_CALLS} including retries), `
    + `${new Set(jobs.map(j => j.id)).size} lines × ${VOICES.length} Voices.`)
  console.log(`${outputs.length} Clips (${jobs.length} Normal from the service, ${jobs.length} Slow at ${SLOW_TEMPO}× via ffmpeg). `
    + `${present.length} already in public/. Work dir ${defaultPaths.cacheDir}; provenance ${defaultPaths.provenance}.`)
  console.log('No request was sent and no key was read.')
  if (present.length) process.exitCode = 1
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  if (process.argv.includes('--generate')) {
    await generate({ key: process.env.OPENROUTER_KEY ?? process.env.OPENROUTER_API_KEY ?? '' })
  } else if (process.argv.includes('--verify')) {
    const problems = verify()
    for (const p of problems) console.log('  ' + p)
    if (problems.length) {
      console.log(`${problems.length} problems`)
      process.exit(1)
    }
    const { recordings, revision } = await import('./foundation-review.ts')
    const files = recordings()
    console.log(`${files.length} Start Here Clips match their provenance and pass the audio checks.`)
    console.log(`Publication revision: ${revision(files)}`)
    console.log('Record it as `publication` in scripts/foundation-review.ts to publish the lessons.')
  } else {
    dryRun()
  }
}
