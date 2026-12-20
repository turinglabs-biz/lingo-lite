import { expressionsOf } from '../domain/conversation.ts'
import { aliases } from '../catalog/lookup.ts'
import { publicConversations } from '../catalog/publicConversations.ts'
import { heldForNativeReview, isApproved } from '../catalog/withheld.ts'
import type { Lesson } from './course.ts'

// Ticket 08: the held IDs, the approval record and the withheld set live in src/catalog/withheld.ts. This gate checks
// that no Start Here unit, listed Conversation or lookup alias uses a held Expression without a recorded approval.
// The original `pharmacy` script uses held lines, so it is withheld as a whole (src/catalog/publicConversations.ts).

export { heldForNativeReview, isApproved, nativeApprovals, type NativeApproval } from '../catalog/withheld.ts'

/** Every held Expression a reachable surface uses without approval, as `surface: id`. Empty means the gate passes. */
export function unapprovedSafetyUses(lessons: Lesson[]): string[] {
  const held = new Set<string>(heldForNativeReview)
  const uses: string[] = []
  const check = (surface: string, id: string) => { if (held.has(id) && !isApproved(id)) uses.push(`${surface}: ${id}`) }
  for (const l of lessons) {
    for (const t of [...l.examples.map(e => e.term), ...l.groups.flatMap(g => g.items), l.listen, l.say]) check(`lesson ${l.id}`, t.id)
  }
  for (const c of publicConversations) {
    for (const id of expressionsOf(c)) check(`conversation ${c.id}`, id)
    for (const t of Object.values(c.turns)) if (t.kind === 'reply') for (const id of t.distractors ?? []) check(`conversation ${c.id}`, id)
  }
  for (const id of Object.keys(aliases)) check('alias', id)
  return uses
}
