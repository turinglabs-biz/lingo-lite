import { expressionById } from '../catalog/index.ts'
import type { PackContent } from '../packs/types.ts'
import type { Lesson, Term } from './course.ts'

/**
 * A downloaded pack's own Start Here lessons, in the shape the lesson screen uses. Every id is the pack's own
 * Expression (the pack's checks guarantee it exists), so recalling one here reinforces it and never adds a card.
 */
export function packLessons(content: Pick<PackContent, 'lessons'>, terms: ReadonlyMap<string, Term> = expressionById): Lesson[] {
  const term = (id: string) => {
    const t = terms.get(id)
    if (!t) throw new Error('Missing pack lesson term ' + id)
    return t
  }
  return (content.lessons ?? []).map((l) => ({
    id: l.id,
    title: l.title,
    goal: l.goal,
    ...(l.conversation ? { conversation: l.conversation } : {}),
    examples: l.examples.map((e) => ({ label: e.label, term: term(e.id) })),
    groups: l.groups.map((g) => ({ title: g.title, hint: g.hint, items: g.ids.map(term) })),
    listen: term(l.listen),
    say: term(l.say),
    prompt: l.prompt,
  }))
}
