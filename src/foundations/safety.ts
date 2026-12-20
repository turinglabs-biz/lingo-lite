import { allConversations } from '../../catalog/conversations.ts'
import { expressionsOf } from '../domain/conversation.ts'
import { aliases } from '../catalog/lookup.ts'
import { expressionById } from '../catalog/index.ts'
import type { Lesson } from './course.ts'

// Ticket 08: allergy, emergency, medicine and dosage Korean is safety-critical. No new surface (a Start Here unit, an
// Essentials Conversation or a lookup alias) may use it until a native Korean reviewer approves the exact Hangul and
// has heard both speeds in both Voices. ADR 0006 does not cover this content. The editorial checklist is
// .scratch/lingo-lite-travel-essentials/pharmacy-safety-review.md.

/** Existing Catalog Expressions held back from new surfaces until native approval. */
export const heldForNativeReview = [
  // Allergy statements and the staff allergy question.
  'allergy', 'peanut-allergy', 'allergy-heard',
  // Emergency calls and urgency.
  'help', 'urgent', 'call-ambulance', 'call-police', 'emergency-119', 'police-112',
  // Medicine, drug requests and staff instructions about a medicine (any dosage line).
  'medicine', 'cold-medicine', 'medicine-ok-heard', 'dosage-heard', 'drowsy-heard',
] as const

export type NativeApproval = {
  id: string
  /** The exact Hangul the reviewer approved; any later change to the text withdraws the approval. */
  hangul: string
  reviewer: string
  /** ISO date of the review. */
  date: string
  /** Both speeds in both Voices were heard and approved. */
  audioApproved: true
}

/** Recorded native approvals. None exists: nobody has reviewed this Korean. Never add an entry without a real review. */
export const nativeApprovals: NativeApproval[] = []

export function isApproved(id: string) {
  const e = expressionById.get(id)
  return nativeApprovals.some(a => a.id === id && a.audioApproved && !!a.reviewer.trim() && !!a.date && e?.hangul === a.hangul)
}

/** Original scripts that used held content before Ticket 08. They are not Essentials and are reported, not changed. */
export const preexisting = new Set(['pharmacy'])

/** Every held Expression a new surface uses without approval, as `surface: id`. Empty means the gate passes. */
export function unapprovedSafetyUses(lessons: Lesson[]): string[] {
  const held = new Set<string>(heldForNativeReview)
  const uses: string[] = []
  const check = (surface: string, id: string) => { if (held.has(id) && !isApproved(id)) uses.push(`${surface}: ${id}`) }
  for (const l of lessons) {
    for (const t of [...l.examples.map(e => e.term), ...l.groups.flatMap(g => g.items), l.listen, l.say]) check(`lesson ${l.id}`, t.id)
  }
  for (const c of allConversations.filter(c => !preexisting.has(c.id))) {
    for (const id of expressionsOf(c)) check(`conversation ${c.id}`, id)
    for (const t of Object.values(c.turns)) if (t.kind === 'reply') for (const id of t.distractors ?? []) check(`conversation ${c.id}`, id)
  }
  for (const id of Object.keys(aliases)) check('alias', id)
  return uses
}
