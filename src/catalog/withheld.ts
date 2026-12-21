import { expressions as koreanExpressions } from '../../catalog/catalog.ts'
import { activePack } from '../packs/active.ts'
import { catalog, type Expression } from './index.ts'

// Ticket 08: allergy, emergency, medicine and dosage Korean is safety-critical. Native review of it is deferred: nobody
// has checked its wording or audio. Until a native Korean reviewer approves the exact Hangul and has heard both speeds
// in both Voices, it stays in the Catalog, its Clips and any stored Progress, but no lookup, learning or practice
// surface shows, offers, introduces or schedules it. ADR 0006 does not cover this content. The editorial checklist is
// .scratch/lingo-lite-travel-essentials/pharmacy-safety-review.md.

/** Existing Catalog Expressions held back until native approval. */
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

const koreanById = new Map(koreanExpressions.map(e => [e.id, e]))

/** Approvals are of Korean text, so they are checked against the Korean Catalog whichever pack is in use. */
export function isApproved(id: string) {
  const e = koreanById.get(id)
  return nativeApprovals.some(a => a.id === id && a.audioApproved && !!a.reviewer.trim() && !!a.date && e?.hangul === a.hangul)
}

/** Korean Expressions held without a recorded approval, whichever pack is in use (Stats leaves them out). */
export const koreanWithheld: ReadonlySet<string> = new Set(heldForNativeReview.filter(id => !isApproved(id)))

/**
 * Held Expressions without a recorded approval. Kept for future review; never reachable in the app or on the landing
 * page. The list is Korean: another pack's Expression that happens to share an id is that pack's own, and not held.
 */
export const withheld: ReadonlySet<string> = activePack() ? new Set() : koreanWithheld

/** The Catalog a traveller or learner can reach: everything except withheld Expressions, in Catalog order. */
export const publicCatalog: Expression[] = catalog.filter(e => !withheld.has(e.id))
