// Ticket 12: the private French pilot pack (packs-src/fr/). Two very different outputs come from the same draft text:
//
// - The test fixture `fr-test` ("French draft · test tones"): the real draft text with generated tones in place of
//   audio, written only into the local browser-test build (npm run test:french:browser). It exists to prove install,
//   offline switching, the mini-lesson, the Conversation and shared Stats. It is never the French pack: another id,
//   a name that says it plays tones, and the real pack below never accepts its files.
// - The real pack `fr`: written only when every Clip is a real recording with provenance, passes the audio checks,
//   and the owner's approval in packs-src/fr/approval.ts pins this exact text and these exact Clips. Today none of
//   that exists, so it refuses, and so does the private build that would list it (LINGO_PRIVATE_PACKS=fr).
//
//   node scripts/french-pack.ts --check            validate the draft; print what blocks the real pack (no network)
//   node scripts/french-pack.ts --plan             the recording plan for the existing TTS pipeline (dry run only)
//   node scripts/french-pack.ts --packet           write the review packet's recording table (.scratch/…)
//   node scripts/french-pack.ts --fixture <out>    write the test fixture into a local test build
//   node scripts/french-pack.ts <out>              write the real pack; fails closed until it is approved
//
// Nothing here sends a request, reads a key or generates audio.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { approval as recordedApproval, type FrenchApproval } from '../packs-src/fr/approval.ts'
import { draftStatus, frenchDraft, reviewQuestions } from '../packs-src/fr/draft.ts'
import { VOICES, type Voice } from '../src/audio/voices.ts'
import type { PackContent, PackDescriptor, PackManifest } from '../src/packs/types.ts'
import { clipPaths, validatePack } from '../src/packs/validate.ts'
import { labClip, sha256 } from './lab-pack.ts'
import { SLOW_TEMPO, SPEECH_ENDPOINT } from './voice-sources.ts'

// ── The test fixture ────────────────────────────────────────────────────────────────────────────────────────────────

export const FIXTURE_ID = 'fr-test'
export const FIXTURE_VERSION = '1'
export const FIXTURE_NAME = 'French draft · test tones'

/** How the browser-test build lists the fixture (LINGO_PRIVATE_PACKS=fr-test). */
export const fixtureDescriptor: PackDescriptor = { id: FIXTURE_ID, name: FIXTURE_NAME, manifest: `packs/${FIXTURE_ID}/manifest.json` }

export const fixtureContent: PackContent = {
  ...structuredClone(frenchDraft),
  id: FIXTURE_ID,
  version: FIXTURE_VERSION,
  name: FIXTURE_NAME,
  // Tones, never French speech: a WAV a real French pack never ships.
  clipExtension: 'wav',
}

/** Every fixture file by path under packs/fr-test/<version>/: the draft text, and a distinct tone per Clip. */
export function fixtureFiles(content: PackContent = fixtureContent): Map<string, Buffer> {
  const files = new Map<string, Buffer>([['content.json', Buffer.from(JSON.stringify(content))]])
  for (const e of content.expressions) {
    for (const voice of VOICES) {
      files.set(`audio/${voice}/${e.id}.wav`, labClip(`${FIXTURE_ID}:${e.id}`, voice, false))
      files.set(`audio/${voice}/${e.id}.slow.wav`, labClip(`${FIXTURE_ID}:${e.id}`, voice, true))
    }
  }
  return files
}

export const manifestOf = (content: PackContent, files: Map<string, Buffer>): PackManifest => ({
  id: content.id,
  version: content.version,
  files: [...files].map(([path, b]) => ({ path, bytes: b.length, sha256: sha256(b) })),
})

function writePack(outDir: string, content: PackContent, files: Map<string, Buffer>) {
  const problems = validatePack(content, manifestOf(content, files))
  if (problems.length) throw new Error(`${content.id} failed its checks:\n${problems.join('\n')}`)
  const root = join(outDir, 'packs', content.id)
  for (const [path, b] of files) {
    const target = join(root, content.version, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, b)
  }
  writeFileSync(join(root, 'manifest.json'), JSON.stringify(manifestOf(content, files)))
  return { root, files: files.size }
}

export const writeFixture = (outDir: string) => writePack(outDir, fixtureContent, fixtureFiles())

// ── The draft text ──────────────────────────────────────────────────────────────────────────────────────────────────

/** What a voice is given: the shown text, with the typographic no-break space as a plain one. */
export const spokenText = (text: string) => text.replace(/ /g, ' ')

