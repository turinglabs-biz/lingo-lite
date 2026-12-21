import { fixtureDescriptor, realFrenchDescriptor } from './french-pack.ts'
import { labDescriptor } from './lab-pack.ts'
import type { PackDescriptor } from '../src/packs/types.ts'

/**
 * The packs a private build may list (LINGO_PRIVATE_PACKS, vite.config.ts), by id. Production lists none.
 * - `lab`: the Ticket 11 test pack (synthetic text, tones).
 * - `fr-test`: the French draft text with tones, for the local browser test only. Never the French pack.
 * - `fr`: the real French pilot. Refuses, with every blocker, until real approved audio and an owner approval exist.
 */
const known: Record<string, () => PackDescriptor> = {
  lab: () => labDescriptor,
  'fr-test': () => fixtureDescriptor,
  fr: () => realFrenchDescriptor(),
}

export function privatePacks(ids: string | undefined): PackDescriptor[] {
  return (ids ?? '').split(',').filter(Boolean).map((id) => {
    if (!(id in known)) throw new Error(`Unknown private pack ${id}`)
    return known[id]()
  })
}
