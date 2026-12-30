// R01C: checks and renders the first-lesson map and the travel-core coverage (catalog/path/). The app does not import
// this; src/path/lesson-map.test.ts runs it. Everything about an Expression is read from the published source, so the
// map can only point at Korean that already exists.
import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { allConversations } from '../catalog/conversations.ts'
import { drafts } from '../catalog/foundation-drafts.ts'
import { illustrationSiblings, illustrationSvg } from '../catalog/illustrations.ts'
import { VOICES } from '../src/audio/voices.ts'
import { core, helpSections, quickPhrases } from '../src/catalog/essentials.ts'
import { expressionById } from '../src/catalog/index.ts'
import { koreanConversationOnly, koreanCourse, koreanReference, koreanSurfaced } from '../src/catalog/inventory.ts'
import { publicConversations } from '../src/catalog/publicConversations.ts'
import { koreanWithheld } from '../src/catalog/withheld.ts'
import { course, type Term } from '../src/foundations/course.ts'
import { units } from '../src/foundations/units.ts'
import { expression as get, present, reviewCatalog, type Kind, type LessonMap, type Mode } from '../src/path/lesson.ts'
import { clipPaths } from './foundation-review.ts'
import { SLOW_TEMPO, VOICE_SOURCES } from './voice-sources.ts'

export type Coverage = {
  /** `needs` are earlier outcomes whose skill is assumed (numbers in a price), beyond the Expressions reused by id. */
  outcomes: { id: string; slice: string; title: string; needs?: string[]; required: string[]; conversations: string[]; gaps: string[] }[]
}

const KINDS: Kind[] = ['recognition', 'listening', 'recall', 'context']
const MODES: Mode[] = ['sound', 'silent']
const greetings = course([]).find((l) => l.id === 'greetings')!
const terms = new Map<string, Term>([...expressionById, ...drafts.map((d) => [d.id, d] as const)])

const mentions = (text: string, id: string) => {
  const e = get(id)
  const t = text.toLowerCase()
  return [e.english, e.romanization, e.hangul].some((s) => t.includes(s.toLowerCase()))
}

/** Replies any script accepts for the same intent are also right, so they can't be offered as wrong. */
export const alsoRight = (id: string) => {
  const out = new Set(illustrationSiblings(id))
  for (const c of allConversations) for (const t of Object.values(c.turns)) {
    if (t.kind === 'reply' && t.accepted.some((a) => a.expressionId === id)) t.accepted.forEach((a) => out.add(a.expressionId))
  }
  out.delete(id)
  return out
}

