import type { PackContent } from '../packs/types.ts'

// The checks a downloaded pack's lessons must pass before it is ready (R06). Korean's own lesson is checked far more
// closely before it is published (scripts/lesson-map.ts). Only type imports: this is in the app's entry chunk.

/** Problems with a pack's lessons; empty means valid. A pack without lessons is valid. */
export function checkPath(content: Pick<PackContent, 'path' | 'edition' | 'expressions'>): string[] {
  const problems: string[] = []
  const expressions = new Map(content.expressions.map((e) => [e.id, e]))
  const lessons = new Set<string>()
  // Grows lesson by lesson: a later lesson may check what an earlier one taught, never the other way round.
  const taught = new Set<string>()

  if (content.edition !== undefined && (!content.edition.trim() || !content.path?.length)) problems.push('an edition needs a name and a path')

  for (const lesson of content.path ?? []) {
    if (lessons.has(lesson.id)) problems.push(`${lesson.id}: duplicate lesson id`)
    // Saved runs use this id for recall practice outside any lesson.
    if (lesson.id === 'recall') problems.push(`${lesson.id}: this lesson id is reserved`)
    lessons.add(lesson.id)
    if (!lesson.title?.trim()) problems.push(`${lesson.id}: missing title`)

    if (lesson.teach.length > 3) problems.push(`${lesson.id}: teaches more than 3 Expressions`)
    for (const { expressionId: id } of lesson.teach) {
      if (!expressions.has(id)) problems.push(`${lesson.id}: teaches unknown Expression ${id}`)
      if (taught.has(id)) problems.push(`${lesson.id}: ${id} is taught twice`)
      taught.add(id)
    }
    for (const id of lesson.builds ?? []) {
      if (!expressions.has(id)) problems.push(`${lesson.id}: builds unknown Expression ${id}`)
      if (taught.has(id)) problems.push(`${lesson.id}: ${id} is built after it was taught`)
      taught.add(id)
    }

    for (const [name, slot] of Object.entries(lesson.slots)) {
      const at = `${lesson.id}/slot ${name}`
      if (!taught.has(slot.target)) problems.push(`${at}: ${slot.target} is a target before it is taught`)
      if (slot.cue && !taught.has(slot.cue)) problems.push(`${at}: ${slot.cue} is a cue before it is taught`)
      if (slot.cue && slot.kind !== 'context') problems.push(`${at}: only a Reply in a situation has a cue`)
      if (expressions.get(slot.target)?.heard && slot.kind !== 'listening') problems.push(`${at}: ${slot.target} is a Heard Expression, which is only listened for`)
    }

    // Retries rotate through the forms, so there must be others to go to.
    if ((lesson.forms?.length ?? 0) < 3) problems.push(`${lesson.id}: needs at least 3 forms`)
    const forms = new Set<string>()
    const slotsOf = (form: { checks: { slot: string }[] }) => JSON.stringify([...new Set(form.checks.map((c) => c.slot))].sort())
    for (const form of lesson.forms ?? []) {
      const where = `${lesson.id}/${form.id}`
      if (forms.has(form.id)) problems.push(`${where}: duplicate form id`)
      forms.add(form.id)
      if (form.checks.length < 6 || form.checks.length > 10) problems.push(`${where}: ${form.checks.length} checks, not 6 to 10`)
      // A check that may no longer be shown is replaced by the same slot's check from another form.
      if (slotsOf(form) !== slotsOf(lesson.forms[0])) problems.push(`${where}: does not use the same slots as ${lesson.forms[0].id}`)

      form.checks.forEach((check, i) => {
        const at = `${where}/${i + 1}`
        if (!check.scene?.trim()) problems.push(`${at}: missing scene`)
        if (!check.ask?.trim()) problems.push(`${at}: missing ask`)
        if (!Object.hasOwn(lesson.slots, check.slot)) {
          problems.push(`${at}: unknown slot ${check.slot}`)
          return
        }
        const slot = lesson.slots[check.slot]
        if (check.options.length !== 4 || new Set(check.options).size !== 4) problems.push(`${at}: needs 4 different options`)
        if (!check.options.includes(slot.target)) problems.push(`${at}: the options leave out ${slot.target}`)
        if (slot.options === 'text') {
          if (!check.right?.trim() || check.options.some((o) => !o.trim() || o === check.right)) problems.push(`${at}: needs one written right answer and three others`)
          return
        }
        for (const id of check.options) {
          if (!expressions.has(id)) problems.push(`${at}: unknown Expression ${id}`)
          else if (slot.options === 'korean' && expressions.get(id)!.heard) problems.push(`${at}: ${id} is a Heard Expression, which the learner never says`)
          if (slot.options === 'purpose' && !lesson.purposes[id]?.trim()) problems.push(`${at}: ${id} has no purpose`)
        }
      })
    }
  }
  return problems
}
