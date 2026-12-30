import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  allPublished, checkClips, checkCoverage, checkLesson, lessonIds, referenceOnly, renderCoverage, renderLesson, routesOf,
  type Coverage,
} from '../../scripts/lesson-map.ts'
import { present, type LessonMap } from './lesson.ts'

// R01C. The maps are data; the app imports the first lesson (R02). The Markdown copies are written once and then compared.
const read = <T>(file: string): T => JSON.parse(readFileSync(`catalog/path/${file}`, 'utf8')) as T
const lesson = read<LessonMap>('first-lesson.json')
const coverage = read<Coverage>('coverage.json')

describe('the first-lesson map', () => {
  it('has six valid form-and-mode combinations of eight checks', async () => {
    expect(checkLesson(lesson)).toEqual([])
    const combinations = lesson.forms.flatMap((f) => (['sound', 'silent'] as const).map((m) => f.checks.map((c) => present(lesson, c, m))))
    expect(combinations.map((c) => c.length)).toEqual([8, 8, 8, 8, 8, 8])
    await expect(renderLesson(lesson)).toMatchFileSnapshot('../../catalog/path/first-lesson.md')
  })

  // Each rule must be able to fail.
  const broken: [string, string, (m: LessonMap) => void][] = [
    ['a missing check', 'not eight', (m) => m.forms[1].checks.pop()],
    ['a repeated slot', 'every slot once', (m) => { m.forms[0].checks[0].slot = 'use-hello' }],
    ['two right options', 'four different options', (m) => { m.forms[0].checks[0].options[0] = 'hello' }],
    ['no right option', 'exactly one right option', (m) => { m.forms[0].checks[0].options[1] = 'its-okay' }],
    ['a Heard option', 'Heard', (m) => { m.slots['use-hello'].pool![0] = 'welcome-heard' }],
    ['a withheld option', 'withheld', (m) => { m.slots['recall-request'].pool![0] = 'help' }],
    ['a shared Illustration', 'Illustration', (m) => { m.slots['recall-thanks'].pool![0] = 'thank-you-2' }],
    ['a wrong option that is also right', 'also right', (m) => { m.slots['recall-request'].pool![0] = 'excuse-me-attention' }],
    ['an omitted option', 'published course', (m) => { m.slots['use-thanks'].pool![0] = 'good' }],
    ['an unapproved option', 'not an approved', (m) => { m.forms[0].checks[7].options[1] = 'sorry' }],
    ['a reused scene', 'same scene', (m) => { m.forms[1].checks[6].scene = m.forms[0].checks[6].scene }],
    ['a scene that hints', 'gives the answer away', (m) => { m.forms[0].checks[3].scene = 'Someone greets you in the lift.' }],
    ['the answer in a prompt', 'contains the answer', (m) => { m.forms[0].checks[7].ask = 'How do you say gam-sa-ham-ni-da?' }],
    ['the same answer twice in a row', 'previous feedback', (m) => { const c = m.forms[0].checks; [c[4], c[5]] = [c[5], c[4]]; [c[3], c[4]] = [c[4], c[3]] }],
    ['a leak through feedback', 'next answer', (m) => { m.teach[0].why = 'Not the same as Thank you.' }],
    ['a leaking play button', 'play button', (m) => { m.labels.play = 'Play Hello' }],
    ['a translated option name', 'translates it', (m) => { m.labels.korean = '{romanization}, {english}' }],
    ['answers in one position', 'evenly', (m) => { const o = m.forms[0].checks[0].options; [o[0], o[1]] = [o[1], o[0]] }],
    ['an untaught answer', 'not taught', (m) => { m.slots['use-hello'].target = 'sorry' }],
    ['an unpublished teaching label', 'Start Here', (m) => { m.teach[0].publishedLabel = 'Wave' }],
    ['a claim of equal difficulty', 'human evidence', (m) => { m.equalDifficulty = 'proven' }],
  ]
  it.each(broken)('rejects %s', (_, message, change) => {
    const copy = structuredClone(lesson)
    change(copy)
    expect(checkLesson(copy).join('\n')).toContain(message)
  })
})

describe('Clips', () => {
  it('match the publication records in both Voices and both speeds, and keep their pinned bytes', async () => {
    const results = lessonIds(lesson).map((id) => checkClips(id))
    expect(results.flatMap((r) => r.problems)).toEqual([])
    const hashes = results.flatMap((r) => r.hashes)
    expect(hashes).toHaveLength(lessonIds(lesson).length * 4)
    await expect(hashes.map((h) => `${h.sha256}  public/${h.path}`).join('\n') + '\n').toMatchFileSnapshot('../../catalog/path/first-lesson.sha256')
  })

  it('are complete for all published content the coverage relies on', () => {
    expect(allPublished.flatMap((id) => checkClips(id).problems)).toEqual([])
  })

  it('are rejected when missing, swapped or changed', () => {
    const file = (path: string) => readFileSync(path)
    expect(checkClips('hello', () => undefined).problems).toHaveLength(4)
    expect(checkClips('hello', (p) => file(p.replace('.slow', ''))).problems.join()).toContain('same file')
    expect(checkClips('hello', (p) => file(p.includes('.slow') ? p.replace('.slow', '') : p.replace('.mp3', '.slow.mp3'))).problems.join()).toContain('times Normal')
    expect(checkClips('sino-11', (p) => file(p.replace('sino-11', 'sino-12'))).problems.join()).toContain('provenance')
  })
})

describe('the travel-core coverage', () => {
  it('uses only published, reachable content for all twelve outcomes and records the gaps', async () => {
    expect(checkCoverage(coverage)).toEqual([])
    for (const id of referenceOnly(coverage)) expect(routesOf(id), id).not.toEqual([])
    await expect(renderCoverage(coverage)).toMatchFileSnapshot('../../catalog/path/coverage.md')
  })

  it('rejects withheld, omitted and unknown content', () => {
    const copy = structuredClone(coverage)
    copy.outcomes[0].required.push('allergy', 'keep-up-good-work', 'no-such-line')
    copy.outcomes[1].conversations.push('pharmacy')
    copy.outcomes[2].needs = ['hotel']
    const found = checkCoverage(copy).join('\n')
    for (const message of ['needs hotel, which does not come first','allergy is withheld', 'keep-up-good-work is not published', 'unknown Expression no-such-line', 'pharmacy is not a public']) expect(found).toContain(message)
  })
})