/** Problems with the lesson map; empty means valid. */
export function checkLesson(map: LessonMap): string[] {
  const problems: string[] = []
  const taught = map.teach.map((t) => t.expressionId)
  if (map.equalDifficulty !== 'unproven') problems.push('equal difficulty is claimed without human evidence')
  if (map.forms.length !== 3) problems.push('needs one primary form and two retests')
  if (taught.length > 3) problems.push('teaches more than three Expressions')

  for (const { expressionId: id, publishedLabel } of map.teach) {
    if (!expressionById.has(id)) { problems.push(`${id}: unknown Expression`); continue }
    if (get(id).heard) problems.push(`${id}: a Heard Expression can't be taught to say`)
    if (!illustrationSvg(id)) problems.push(`${id}: no Illustration`)
    if (!greetings.examples.some((e) => e.term.id === id && e.label === publishedLabel)) problems.push(`${id}: not in the published Start Here lesson as "${publishedLabel}"`)
  }

  for (const [name, slot] of Object.entries(map.slots)) {
    const pool = slot.pool ?? []
    if (!taught.includes(slot.target)) problems.push(`${name}: ${slot.target} is scored but not taught`)
    if (new Set(pool).size < 4) problems.push(`${name}: fewer than four spare wrong options`)
    for (const id of pool) {
      const at = `${name}: wrong option ${id}`
      if (!expressionById.has(id)) { problems.push(`${at} is unknown`); continue }
      if (get(id).heard) problems.push(`${at} is a Heard Expression`)
      if (koreanWithheld.has(id)) problems.push(`${at} is withheld`)
      if (!koreanCourse.includes(id)) problems.push(`${at} is not in the published course`)
      if (illustrationSiblings(slot.target).includes(id)) problems.push(`${at} shares the answer's Illustration`)
      if (slot.options === 'korean' && alsoRight(slot.target).has(id)) problems.push(`${at} is also right`)
      if (taught.includes(id)) problems.push(`${at} is already one of the taught options`)
    }
  }
  if (problems.length) return problems

  const scenes = new Map<string, string>()
  const slotNames = Object.keys(map.slots).sort().join()
  const extras = new Map<string, Set<string>>()
  for (const form of map.forms) {
    const at = (i: number) => `${form.id}/${i + 1}`
    if (form.checks.length !== 8) problems.push(`${form.id}: ${form.checks.length} checks, not eight`)
    if (form.checks.map((c) => c.slot).sort().join() !== slotNames) { problems.push(`${form.id}: does not use every slot once`); continue }
    for (const kind of KINDS) {
      if (form.checks.filter((c) => map.slots[c.slot].kind === kind).length !== 2) problems.push(`${form.id}: not two ${kind} checks`)
    }
    for (const id of taught) if (!form.checks.some((c) => map.slots[c.slot].target === id)) problems.push(`${form.id}: never checks ${id}`)
    // The same number of earlier looks at each answer, so no form is easier through order alone.
    const order = (id: string) => form.checks.filter((c) => map.slots[c.slot].target === id).map((c) => c.slot).join()
    for (const id of taught) {
      const first = map.forms[0].checks.filter((c) => map.slots[c.slot].target === id).map((c) => c.slot).join()
      if (order(id) !== first) problems.push(`${form.id}: ${id} is met in a different order from the primary form`)
    }
    const position = [0, 0, 0, 0]
    form.checks.forEach((c) => position[c.options.indexOf(map.slots[c.slot].target)]++)
    if (position.some((n) => n !== 2)) problems.push(`${form.id}: right answers are not spread evenly over the four positions`)

    form.checks.forEach((check, i) => {
      const slot = map.slots[check.slot]
      const wrong = check.options.filter((id) => id !== slot.target)
      if (check.options.length !== 4 || new Set(check.options).size !== 4) problems.push(`${at(i)}: needs four different options`)
      if (wrong.length !== 3) problems.push(`${at(i)}: needs exactly one right option`)
      for (const id of taught) if (!check.options.includes(id)) problems.push(`${at(i)}: leaves out ${id}, so a new word stands out more than in other checks`)
      const extra = wrong.filter((id) => !taught.includes(id))
      for (const id of extra) if (!slot.pool?.includes(id)) problems.push(`${at(i)}: ${id} is not an approved wrong option for ${check.slot}`)
      const used = extras.get(check.slot) ?? new Set<string>()
      for (const id of extra) used.has(id) ? problems.push(`${at(i)}: repeats ${id} from another form`) : used.add(id)
      extras.set(check.slot, used)

      const scene = check.scene.toLowerCase()
      if (scenes.has(scene)) problems.push(`${at(i)}: same scene as ${scenes.get(scene)}`)
      scenes.set(scene, at(i))
      // Where the learner must hear or read the Korean, the scene may not hint at the answer or name the speaker's gender
      // (the Voice is picked at random).
      if (slot.options !== 'korean' && /greet|thank|help|hello|sorry|bye|\b(he|she|man|woman)\b/i.test(check.scene)) problems.push(`${at(i)}: the scene gives the answer away`)

      if (i > 0 && map.slots[form.checks[i - 1].slot].target === slot.target) problems.push(`${at(i)}: the previous feedback shows this answer`)
      if (i === 0 && slot.target === taught.at(-1)) problems.push(`${at(i)}: the last thing taught is this answer`)

      for (const mode of MODES) {
        const p = present(map, check, mode)
        const where = `${at(i)} ${mode}`
        if (new Set(p.options).size !== 4 || p.options.some((o) => !o.trim())) problems.push(`${where}: options need four different labels`)
        if (mode === 'silent' && p.controls.length) problems.push(`${where}: needs sound`)
        if (slot.kind === 'listening' && mode === 'sound' && (!p.controls.length || p.written)) problems.push(`${where}: the Korean is written beside the recording`)
        if (p.options.length && mentions(p.prompt, slot.target)) problems.push(`${where}: the prompt contains the answer`)
        if (p.controls.some((c) => check.options.some((id) => mentions(c, id)))) problems.push(`${where}: a play button's name contains an option`)
        if (slot.options === 'korean' && p.options.some((o, n) => o.toLowerCase().includes(get(check.options[n]).english.toLowerCase()))) problems.push(`${where}: an option's name translates it`)
        if (p.options.some((o) => /correct|right answer|wrong/i.test(o))) problems.push(`${where}: an option's name marks it`)
        const next = form.checks[i + 1]
        if (next && mentions(p.feedback, map.slots[next.slot].target)) problems.push(`${where}: feedback gives away the next answer`)
      }
    })
  }
  return problems
}