// Letters (accents included), spaces, apostrophes, hyphens and sentence punctuation. Digits or symbols such as € would
// leave the reading to the voice.
const FRENCH_LINE = /^[A-Za-zÀ-ÖØ-öø-ÿŒœ' -]+(?:[,.] ?[A-Za-zÀ-ÖØ-öø-ÿŒœ' -]+)*[.?!]?$/
// Informal second person: the pilot speaks only in the polite vous register.
const INFORMAL = /(^|[\s'’,])(tu|toi|ton|ta|tes|te|t')(?=[\s.,?!]|$)|(^|\s)t'/i

/** Problems with the draft text itself: register, what a voice can read, and the pack checks. Empty means valid. */
export function checkDraft(): string[] {
  const problems = validatePack(fixtureContent, manifestOf(fixtureContent, fixtureFiles()))
  for (const e of frenchDraft.expressions) {
    const spoken = spokenText(e.text)
    if (!FRENCH_LINE.test(spoken)) problems.push(`${e.id}: not plain French text for a voice: ${JSON.stringify(spoken)}`)
    if (INFORMAL.test(spoken)) problems.push(`${e.id}: informal tu register: ${JSON.stringify(spoken)}`)
    if (/ [?!]/.test(e.text)) problems.push(`${e.id}: use a no-break space before ? or !`)
  }
  return problems
}

// ── The recording plan (existing TTS pipeline, dry run only) ───────────────────────────────────────────────────────

/**
 * The two French Voices. Unchosen: the owner picks them after a voice test, as for Korean (scripts/voice-test.ts,
 * scripts/voice-sources.ts). Until both are set, no French Clip can be planned for generation.
 */
export const FRENCH_VOICES: Record<Voice, { model: string; voice: string } | undefined> = { female: undefined, male: undefined }

export type RecordingJob = { id: string; voice: Voice; input: string; model?: string; voiceId?: string; normal: string; slow: string }

/** One job per Expression and Voice: a Normal Clip from the voice, then a Slow Clip at 0.75× via ffmpeg, as for Korean. */
export function recordingPlan(): RecordingJob[] {
  return frenchDraft.expressions.flatMap((e) =>
    VOICES.map((voice) => ({
      id: e.id,
      voice,
      input: spokenText(e.text),
      ...(FRENCH_VOICES[voice] ? { model: FRENCH_VOICES[voice]!.model, voiceId: FRENCH_VOICES[voice]!.voice } : {}),
      normal: `audio/${voice}/${e.id}.mp3`,
      slow: `audio/${voice}/${e.id}.slow.mp3`,
    })),
  )
}

// ── The real pack ───────────────────────────────────────────────────────────────────────────────────────────────────

export const FRENCH_ID = 'fr'
export const FRENCH_NAME = 'French (pilot)'
export const SOURCE = 'packs-src/fr'

/** One real Clip's record: where it came from and exactly which bytes were approved. */
export type ClipProvenance = {
  source: 'AI TTS' | 'human recording'
  /** For AI TTS: the model and voice that read it. */
  model?: string
  voice?: string
  /** The exact text read aloud. */
  input: string
  slowTempo: number
  normal: string
  slow: string
}
export type FrenchProvenance = { clips: Record<string, ClipProvenance> }

type Real = { root: string; approval: FrenchApproval | undefined; audioCheck?: (normal: string, slow: string) => string[] }

const sourceClip = (root: string, path: string) => join(root, SOURCE, path)

/** Every Clip the real pack needs, under packs-src/fr/. */
export const realClipPaths = () => frenchDraft.expressions.flatMap((e) => clipPaths(e.id, 'mp3'))

/** Pins the exact draft text and the exact Clips an approval covers. */
export function frenchRevision(clips: { path: string; sha256: string }[]) {
  return sha256(Buffer.from(JSON.stringify([frenchDraft, clips])))
}

export interface FrenchStatus {
  /** Why the real pack can't be written. Empty: it can. */
  blockers: string[]
  clipsPresent: number
  clipsNeeded: number
  /** Set once every Clip is present: what an approval must record. */
  revision?: string
}

/** Everything standing between the draft and a real French pack. Never calls out. */
export function frenchStatus({ root = '.', approval = recordedApproval, audioCheck }: Partial<Real> = {}): FrenchStatus {
  const blockers = checkDraft().map((p) => `draft: ${p}`)
  const needed = realClipPaths()
  const present = needed.filter((p) => existsSync(sourceClip(root, p)))
  if (present.length < needed.length) {
    blockers.push(`audio: ${needed.length - present.length} of ${needed.length} real Clips missing under ${SOURCE}/audio/ (first: ${needed.find((p) => !present.includes(p))})`)
  }
  const provenancePath = join(root, SOURCE, 'audio-provenance.json')
  const provenance: FrenchProvenance | undefined = existsSync(provenancePath) ? JSON.parse(readFileSync(provenancePath, 'utf8')) : undefined
  if (!provenance) blockers.push(`audio: no provenance (${SOURCE}/audio-provenance.json)`)
  let revision: string | undefined
  if (present.length === needed.length) {
    const clips = needed.map((path) => ({ path, sha256: sha256(readFileSync(sourceClip(root, path))) }))
    revision = frenchRevision(clips)
    const hashes = new Map(clips.map((c) => [c.path, c.sha256]))
    for (const e of frenchDraft.expressions) {
      for (const voice of VOICES) {
        const normal = `audio/${voice}/${e.id}.mp3`
        const slow = `audio/${voice}/${e.id}.slow.mp3`
        for (const p of [normal, slow]) if (statSync(sourceClip(root, p)).size <= 1000) blockers.push(`audio: ${p} is empty or truncated`)
        const entry = provenance?.clips[`${voice}/${e.id}`]
        if (provenance && !entry) blockers.push(`audio: ${voice}/${e.id} has no provenance`)
        if (entry) {
          if (entry.input !== spokenText(e.text)) blockers.push(`audio: ${voice}/${e.id} was read from ${JSON.stringify(entry.input)}, not the current text`)
          if (entry.slowTempo !== SLOW_TEMPO) blockers.push(`audio: ${voice}/${e.id} Slow Clip is not at ${SLOW_TEMPO}×`)
          if (entry.source === 'AI TTS' && !(entry.model && entry.voice)) blockers.push(`audio: ${voice}/${e.id} names no TTS model and voice`)
          if (entry.normal !== hashes.get(normal) || entry.slow !== hashes.get(slow)) blockers.push(`audio: ${voice}/${e.id} differs from its provenance`)
        }
        if (audioCheck) blockers.push(...audioCheck(sourceClip(root, normal), sourceClip(root, slow)).map((p) => `audio: ${p}`))
      }
    }
  }
  blockers.push(...approvalProblems(approval, revision))
  return { blockers, clipsPresent: present.length, clipsNeeded: needed.length, ...(revision ? { revision } : {}) }
}

/** An approval is valid only if it is complete, honest about who reviewed what, and pins this text and these Clips. */
export function approvalProblems(a: FrenchApproval | undefined, revision: string | undefined): string[] {
  if (!a) return ['approval: no owner approval of the French text and audio (packs-src/fr/approval.ts)']
  const problems: string[] = []
  if (!a.owner?.trim()) problems.push('approval: names no owner')
  if (!/^\d{4}-\d{2}-\d{2}$/.test(a.date ?? '')) problems.push('approval: date must be YYYY-MM-DD')
  if (!/^fr(-[A-Z]{2})?$/.test(a.region?.split(' ')[0] ?? '')) problems.push('approval: names no French region (e.g. fr-FR)')
  if (a.register !== 'vous') problems.push('approval: the pilot is in the vous register')
  if (a.text?.review === 'native' && !a.text.reviewer?.trim()) problems.push('approval: claims a native review without naming the reviewer')
  if (a.text?.review !== 'native' && a.text?.review !== 'owner-accepted-without-native-review') problems.push('approval: says nothing about how the text was checked')
  if (!a.audio?.listenedBy?.trim()) problems.push('approval: nobody is recorded as having listened to every Clip')
  if (!revision) problems.push('approval: cannot pin the Clips until every one is present')
  else if (a.revision !== revision) problems.push('approval: records another revision of the text or Clips; review the changes and record the new one')
  return problems
}

/** The descriptor the private French build lists. Throws, listing every blocker, until the real pack can exist. */
export function realFrenchDescriptor(real: Partial<Real> = {}): PackDescriptor {
  const { blockers } = frenchStatus(real)
  if (blockers.length) throw new Error(`The French pilot pack is not approved, so no build may list it:\n  ${blockers.join('\n  ')}`)
  return { id: FRENCH_ID, name: FRENCH_NAME, manifest: `packs/${FRENCH_ID}/manifest.json` }
}

/** Writes the real French pack from packs-src/fr/. Fails closed, writing nothing, until every blocker is gone. */
export function writeRealFrenchPack(outDir: string, real: Partial<Real> = {}) {
  const root = real.root ?? '.'
  const status = frenchStatus(real)
  if (status.blockers.length) throw new Error(`Refusing to write the French pack:\n  ${status.blockers.join('\n  ')}`)
  const content: PackContent = { ...structuredClone(frenchDraft), id: FRENCH_ID, version: status.revision!.slice(0, 12), name: FRENCH_NAME }
  const files = new Map<string, Buffer>([['content.json', Buffer.from(JSON.stringify(content))]])
  for (const path of realClipPaths()) files.set(path, readFileSync(sourceClip(root, path)))
  return writePack(outDir, content, files)
}

// ── The review packet ───────────────────────────────────────────────────────────────────────────────────────────────

/** Where each Expression is used: the mini-lesson, the Conversation, lookup. */
function usage(id: string) {
  const lesson = frenchDraft.lessons![0]
  const where: string[] = []
  const example = lesson.examples.find((e) => e.id === id)
  if (example) where.push(`Lesson: ${example.label}`)
  const group = lesson.groups.find((g) => g.ids.includes(id))
  if (group) where.push(`Lesson: ${group.title}`)
  const turns = Object.entries(frenchDraft.conversations[0].turns).filter(([, t]) =>
    (t.kind === 'line' || t.kind === 'catch') ? t.expressionId === id
      : t.kind === 'reply' ? t.accepted.some((a) => a.expressionId === id) || (t.distractors ?? []).includes(id) : false)
  if (turns.length) where.push(`Conversation: ${turns.map(([k]) => k).join(', ')}`)
  if (frenchDraft.quickPhrases.includes(id)) where.push('Quick Phrases')
  return where.join(' · ') || 'Lookup only'
}

export function recordingTable(koreanIds: ReadonlySet<string>): string {
  const rows = [['Status', 'ID', 'Role', 'English', 'French (shown)', 'Spoken input', 'Used in', 'Korean id shared',
    'Female normal', 'Female slow', 'Male normal', 'Male slow', 'Check', 'Text source', 'Audio', 'Native review']]
  for (const e of frenchDraft.expressions) {
    rows.push(['AI draft · unreviewed', e.id, e.heard ? 'Listen only' : 'Say / show', e.english, e.text.replace(/ /g, ' '),
      spokenText(e.text), usage(e.id), koreanIds.has(e.id) ? 'yes' : 'no', ...clipPaths(e.id, 'mp3').map((p) => `${SOURCE}/${p}`),
      reviewQuestions[e.id] ?? '', draftStatus.text, 'None yet', 'None'])
  }
  return rows.map((row) => row.map((cell) => '"' + cell.replaceAll('"', '""') + '"').join(',')).join('\n') + '\n'
}

export const PACKET = '.scratch/lingo-lite-travel-essentials/french-pilot-recordings.csv'

// ── CLI ─────────────────────────────────────────────────────────────────────────────────────────────────────────────

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2)
  if (args[0] === '--check') {
    const draft = checkDraft()
    for (const p of draft) console.log('  ' + p)
    const { checkPair } = await import('./foundation-audio.ts')
    const status = frenchStatus({ audioCheck: checkPair })
    const lesson = frenchDraft.lessons!.length
    console.log(`French draft: ${frenchDraft.expressions.length} Expressions (${frenchDraft.expressions.filter((e) => e.heard).length} Heard), `
      + `${lesson} mini-lesson, ${frenchDraft.conversations.length} Conversation, ${status.clipsNeeded} Clips needed. ${draft.length ? `${draft.length} problems.` : 'Draft checks passed.'}`)
    console.log(`Real French pack: ${status.blockers.length ? 'blocked' : 'ready to write'} (${status.clipsPresent} of ${status.clipsNeeded} Clips present).`)
    for (const b of status.blockers.filter((b) => !b.startsWith('draft:'))) console.log('  ' + b)
    if (status.revision) console.log(`Revision to approve: ${status.revision}`)
    process.exit(draft.length ? 1 : 0)
  } else if (args[0] === '--plan') {
    const jobs = recordingPlan()
    for (const j of jobs) console.log(`${j.voice.padEnd(6)} ${j.id.padEnd(26)} ${JSON.stringify(j.input)}`)
    const unchosen = VOICES.filter((v) => !FRENCH_VOICES[v])
    console.log(`\nDry run: ${jobs.length} Normal Clips to ${SPEECH_ENDPOINT} (${frenchDraft.expressions.length} lines × ${VOICES.length} Voices), `
      + `${jobs.length} Slow Clips at ${SLOW_TEMPO}× via ffmpeg, ${jobs.length * 2} Clips in all, into ${SOURCE}/audio/.`)
    console.log(unchosen.length ? `French Voices not chosen yet: ${unchosen.join(', ')}. Nothing can be generated.` : 'Voices chosen.')
    console.log('No request was sent, no key was read and no audio was written.')
  } else if (args[0] === '--packet') {
    const { expressionById } = await import('../src/catalog/index.ts')
    writeFileSync(PACKET, recordingTable(new Set(expressionById.keys())))
    console.log(`Wrote ${PACKET} (${frenchDraft.expressions.length} lines).`)
  } else if (args[0] === '--fixture' && args[1]) {
    const { root, files } = writeFixture(args[1])
    console.log(`French test fixture (tones, not French audio): ${files} files in ${root}`)
  } else if (args[0] && !args[0].startsWith('--')) {
    const { checkPair } = await import('./foundation-audio.ts')
    const { root, files } = writeRealFrenchPack(args[0], { audioCheck: checkPair })
    console.log(`French pilot pack: ${files} files in ${root}`)
  } else {
    throw new Error('Usage: node scripts/french-pack.ts --check | --plan | --packet | --fixture <outDir> | <outDir>')
  }
}
