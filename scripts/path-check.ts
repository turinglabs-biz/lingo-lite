// R09: checks and renders every lesson after the first (catalog/path/lessons/) against the syllabus. The app does not
// import this; src/path/path-lessons.test.ts runs it. The first lesson keeps its own, stricter checks (lesson-map.ts).
// What no rule here can tell: whether a scene has only one sensible answer. That is read by a person or answered blind.
import { illustrationSiblings } from '../catalog/illustrations.ts'
import { koreanCourse } from '../src/catalog/inventory.ts'
import { cues, asQuestion, expression, present, showable, whyOf, type LessonMap, type Mode } from '../src/path/lesson.ts'
import { alsoRight, allPublished, type Coverage } from './lesson-map.ts'

export type Entry = {
  id: string
  slice: string
  title: string
  teach: string[]
  /** What it checks without teaching it as new, and the parts it is made of. */
  builds?: Record<string, string[]>
  checks: number
}
export type Syllabus = { lessons: Entry[] }

const MODES: Mode[] = ['sound', 'silent']
const FORMS = ['primary', 'retest-1', 'retest-2']
const FIRST = ['hello', 'help-me-please', 'thank-you']

/**
 * Replies one script accepts side by side, which are right for different scenes. Offered together only here, so each pair
 * was looked at: the scene has to rule the other one out.
 */
const CONTRASTS = [
  ['eat-here', 'to-go'], ['one-person', 'two-people'], ['card-ok', 'pay-cash'], ['once-more', 'slowly-please'],
  ['help-me-please', 'excuse-me-attention'], ['price-10000', 'price-50000'],
  ['headache', 'stomach-ache'],
]
const contrasted = (a: string, b: string) => CONTRASTS.some((pair) => pair.includes(a) && pair.includes(b))

/** Medical words stay out of the scenes too, not only out of the Korean (src/catalog/withheld.ts). */
const MEDICAL = /\b(allerg\w*|dos(e|es|age)|medicines?|medication|pills?|tablets?|painkillers?|drugs?|prescri\w*|emergency|ambulance)\b/i
/** The Voice is picked at random. */
const GENDER = /\b(he|she|his|her|him|hers|man|woman|lady|gentleman)\b/i

const plain = (s: string) => s.toLowerCase().replace(/[.?!…]+$/, '')
/** Whole words only: many numbers are one syllable that other words contain. */
const says = (text: string, part: string) => new RegExp(`(?<![\\p{L}\\p{N}-])${plain(part).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}-])`, 'iu').test(text)
const saysKorean = (text: string, id: string) => says(text, expression(id).romanization) || says(text, expression(id).hangul)

