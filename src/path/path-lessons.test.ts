import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { checkClips, type Coverage } from '../../scripts/lesson-map.ts'
import { checkSyllabus, classify, renderCore, renderSlice, type Syllabus } from '../../scripts/path-check.ts'
import { expressionById } from '../catalog/index.ts'
import { learnable, learnCatalog } from '../catalog/inventory.ts'
import { heldForNativeReview } from '../catalog/withheld.ts'
import { checkPath } from './check.ts'
import { complete, koreanEdition, koreanPath } from './korean.ts'
import { asQuestion, EDITION, expression, phrasesIn, present, reviewCatalog, showable, type LessonMap } from './lesson.ts'
import { isReady, planLesson } from './plan.ts'

// R09. Every lesson after the first, held to the syllabus. A file is checked as soon as it exists, so one can be written
// at a time: npm test -- src/path/path-lessons.test.ts -t "<lesson id>".
const read = <T>(file: string): T => JSON.parse(readFileSync(`catalog/path/${file}`, 'utf8')) as T
const syllabus = read<Syllabus>('syllabus.json')
const coverage = read<Coverage>('coverage.json')
const files = readdirSync('catalog/path/lessons').filter((f) => f.endsWith('.json'))
const lessons = new Map(files.map((f) => [f.replace('.json', ''), complete(read(`lessons/${f}`))]))
const problems = checkSyllabus(syllabus, lessons)

describe('each lesson', () => {
  it.each(syllabus.lessons.filter((l) => lessons.has(l.id)).map((l) => l.id))('%s is valid in every form and mode', (id) => {
    expect(problems[id]).toEqual([])
  })
})

describe('the Korean path', () => {
  it('has every lesson of the edition in syllabus order', () => {
    expect([...lessons.keys()].sort()).toEqual(syllabus.lessons.map((l) => l.id).sort())
    expect(koreanPath.slice(1).map((l) => l.id)).toEqual(syllabus.lessons.map((l) => l.id))
    expect(koreanPath.slice(1)).toEqual(syllabus.lessons.map((l) => lessons.get(l.id)))
  })

  it('names the complete Korean edition', () => {
    expect(koreanPath).toHaveLength(29)
    expect(koreanEdition).toBe('1')
    expect(EDITION).toBe(koreanEdition)
  })

  it('passes the checks a downloaded pack must pass', () => {
    const expressions = [...showable].map((id) => { const e = expression(id); return { id, heard: e.heard, english: e.english } })
    expect(checkPath({ path: [...koreanPath], expressions } as unknown as Parameters<typeof checkPath>[0])).toEqual([])
  })

  it('can be shown in full, and plans every form', () => {
    for (const map of koreanPath) {
      expect(isReady(map, showable), map.id).toBe(true)
      for (const { id } of map.forms) expect(planLesson({ map, formId: id, now: 0 }).challenges).toHaveLength(map.forms[0].checks.length)
    }
  })

  it('never shows, plays or teaches a withheld phrase', () => {
    const used = koreanPath.flatMap((m) => [...m.teach.map((t) => t.expressionId), ...m.forms.flatMap((f) => f.checks.flatMap((c) => phrasesIn(asQuestion(m, c))))])
    expect(used.filter((id) => (heldForNativeReview as readonly string[]).includes(id))).toEqual([])
    expect(used.filter((id) => !showable.has(id))).toEqual([])
  })

  it('adds exactly the 21 extra taught phrases to path review eligibility', () => {
    const { reviewAdditions } = classify(coverage, syllabus)
    const actual = reviewCatalog.map((e) => e.id)
    expect(reviewAdditions.size).toBe(21)
    expect(actual).toHaveLength(learnCatalog.length + 21)
    expect(actual.slice(0, learnCatalog.length)).toEqual(learnCatalog.map((e) => e.id))
    expect(new Set(actual.filter((id) => !learnable.has(id)))).toEqual(reviewAdditions)
  })

  it('leaves Start Here lines out of the Catalog', () => {
    expect(expressionById.has('sino-11')).toBe(false)
    expect(expression('sino-11').hangul).toBe('십일')
  })
})

