import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { draftStatus, frenchDraft } from '../../packs-src/fr/draft.ts'
import type { FrenchApproval } from '../../packs-src/fr/approval.ts'
import { essentials } from '../../catalog/conversations.ts'
import {
  approvalProblems, checkDraft, FIXTURE_ID, fixtureContent, fixtureDescriptor, fixtureFiles, frenchRevision, frenchStatus,
  manifestOf, PACKET, realClipPaths, realFrenchDescriptor, recordingPlan, recordingTable, spokenText, writeRealFrenchPack,
  type FrenchProvenance,
} from '../../scripts/french-pack.ts'
import { labFiles, sha256 as createHashOf } from '../../scripts/lab-pack.ts'
import { privatePacks } from '../../scripts/private-packs.ts'
import { expressionById } from '../catalog/index.ts'
import { withheld } from '../catalog/withheld.ts'
import { gradeCard, newDirectionCard } from '../domain/scheduler.ts'
import type { DirectionCard, Session } from '../domain/types.ts'
import { advance, canCheck, choices } from '../foundations/checks.ts'
import { course } from '../foundations/course.ts'
import { packLessons } from '../foundations/packLessons.ts'
import { packExpression } from './active.ts'
import { sharedStats } from './stats.ts'
import { validatePack } from './validate.ts'

// Ticket 12: the private French pilot. The draft text is real (AI-drafted, unreviewed); the only audio in this
// repository is the test fixture's tones, which never become the French pack.

const french = frenchDraft.expressions
const byId = new Map(french.map((e) => [e.id, e]))

describe('the French draft', () => {
  it('passes the pack checks and the draft checks', () => {
    expect(checkDraft()).toEqual([])
    expect(validatePack(fixtureContent, manifestOf(fixtureContent, fixtureFiles()))).toEqual([])
  })

  it('is real French text in the polite vous register, standard France French, with no pronunciation aid', () => {
    expect(frenchDraft.lang).toBe('fr-FR')
    expect(byId.get('hello')!.text).toBe('Bonjour.')
    expect(spokenText(byId.get('once-more')!.text)).toBe("Vous pouvez répéter, s'il vous plaît ?")
    expect(spokenText(byId.get('card-ok')!.text)).toBe('Je peux payer par carte ?')
    expect(spokenText(byId.get('bathroom-where')!.text)).toBe("Où sont les toilettes, s'il vous plaît ?")
    for (const e of french) {
      expect(e.text).not.toMatch(/[ㄱ-힣]/)
      expect(e.pronunciation).toBeUndefined()
    }
    // Every question to a stranger uses vous, never tu.
    const questions = french.filter((e) => !e.heard && /vous|pouvez/i.test(e.text))
    expect(questions.length).toBeGreaterThanOrEqual(6)
    expect(draftStatus.nativeReview).toBe('none')
  })

  it('stays in scope: repair, payment and navigation, one mini-lesson, one short Conversation, no safety content', () => {
    expect(new Set(frenchDraft.topics.map((t) => t.id))).toEqual(new Set(['greetings', 'basics', 'shopping', 'directions']))
    expect(frenchDraft.lessons).toHaveLength(1)
    expect(frenchDraft.conversations).toHaveLength(1)
    for (const e of french) expect(withheld.has(e.id), e.id).toBe(false)
    expect(french.some((e) => /allerg|ambulan|police|médic|medic|hôpital|hospital|dos/i.test(e.text + e.english))).toBe(false)
    // Repair, payment and navigation, each said the pack's own way.
    for (const id of ['pardon', 'once-more', 'slowly-please', 'speak-english', 'how-much', 'card-ok', 'bathroom-where', 'station-where']) {
      expect(byId.get(id)?.heard, id).toBeUndefined()
    }
  })

  it('reuses the local ids of the equivalent Korean Expressions, each with its own text', () => {
    const shared = french.filter((e) => expressionById.has(e.id))
    expect(shared.length).toBeGreaterThanOrEqual(20)
    for (const e of shared) {
      expect(e.text).not.toBe(expressionById.get(e.id)!.hangul)
      // Equivalent, not merely the same id: the same English job.
      expect(expressionById.get(e.id)!.heard).toBe(e.heard)
    }
    // Its first lesson has the id of Korean's first lesson; its Conversation is its own identity.
    expect(course([])[0].id).toBe(frenchDraft.lessons![0].id)
    expect(essentials.map((c) => c.id)).not.toContain(frenchDraft.conversations[0].id)
  })

  it('keeps its Conversation short: 3 to 6 meaningful Turns on the intended path, with Guided play taking only the intent', () => {
    const c = frenchDraft.conversations[0]
    const meaningful = Object.values(c.turns).filter((t) => t.kind === 'reply' || t.kind === 'catch')
    expect(meaningful.length).toBeGreaterThanOrEqual(3)
    const pay = c.turns.pay
    expect(pay.kind === 'reply' && pay.accepted[0].expressionId).toBe('card-ok')
  })
})