const sha = (algorithm: 'sha1' | 'sha256', data: string | Buffer) => createHash(algorithm).update(data).digest('hex')
const manifest: Record<string, string> = JSON.parse(readFileSync('catalog/audio-manifest.json', 'utf8'))
const provenance: { clips: Record<string, { input: string; normal: string; slow: string }> } = JSON.parse(readFileSync('catalog/foundation-audio-provenance.json', 'utf8'))
const draftIds = new Set(drafts.map((d) => d.id))

/** Checks an Expression's four Clips against its publication record. Catalog and Start Here lines have different ones. */
export function checkClips(id: string, read = (path: string): Buffer | undefined => (existsSync(path) ? readFileSync(path) : undefined)) {
  const problems: string[] = []
  const files = clipPaths(id).map((path) => ({ path, bytes: read('public/' + path) }))
  for (const f of files) if (!f.bytes || f.bytes.length <= 1000) problems.push(`${f.path}: missing or empty`)
  if (problems.length) return { problems, hashes: [] }
  const hashes = files.map((f) => ({ path: f.path, sha256: sha('sha256', f.bytes!) }))
  if (new Set(hashes.map((h) => h.sha256)).size !== 4) problems.push(`${id}: two Clips are the same file`)
  VOICES.forEach((voice, v) => {
    const [normal, slow] = files.slice(v * 2, v * 2 + 2)
    const text = terms.get(id)!.hangul
    if (draftIds.has(id)) {
      const record = provenance.clips[`${voice}/${id}`]
      if (record?.input !== text || record.normal !== hashes[v * 2].sha256 || record.slow !== hashes[v * 2 + 1].sha256) problems.push(`${voice}/${id}: does not match its provenance`)
    } else {
      const src = VOICE_SOURCES[voice]
      if (manifest[`${voice}/${id}`] !== sha('sha1', `${text}|${src.model}|${src.voice}|${SLOW_TEMPO}`).slice(0, 12)) problems.push(`${voice}/${id}: text or Voice does not match the manifest`)
    }
    // Both are 48 kbit/s mono, so size stands in for length: Slow is 1/0.75 = 1.33 times Normal.
    const ratio = slow.bytes!.length / normal.bytes!.length
    if (ratio < 1.2 || ratio > 1.45) problems.push(`${voice}/${id}: Slow is ${ratio.toFixed(2)} times Normal`)
  })
  return { problems, hashes }
}