describe('the Korean travel core', () => {
  it('accounts for every required phrase', async () => {
    const c = classify(coverage, syllabus)
    expect(c.outside).toEqual([])
    expect([c.required.size, c.taught.size, c.built.size, c.reference.size]).toEqual([140, 83, 12, 45])
    await expect(renderCore(coverage, syllabus)).toMatchFileSnapshot('../../catalog/path/core.md')
  })

  it.each([...new Set(syllabus.lessons.map((l) => l.slice))])('%s can be read', async (slice) => {
    await expect(renderSlice(slice, syllabus.lessons.filter((l) => l.slice === slice), lessons)).toMatchFileSnapshot(`../../catalog/path/${slice}.md`)
  })

  it('plays only Clips that match their publication record, with their bytes pinned', async () => {
    const played = [...new Set(koreanPath.flatMap((m) => [...m.teach.map((t) => t.expressionId), ...Object.values(m.slots).flatMap((s) => (s.cue ? [s.target, s.cue] : [s.target]))]))]
    const results = played.map((id) => checkClips(id))
    expect(results.flatMap((r) => r.problems)).toEqual([])
    await expect(results.flatMap((r) => r.hashes).map((h) => `${h.sha256}  public/${h.path}`).join('\n') + '\n').toMatchFileSnapshot('../../catalog/path/path.sha256')
  })
})

/** The earlier blind sheets and responses are archived. These questions changed or were added since that pass. */
it('generates the follow-up sheet without an answer key', async () => {
  const out = '../../.scratch/learning-loop-gamification/evidence/R09/blind'
  const questions = koreanPath.flatMap((map) => map.forms.flatMap((form) => form.checks.flatMap((check, i) => {
    if (!['booking-dates', 'find-the-station'].includes(map.id) && !(map.id === 'people-and-hours' && check.slot === 'read-two')) return []
    const p = present(map, check, 'silent')
    return [{ where: `${map.id}/${form.id}/${i + 1}`, prompt: p.prompt, written: p.written, options: p.options, answer: 'abcd'[check.options.indexOf(p.target)] }]
  })))
  expect(questions).toHaveLength(51)
  const sheet = questions.map((q, i) => `${i + 1}. ${q.prompt}${q.written ? `\n   Korean: ${q.written}` : ''}\n${q.options.map((o, n) => `   ${'abcd'[n]}) ${o}`).join('\n')}`).join('\n\n')
  for (const q of questions) expect(sheet).not.toContain(q.where)
  await expect(sheet + '\n').toMatchFileSnapshot(`${out}/follow-up.md`)
  await expect(questions.map((q, i) => `${i + 1}${q.answer} ${q.where}`).join('\n') + '\n').toMatchFileSnapshot(`${out}/follow-up-key.txt`)
})

describe('the checks can fail', () => {
  const id = 'here-or-to-go'
  const broken: [string, string, (m: LessonMap) => void][] = [
    ['an extra phrase', 'other phrases than the syllabus', (m) => { m.teach.push({ expressionId: 'receipt', why: 'x' }) }],
    ['a missing check', 'not 8', (m) => m.forms[1].checks.pop()],
    ['a Heard line to say', 'only listened for', (m) => { Object.values(m.slots).find((s) => s.target === 'for-here-heard')!.kind = 'recall' }],
    ['an untaught answer', 'before it is taught', (m) => { Object.values(m.slots)[0].target = 'stop-here' }],
    ['an untaught cue', 'not taught yet', (m) => { Object.values(m.slots).find((s) => s.cue)!.cue = 'passport-heard' }],
    ['a withheld option', 'withheld', (m) => { const c = m.forms[0].checks.find((x) => m.slots[x.slot].options === 'korean')!; c.options[c.options.findIndex((o) => o !== m.slots[c.slot].target)] = 'medicine' }],
    ['the same question about one recording', 'same question and answer', (m) => {
      const slot = Object.keys(m.slots).find((s) => m.slots[s].target === 'price-12000-heard')!
      const [a, b] = m.forms.map((f) => f.checks.find((c) => c.slot === slot)!)
      Object.assign(b, { ask: a.ask, right: a.right })
    }],
    ['a repeated scene', 'same scene', (m) => { m.forms[1].checks[0].scene = m.forms[0].checks[0].scene }],
    ['medical wording', 'medical', (m) => { m.forms[0].checks[0].scene += ' You need medicine.' }],
    ['a claim of equal difficulty', 'human evidence', (m) => { m.equalDifficulty = 'proven' }],
    ['no reason', 'no reason', (m) => { m.teach[2].why = '' }],
  ]
  it.each(broken)('on %s', (_, message, change) => {
    const copy = structuredClone(lessons.get(id)!)
    change(copy)
    expect(checkSyllabus(syllabus, new Map([[id, copy]]))[id].join('\n')).toContain(message)
  })
})