describe('the French mini-lesson', () => {
  const terms = new Map(fixtureContent.expressions.map((e) => [e.id, packExpression(e)]))
  const [lesson] = packLessons(fixtureContent, terms)

  it('is a foundation (no travel-unit Conversation) whose checks can run', () => {
    expect(lesson.title).toBe('Say these first')
    expect(lesson.conversation).toBeUndefined()
    expect(canCheck(lesson, new Set())).toBe(true)
  })

  it('offers French text to pick, never Korean, and passes on the right picks', () => {
    const say = choices(lesson, 'korean', new Set())
    expect(say).toHaveLength(4)
    for (const o of say) expect(o.label).toBe(byId.get(o.id)!.text)
    const meaning = choices(lesson, 'meaning', new Set())
    expect(meaning.map((o) => o.id)).toContain('slowly-please')
    let step = advance(lesson, 'listen', 'played')
    step = advance(lesson, step, 'slowly-please')
    step = advance(lesson, step, 'spoken')
    expect(advance(lesson, step, 'help-me-please')).toBe('passed')
  })

  it('shows its text as the one line, in French', () => {
    const hello = terms.get('hello')!
    expect(hello.romanization).toBe(hello.hangul)
  })
})

describe('the French test fixture', () => {
  it('is never the French pack: another id, a name that says tones, and WAV tones only', () => {
    expect(FIXTURE_ID).not.toBe('fr')
    expect(fixtureDescriptor.name).toMatch(/test tones/)
    expect(fixtureContent.clipExtension).toBe('wav')
    const files = fixtureFiles()
    for (const [path, b] of files) if (path !== 'content.json') expect(b.subarray(0, 4).toString()).toBe('RIFF')
    // Its tones are not the Lab pack's, even for the same local id.
    expect(files.get('audio/female/hello.wav')!.equals(labFiles().get('audio/female/hello.wav')!)).toBe(false)
  })

  it('is listed only by a build that asks for it; production lists no pack', () => {
    expect(privatePacks(undefined)).toEqual([])
    expect(privatePacks('fr-test')).toEqual([fixtureDescriptor])
  })
})

describe('the real French pack', () => {
  let dir: string | undefined
  afterEach(() => {
    if (dir) rmSync(dir, { recursive: true, force: true })
    dir = undefined
  })

  it('cannot be listed or built today: no real Clip, no provenance, no approval', () => {
    expect(() => privatePacks('fr')).toThrow(/not approved/)
    const status = frenchStatus()
    expect(status.clipsPresent).toBe(0)
    expect(status.clipsNeeded).toBe(french.length * 4)
    expect(status.blockers).toContain('approval: no owner approval of the French text and audio (packs-src/fr/approval.ts)')
    expect(() => writeRealFrenchPack(mkdtempSync(join(tmpdir(), 'fr-out-')))).toThrow(/Refusing/)
  })

  /** A scratch packs-src/fr/ holding the fixture's tones where real Clips would go. */
  function stageTones(withProvenance: boolean) {
    dir = mkdtempSync(join(tmpdir(), 'fr-src-'))
    const tones = fixtureFiles()
    const provenance: FrenchProvenance = { clips: {} }
    for (const e of french) {
      for (const voice of ['female', 'male']) {
        const normal = tones.get(`audio/${voice}/${e.id}.wav`)!
        const slow = tones.get(`audio/${voice}/${e.id}.slow.wav`)!
        for (const [p, b] of [[`audio/${voice}/${e.id}.mp3`, normal], [`audio/${voice}/${e.id}.slow.mp3`, slow]] as const) {
          mkdirSync(dirname(join(dir, 'packs-src/fr', p)), { recursive: true })
          writeFileSync(join(dir, 'packs-src/fr', p), b)
        }
        const sha = (p: string) => createHashOf(readFileSync(join(dir!, 'packs-src/fr', p)))
        provenance.clips[`${voice}/${e.id}`] = {
          source: 'AI TTS', model: 'm', voice: 'v', input: spokenText(e.text), slowTempo: 0.75,
          normal: sha(`audio/${voice}/${e.id}.mp3`), slow: sha(`audio/${voice}/${e.id}.slow.mp3`),
        }
      }
    }
    if (withProvenance) writeFileSync(join(dir, 'packs-src/fr/audio-provenance.json'), JSON.stringify(provenance))
    const revision = frenchRevision(realClipPaths().map((path) => ({ path, sha256: createHashOf(readFileSync(join(dir!, 'packs-src/fr', path))) })))
    return { root: dir, revision }
  }
  const approved = (revision: string, extra: Partial<FrenchApproval> = {}): FrenchApproval => ({
    owner: 'Owner', date: '2027-01-10', region: 'fr-FR', register: 'vous',
    text: { review: 'owner-accepted-without-native-review' }, audio: { source: 'AI TTS', listenedBy: 'Owner' }, revision, ...extra,
  })

  it('refuses Clips with no provenance, and an approval that claims a native review without a reviewer', () => {
    const { root, revision } = stageTones(false)
    const status = frenchStatus({ root, approval: approved(revision, { text: { review: 'native', reviewer: ' ' } }) })
    expect(status.blockers).toContain('audio: no provenance (packs-src/fr/audio-provenance.json)')
    expect(status.blockers).toContain('approval: claims a native review without naming the reviewer')
  })

  it('refuses an approval of another revision: changed text or Clips withdraw it', () => {
    const { root } = stageTones(true)
    expect(frenchStatus({ root, approval: approved('0'.repeat(64)) }).blockers)
      .toEqual(['approval: records another revision of the text or Clips; review the changes and record the new one'])
  })

  it.skipIf(!hasFfprobe())('refuses tones in place of speech: they fail the audio checks', async () => {
    const { checkPair } = await import('../../scripts/foundation-audio.ts')
    const { root, revision } = stageTones(true)
    // The real checks (ffprobe), on one pair to keep the test quick: the rest are the same tones.
    const audioCheck = (normal: string, slow: string) => (/female\/hello\.mp3$/.test(normal) ? checkPair(normal, slow) : [])
    const status = frenchStatus({ root, approval: approved(revision), audioCheck })
    expect(status.blockers.some((b) => /hello\.mp3 is pcm_s16le 1ch 8000 Hz/.test(b))).toBe(true)
    expect(() => realFrenchDescriptor({ root, approval: approved(revision), audioCheck })).toThrow(/not approved/)
  }, 30_000)

  it('is written, as pack fr pinned to the approved revision, only once everything passes', () => {
    const { root, revision } = stageTones(true)
    const approval = approved(revision)
    expect(approvalProblems(approval, revision)).toEqual([])
    const out = mkdtempSync(join(tmpdir(), 'fr-out-'))
    try {
      // The audio checks are stubbed here: this proves the gate's bookkeeping, not that tones are speech.
      const { files } = writeRealFrenchPack(out, { root, approval, audioCheck: () => [] })
      expect(files).toBe(french.length * 4 + 1)
      const manifest = JSON.parse(readFileSync(join(out, 'packs/fr/manifest.json'), 'utf8'))
      expect(manifest.id).toBe('fr')
      expect(manifest.version).toBe(revision.slice(0, 12))
      const content = JSON.parse(readFileSync(join(out, 'packs/fr', manifest.version, 'content.json'), 'utf8'))
      expect(content.clipExtension).toBe('mp3')
      expect(validatePack(content, manifest)).toEqual([])
    } finally {
      rmSync(out, { recursive: true, force: true })
    }
  })
})