/** Problems with one lesson; empty means valid. `before`: everything taught or built by the lessons before it. */
export function checkEntry(map: LessonMap, entry: Entry, before: ReadonlySet<string>): string[] {
  const problems: string[] = []
  const bad = (text: string) => void problems.push(text)
  const taught = map.teach.map((t) => t.expressionId)
  const builds = Object.keys(entry.builds ?? {})
  if (map.id !== entry.id || map.title !== entry.title) bad('id or title differs from the syllabus')
  if (taught.join() !== entry.teach.join()) bad('teaches other phrases than the syllabus')
  if ((map.builds ?? []).join() !== builds.join()) bad('builds other phrases than the syllabus')
  if (map.equalDifficulty !== 'unproven') bad('equal difficulty is claimed without human evidence')
  if (map.forms.map((f) => f.id).join() !== FORMS.join()) bad(`needs the forms ${FORMS.join(', ')}`)
  for (const id of [...taught, ...builds]) if (before.has(id)) bad(`${id}: introduced by an earlier lesson`)
  const known = new Set([...before, ...taught])
  for (const [id, parts] of Object.entries(entry.builds ?? {})) for (const p of parts) if (!known.has(p) && !builds.includes(p)) bad(`${id}: its part ${p} is not taught yet`)
  builds.forEach((id) => known.add(id))
  for (const id of known) if (!showable.has(id)) bad(`${id}: not published, or withheld`)

  for (const [name, slot] of Object.entries(map.slots)) {
    if (!known.has(slot.target)) { bad(`${name}: ${slot.target} is scored before it is taught`); continue }
    const heard = expression(slot.target).heard
    if (heard && slot.kind !== 'listening') bad(`${name}: a Heard phrase is only listened for`)
    if (heard && slot.options === 'korean') bad(`${name}: a Heard phrase can't be an answer to say`)
    if (slot.kind === 'recall' && slot.options !== 'korean') bad(`${name}: recall is answered in Korean`)
    if (slot.kind === 'listening' && slot.options === 'korean') bad(`${name}: hearing and then picking the same written Korean is matching, not understanding`)
    if (slot.cue && slot.kind !== 'context') bad(`${name}: only a Reply in a situation has a cue`)
    if (slot.cue && !known.has(slot.cue)) bad(`${name}: the cue ${slot.cue} is not taught yet`)
    if (slot.cue && slot.options !== 'korean') bad(`${name}: a cue is answered in Korean`)
    if (!whyOf(map, slot.target).trim()) bad(`${name}: no reason for ${slot.target}`)
  }
  for (const why of [...map.teach.map((t) => t.why), ...Object.values(map.reasons ?? {})]) if (why.length > 160) bad(`too long: “${why}”`)
  if (problems.length) return problems

  const slotNames = Object.keys(map.slots).sort().join()
  const askedOf = new Map<string, string>()
  for (const form of map.forms) {
    const at = (i: number) => `${form.id}/${i + 1}`
    const slots = form.checks.map((c) => map.slots[c.slot])
    if (form.checks.length !== entry.checks) bad(`${form.id}: ${form.checks.length} checks, not ${entry.checks}`)
    if (form.checks.map((c) => c.slot).sort().join() !== slotNames) { bad(`${form.id}: does not use every slot once`); continue }
    for (const kind of ['listening', 'recall', 'context'] as const) if (!slots.some((s) => s.kind === kind)) bad(`${form.id}: no ${kind} check`)
    for (const id of [...taught, ...builds]) if (!slots.some((s) => s.target === id)) bad(`${form.id}: never checks ${id}`)
    for (const id of taught) if (!expression(id).heard && !slots.some((s) => s.target === id && s.options === 'korean')) bad(`${form.id}: never asks the learner to say ${id}`)
    const position = [0, 0, 0, 0]
    form.checks.forEach((c) => position[c.options.indexOf(map.slots[c.slot].target)]++)
    if (Math.max(...position) - Math.min(...position) > 1) bad(`${form.id}: right answers are at positions ${position.join('/')}, not spread evenly`)

    form.checks.forEach((check, i) => {
      const slot = slots[i]
      const { target } = slot
      const { given } = cues(asQuestion(map, check), 'sound')
      const text = `${check.scene} ${check.ask}`
      if (check.options.length !== 4 || new Set(check.options).size !== 4 || !check.options.includes(target)) { bad(`${at(i)}: needs four different options, one of them ${target}`); return }
      const wrong = check.options.filter((id) => id !== target)

      if (slot.options === 'text') {
        if (!check.right?.trim()) { bad(`${at(i)}: no right answer written`); return }
        if ([check.right, ...wrong].some((o) => says(text, o))) bad(`${at(i)}: the question contains one of its options`)
        // One recording can't be made new, so each form asks something else about it.
        if (expression(target).heard) {
          const question = `${target}|${check.ask}|${check.right}`
          if (askedOf.has(question)) bad(`${at(i)}: the same question and answer about the same recording as ${askedOf.get(question)}`)
          askedOf.set(question, at(i))
        }
      } else {
        if (check.right) bad(`${at(i)}: “right” is only for written answers`)
        const untaught = wrong.filter((id) => !known.has(id))
        for (const id of wrong) {
          if (!showable.has(id)) { bad(`${at(i)}: ${id} is not published, or withheld`); continue }
          if (slot.options === 'korean' && expression(id).heard) bad(`${at(i)}: ${id} is a Heard phrase, which the learner never says`)
          if (illustrationSiblings(target).includes(id)) bad(`${at(i)}: ${id} shares the answer's Illustration`)
          if (slot.options === 'korean' && alsoRight(target).has(id) && !contrasted(target, id)) bad(`${at(i)}: ${id} is also right`)
          if (!known.has(id) && !koreanCourse.includes(id)) bad(`${at(i)}: ${id} is neither taught yet nor in the course`)
        }
        if (untaught.length > 1) bad(`${at(i)}: ${untaught.join(', ')} are all new, so the answer stands out. At most one`)
        if (slot.options === 'english' && says(text, expression(target).english)) bad(`${at(i)}: the question contains the answer`)
      }

      if (saysKorean(text, target) || (given !== target && saysKorean(text, given))) bad(`${at(i)}: the question contains the Korean`)
      if (/\p{Script=Hangul}/u.test(text)) bad(`${at(i)}: scenes are in English`)
      if (MEDICAL.test([text, check.right, ...wrong].join(' '))) bad(`${at(i)}: medical wording`)
      if (slot.kind === 'listening' || slot.cue) if (GENDER.test(text)) bad(`${at(i)}: names the speaker's gender`)
      if (text.length > 190) bad(`${at(i)}: ${text.length} characters, too long to read on a phone`)

      if (i > 0 && slots[i - 1].target === target) bad(`${at(i)}: the previous feedback shows this answer`)
      if (i === 0 && target === taught.at(-1)) bad(`${at(i)}: the last thing taught is this answer`)

      for (const mode of MODES) {
        const p = present(map, check, mode)
        const where = `${at(i)} ${mode}`
        if (new Set(p.options.map(plain)).size !== 4 || p.options.some((o) => !o.trim())) bad(`${where}: options need four different labels`)
        if (mode === 'silent' && p.controls.length) bad(`${where}: needs sound`)
        if (slot.kind === 'listening' && mode === 'silent' && !p.written) bad(`${where}: nothing to read`)
        if (p.controls.length && p.written) bad(`${where}: the Korean is written beside the recording`)
        const next = form.checks[i + 1]
        const nextTarget = next && map.slots[next.slot].target
        const reason = whyOf(map, target)
        if (nextTarget && (saysKorean(reason, nextTarget) || (map.slots[next.slot].options === 'korean' && says(reason, expression(nextTarget).english)))) bad(`${where}: the reason gives away the next answer`)
      }
    })
  }
  return problems
}