/** Every Expression the lesson can show: taught, offered or spare. */
export const lessonIds = (map: LessonMap) =>
  [...new Set([...map.teach.map((t) => t.expressionId), ...Object.values(map.slots).flatMap((s) => s.pool ?? [])])]

// ---------- Coverage ----------

const startHere = [...course(drafts), ...units]
const conversationText = (c: (typeof publicConversations)[number]) => JSON.stringify(c.turns)

export const roleOf = (id: string) =>
  koreanCourse.includes(id) ? 'course' : koreanReference.includes(id) ? 'reference' : koreanConversationOnly.includes(id) ? 'conversation' : draftIds.has(id) ? 'Start Here only' : undefined

export function routesOf(id: string): string[] {
  const inLesson = startHere.some((l) => l.examples.some((e) => e.term.id === id) || l.groups.some((g) => g.items.some((t) => t.id === id)))
  return [
    ...(inLesson ? ['Start Here'] : []),
    ...(core.has(id) ? ['Phrasebook'] : []),
    ...(quickPhrases.includes(id) ? ['Quick Phrases'] : []),
    ...(helpSections.some((s) => s.ids.includes(id)) ? ['Help'] : []),
    ...(publicConversations.some((c) => conversationText(c).includes(`"${id}"`)) ? ['Conversations'] : []),
  ]
}

export const allPublished = [...new Set([...koreanSurfaced, ...drafts.map((d) => d.id)])]

export function checkCoverage(coverage: Coverage): string[] {
  const problems: string[] = []
  if (coverage.outcomes.length !== 12) problems.push('the syllabus has twelve outcomes')
  for (const o of coverage.outcomes) {
    if (new Set(o.required).size !== o.required.length) problems.push(`${o.id}: an Expression is listed twice`)
    for (const id of o.required) {
      if (!terms.has(id)) { problems.push(`${o.id}: unknown Expression ${id}`); continue }
      if (koreanWithheld.has(id)) problems.push(`${o.id}: ${id} is withheld`)
      if (!allPublished.includes(id)) problems.push(`${o.id}: ${id} is not published`)
      if (!routesOf(id).length) problems.push(`${o.id}: ${id} can't be reached without the path`)
    }
    for (const c of o.conversations) if (!publicConversations.some((p) => p.id === c)) problems.push(`${o.id}: ${c} is not a public Conversation`)
    const earlier = coverage.outcomes.slice(0, coverage.outcomes.indexOf(o)).map((e) => e.id)
    for (const n of o.needs ?? []) if (!earlier.includes(n)) problems.push(`${o.id}: needs ${n}, which does not come first`)
    if (!o.gaps.length) problems.push(`${o.id}: gaps not recorded`)
  }
  for (const c of publicConversations) if (!coverage.outcomes.some((o) => o.conversations.includes(c.id))) problems.push(`${c.id}: in no outcome`)
  return problems
}

/** Published content no outcome requires: it stays in reference. */
export const referenceOnly = (coverage: Coverage) => {
  const required = new Set(coverage.outcomes.flatMap((o) => o.required))
  return allPublished.filter((id) => !required.has(id))
}

// ---------- Readable copies ----------

const cell = (s: string) => s.replaceAll('|', '\\|')