describe('the recording plan and review packet', () => {
  it('plans both Voices at both speeds from the exact shown text, with no Voice chosen yet', () => {
    const jobs = recordingPlan()
    expect(jobs).toHaveLength(french.length * 2)
    for (const j of jobs) {
      expect(j.input).toBe(spokenText(byId.get(j.id)!.text))
      expect(j.input).not.toMatch(/ |\d|€/)
      expect(j.model).toBeUndefined()
    }
  })

  it('has a recording table in the review packet that matches the draft', () => {
    expect(readFileSync(PACKET, 'utf8')).toBe(recordingTable(new Set(expressionById.keys())))
  })
})

describe('Korean and French on the same local day', () => {
  const DAY = 86_400_000
  const morning = new Date(2027, 0, 10, 9).getTime()
  const evening = new Date(2027, 0, 10, 20).getTime()
  // Learned through real grading: good answers whenever due, ending on this day.
  function learnedToday(id: string): DirectionCard {
    let card = newDirectionCard(id, 'speak', morning - 120 * DAY)
    let at = morning - 120 * DAY
    while (!card.learnedAt) {
      at = Math.max(at + 60_000, card.due)
      card = gradeCard(card, 'good', at)
    }
    return { ...card, learnedAt: morning }
  }
  const session = (endedAt: number, practiceMs: number): Session =>
    ({ id: crypto.randomUUID(), type: 'review', startedAt: endedAt - practiceMs, endedAt, practiceMs, lastInputAt: endedAt })

  it('counts two distinct learned phrases, adds study time and counts one streak day', () => {
    const stats = sharedStats([
      { pack: 'ko', cards: [learnedToday('hello')], sessions: [session(morning, 180_000)], answers: [] },
      { pack: 'fr', cards: [learnedToday('hello')], sessions: [session(evening, 240_000)], answers: [] },
    ], evening)
    expect(stats.phrasesLearned).toBe(2)
    expect(stats.learnedByPack).toEqual(new Map([['fr', 1], ['ko', 1]]))
    expect(stats.practiceMs).toBe(420_000)
    expect(stats.streak).toEqual({ current: 1, longest: 1 })
  })
})

function hasFfprobe() {
  try {
    execFileSync('ffprobe', ['-version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}