/** Checks lessons in syllabus order. `lessons` may be incomplete while they are being written. */
export function checkSyllabus(syllabus: Syllabus, lessons: ReadonlyMap<string, LessonMap>): Record<string, string[]> {
  const before = new Set(FIRST)
  const scenes = new Map<string, string>()
  const out: Record<string, string[]> = {}
  for (const entry of syllabus.lessons) {
    const map = lessons.get(entry.id)
    if (map) {
      out[entry.id] = checkEntry(map, entry, before)
      for (const form of map.forms) for (const [i, c] of form.checks.entries()) {
        const at = `${form.id}/${i + 1}`
        const scene = plain(c.scene)
        if (scenes.has(scene)) out[entry.id].push(`${at}: same scene as ${scenes.get(scene)}`)
        scenes.set(scene, `${entry.id} ${at}`)
      }
    }
    for (const id of [...entry.teach, ...Object.keys(entry.builds ?? {})]) before.add(id)
  }
  return out
}

const cell = (s: string) => s.replaceAll('|', '\\|')

/** One slice to read: every question with its options. ✓ marks the right one. */
export function renderSlice(slice: string, entries: readonly Entry[], lessons: ReadonlyMap<string, LessonMap>): string {
  const out = [`# ${slice}`, '', 'Generated from the lesson files by `src/path/path-lessons.test.ts`. Do not edit. ✓ marks the right option.', '', '**Equal difficulty: unproven. No native review.**']
  for (const entry of entries) {
    out.push('', `## ${entry.title}`, '')
    const map = lessons.get(entry.id)
    if (!map) { out.push('Missing lesson.'); continue }
    for (const t of map.teach) { const e = expression(t.expressionId); out.push(`- **${e.english}** ${e.romanization}, ${e.hangul}${e.heard ? ' (heard only)' : ''}. ${t.why}`) }
    if (map.builds) out.push(`- Built, not new: ${map.builds.map((id) => `${expression(id).english} (${expression(id).romanization})`).join(', ')}`)
    for (const form of map.forms) {
      out.push('', `### ${entry.title}: ${form.id}`, '', '| # | Kind | Question | Given | Options |', '| --- | --- | --- | --- | --- |')
      form.checks.forEach((c, i) => {
        const silent = present(map, c, 'silent')
        const played = present(map, c, 'sound').controls.length > 0
        const given = silent.written ? `${played ? 'Played, or in Quiet written' : 'Written'}: ${silent.written}` : silent.thinkFirst ? 'Think or say it first' : ''
        out.push(`| ${i + 1} | ${silent.kind} | ${cell(silent.prompt)} | ${cell(given)} | ${silent.options.map((o, n) => cell(c.options[n] === silent.target ? `✓ ${o}` : o)).join('<br>')} |`)
      })
    }
  }
  return out.join('\n') + '\n'
}

/** How the path covers the travel inventory in coverage.json. */
export function classify(coverage: Coverage, syllabus: Syllabus) {
  const required = new Set(coverage.outcomes.flatMap((o) => o.required))
  const taught = new Set([...FIRST, ...syllabus.lessons.flatMap((l) => l.teach)])
  const built = new Set(syllabus.lessons.flatMap((l) => Object.keys(l.builds ?? {})))
  return {
    required, taught, built,
    reference: new Set([...required].filter((id) => !taught.has(id) && !built.has(id))),
    reviewAdditions: new Set([...taught].filter((id) => !koreanCourse.includes(id))),
    outside: [...taught, ...built].filter((id) => !required.has(id) || !allPublished.includes(id)),
  }
}

export function renderCore(coverage: Coverage, syllabus: Syllabus): string {
  const c = classify(coverage, syllabus)
  const list = (ids: Iterable<string>) => [...ids].map((id) => `\`${id}\``).join(', ')
  return [
    '# The Korean travel core (R09)', '',
    'Generated by `src/path/path-lessons.test.ts` from the coverage inventory and syllabus.', '',
    `The path has ${syllabus.lessons.length + 1} lessons. Of ${c.required.size} mapped phrases, ${c.taught.size} are taught (${c.taught.size - FIRST.length} after the first lesson), ${c.built.size} are built and checked, and ${c.reference.size} stay in reference.`, '',
    `**Reference only (${c.reference.size}):** ${list(c.reference)}`, '',
    `**Path review additions (${c.reviewAdditions.size}):** ${list(c.reviewAdditions)}. They enter the eligible preview inventory through path teaching. Due dates and mode still govern selection.`, '',
    '| Slice | Lesson | New | Built | Checks |', '| --- | --- | ---: | ---: | ---: |',
    '| R02, R04 | Greet someone and ask for help | 3 | 0 | 8 |',
    ...syllabus.lessons.map((l) => `| ${l.slice} | ${l.title} | ${l.teach.length} | ${Object.keys(l.builds ?? {}).length} | ${l.checks} |`),
  ].join('\n') + '\n'
}