export function renderLesson(map: LessonMap): string {
  const out = [
    `# First lesson: ${map.title}`, '',
    'Generated from `first-lesson.json` by `src/path/lesson-map.test.ts`. Do not edit. ✓ marks the right option.', '',
    '**Equal difficulty: unproven.** Nobody has tried these forms.', '',
    '## Taught', '', '| Expression | Romanization | Hangul | Published in Start Here as | Feedback |', '| --- | --- | --- | --- | --- |',
    ...map.teach.map((t) => { const e = get(t.expressionId); return `| ${e.english} | ${e.romanization} | ${e.hangul} | ${t.publishedLabel} | ${t.why} |` }),
  ]
  for (const form of map.forms) {
    out.push('', `## ${form.id}`, '', '| # | Kind | Scene and question | Sound | Silent | Options | Could grade |', '| --- | --- | --- | --- | --- | --- | --- |')
    form.checks.forEach((c, i) => {
      const [sound, silent] = MODES.map((m) => present(map, c, m))
      const cue = (p: typeof sound) => (p.controls.length ? 'Recording, Normal or Slow' : p.written || (p.thinkFirst ? 'Think or say it, then options' : 'Scene only'))
      const options = sound.options.map((o, n) => (c.options[n] === sound.target ? `✓ ${o}` : o)).join('<br>')
      out.push(`| ${i + 1} | ${sound.kind} | ${cell(sound.prompt)} | ${cue(sound)} | ${cue(silent)} | ${cell(options)} | ${sound.evidence}${sound.evidence === silent.evidence ? '' : ` (silent: ${silent.evidence})`} |`)
    })
  }
  return out.join('\n') + '\n'
}

export function renderCoverage(coverage: Coverage): string {
  const name = (id: string) => `\`${id}\``
  const seen = new Map<string, string>()
  const out = [
    '# Korean travel core: coverage', '',
    'Generated from `coverage.json` and the published source by `src/path/lesson-map.test.ts`. Do not edit.', '',
    'Every listed Expression is published, has both Voices at both speeds, and can be reached without the path. See [core.md](core.md) for what the path teaches, builds and checks. Preview review eligibility includes the old course and 21 additional phrases taught on the path.', '',
    '| Outcome | Slice | Mapped | Old course | Path-review eligible | Heard lines | Conversation | Depends on |', '| --- | --- | --- | --- | --- | --- | --- | --- |',
  ]
  const details: string[] = []
  const review = new Set(reviewCatalog.map((phrase) => phrase.id))
  for (const o of coverage.outcomes) {
    const roles = o.required.map((id) => [id, roleOf(id)] as const)
    const other = roles.filter(([, r]) => r !== 'course')
    const reused = o.required.filter((id) => seen.has(id))
    const before = new Set([...(o.needs ?? []), ...reused.map((id) => seen.get(id)!)])
    const from = coverage.outcomes.map((e) => e.id).filter((id) => before.has(id))
    const heard = o.required.filter((id) => terms.get(id)!.heard)
    out.push(`| ${o.title} | ${o.slice} | ${o.required.length} | ${roles.length - other.length} | ${o.required.filter((id) => review.has(id)).length} | ${heard.length} | ${o.conversations.map(name).join(', ') || 'None'} | ${from.join(', ') || 'Nothing'} |`)
    const byRoute = new Map<string, string[]>()
    for (const id of o.required) byRoute.set(routesOf(id).join(', '), [...(byRoute.get(routesOf(id).join(', ')) ?? []), id])
    details.push('', `## ${o.title}`, '', '**Gaps**', '', ...o.gaps.map((g) => `- ${g}`), '', '**Access routes**', '',
      ...[...byRoute].map(([route, ids]) => `- ${route}: ${ids.map(name).join(', ')}`))
    if (other.length) {
      const groups = [...new Set(other.map(([, r]) => r))]
      details.push('', '**Roles outside the old course**', '', ...groups.map((g) => `- ${g}: ${other.filter(([, r]) => r === g).map(([id]) => name(id)).join(', ')}`))
    }
    if (reused.length) details.push('', `**Taught earlier:** ${reused.map((id) => `${name(id)} (${seen.get(id)})`).join(', ')}`)
    for (const id of o.required) if (!seen.has(id)) seen.set(id, o.id)
  }
  const rest = referenceOnly(coverage)
  return [...out, ...details, '', '## Published beyond the mapped travel inventory', '', `${rest.length} of ${allPublished.length} published lines stay in reference:`, '', rest.map(name).join(', ')].join('\n') + '\n'
}
