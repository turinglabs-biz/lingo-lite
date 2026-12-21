import { activePack } from '../packs/active.ts'
import { expressionById } from './index.ts'
import { clusters } from './clusters.ts'
import { withheld } from './withheld.ts'

// Ticket 09: the Korean Quick Phrases core. Lookup (Phrasebook browse and search, and Help) shows only these
// Expressions. Every other Catalog Expression stays in the source with its Clips and any stored Progress, and Topics
// and the course still teach it; lookup just never returns it as a hit.
//
// Source: the 96-ID Korean core in .scratch/lingo-lite-travel-essentials/spec.md (owner-approved content cut, Ticket 01),
// without the six Health and safety IDs withheld for native review (src/catalog/withheld.ts). Added to it are the
// reuse candidates `just-a-moment` and `what-is-this` from essentials-first-phrase-proposal.md, and the four simple
// symptoms of the basic pharmacy slice that the owner accepted in Ticket 08. Nothing here is new Korean text or audio.
// Browse starts with Basics (courtesy, then repair), and the travel situations follow.

export type SituationId = 'courtesy' | 'unstuck' | 'pay' | 'food' | 'places' | 'around' | 'stay' | 'time' | 'health'

export interface Situation {
  id: SituationId
  /** A short plain label for what the traveller is doing. */
  label: string
  /** Say/show Expressions and cluster ids (src/catalog/clusters.ts), most useful first. */
  items: string[]
  /** What staff or passers-by say here: listen only, in "You may hear". */
  heard: string[]
}

const koreanSituations: Situation[] = [
  {
    id: 'courtesy',
    label: 'Courtesy',
    items: ['hello', 'thank-you', 'sorry', 'excuse-me-attention', 'excuse-me-passing', 'goodbye-staying', 'goodbye-leaving'],
    heard: [],
  },
  {
    id: 'unstuck',
    label: 'Get unstuck',
    items: [
      'once-more', 'pardon', 'slowly-please', 'i-dont-understand', 'write-it-please', 'speak-english', 'dont-speak-korean',
      'help-me-please', 'just-a-moment', 'yes', 'no', 'its-okay', 'here-you-are', 'what-is-this', 'there-is', 'there-isnt',
    ],
    heard: [],
  },
  {
    id: 'pay',
    label: 'Pay and buy',
    items: ['how-much', 'this-one-please-group', 'card-ok', 'pay-cash', 'receipt', 'bag-please', 'no-bag'],
    heard: ['cash-only-heard'],
  },
  {
    id: 'food',
    label: 'Food and drink',
    items: [
      'menu-please', 'english-menu', 'water-please', 'one-person', 'two-people', 'one-of-this', 'is-it-spicy', 'not-spicy',
      'no-meat', 'vegetarian-menu', 'for-here-to-go', 'bill-please', 'wifi-password',
    ],
    heard: ['hot-or-iced-heard'],
  },
  {
    id: 'places',
    label: 'Find places',
    items: [
      'bathroom-where', 'where-is-it', 'how-do-i-get-here', 'station-where', 'which-exit', 'exit', 'atm-where', 'im-lost',
      'left', 'right', 'go-straight',
    ],
    heard: ['go-straight-right-heard'],
  },
  {
    id: 'around',
    label: 'Get around',
    items: [
      'to-this-address', 'stop-here', 'how-long', 'taxi', 'subway', 'bus', 'airport', 'train-station', 'which-line',
      'where-transfer', 'ticket', 'getting-off',
    ],
    heard: ['where-to-heard'],
  },
  {
    id: 'stay',
    label: 'Stay somewhere',
    // Today and tomorrow also belong here, for a booking.
    items: ['have-reservation', 'check-in', 'check-out', 'checkout-time', 'keep-luggage', 'today', 'tomorrow'],
    heard: ['passport-heard', 'luggage-tag-heard', 'room-heard', 'checkout-heard'],
  },
  {
    id: 'time',
    label: 'Time',
    items: ['now', 'today', 'tomorrow', 'what-time-open', 'what-time-close'],
    heard: [],
  },
  {
    // Communication only. Allergy, emergency, medicine and dosage lines are withheld until native review.
    id: 'health',
    label: 'Pharmacy and help',
    items: ['pharmacy-where', 'help-me-please', 'headache', 'stomach-ache', 'fever', 'it-hurts', 'hospital', 'lost-phone', 'lost-wallet'],
    heard: [],
  },
]

// A downloaded pack brings its own situations, pinned Quick Phrases and Help (src/packs/types.ts).
const pack = activePack()?.content

export const situations: Situation[] = pack ? (pack.situations as Situation[]) : koreanSituations

export const situationById = new Map(situations.map((s) => [s.id, s]))
export const clusterById = new Map(clusters.map((c) => [c.id, c]))

/** Every Expression id lookup can show: say/show forms (cluster forms included) and Heard ones, withheld ones never. */
export const core: ReadonlySet<string> = new Set(
  situations
    .flatMap((s) => [...s.items, ...s.heard])
    .flatMap((id) => {
      const c = clusterById.get(id)
      return c ? [...c.forms.map((f) => f.id), ...c.heard] : [id]
    })
    .filter((id) => !withheld.has(id)),
)

/**
 * The pinned Quick Phrases: repair first, then the most common urgent tasks (restroom, card, directions, help). Each
 * opens its show card in one tap.
 */
const koreanQuickPhrases = [
  'once-more', 'slowly-please', 'bathroom-where', 'card-ok', 'help-me-please', 'station-where', 'i-dont-understand',
  'speak-english', 'how-much', 'this-one-please', 'water-please', 'bill-please', 'im-lost', 'write-it-please',
  'excuse-me-attention', 'thank-you',
]

/**
 * Help: everyday assistance only, as show cards. Emergency calls, allergy, medicine and dosage lines are withheld until a
 * native review, and there is no phone-number directory.
 */
const koreanHelp: { title: string; ids: string[] }[] = [
  { title: 'Ask for help', ids: ['help-me-please', 'excuse-me-attention', 'just-a-moment'] },
  {
    title: 'When you don’t understand',
    ids: ['i-dont-understand', 'once-more', 'slowly-please', 'write-it-please', 'speak-english', 'dont-speak-korean'],
  },
  { title: 'Find your way', ids: ['im-lost', 'bathroom-where', 'pharmacy-where', 'station-where'] },
  { title: 'Something is lost', ids: ['lost-phone', 'lost-wallet'] },
]

export const quickPhrases = pack ? pack.quickPhrases : koreanQuickPhrases

export const helpSections = pack ? pack.help : koreanHelp

for (const s of situations) {
  for (const id of [...s.items, ...s.heard]) {
    if (!clusterById.has(id) && !expressionById.has(id)) throw new Error(`Unknown Quick Phrases id ${id} in ${s.id}`)
  }
}
