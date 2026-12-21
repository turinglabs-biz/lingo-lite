import { activePack } from '../packs/active.ts'
import { expressionById, type Expression } from './index.ts'

/**
 * A grouped lookup result: near-identical forms shown together as one result, each with its own register note and
 * recording. Grouping is display only. Every form keeps its own id and Progress; nothing is merged.
 */
export interface Cluster {
  id: string
  title: string
  /** Extra English search words that find the cluster. */
  aliases: string[]
  /** Forms to say, most useful first, each with a note on where it fits. */
  forms: { id: string; note: string }[]
  /** What staff say that the forms answer: listen only. May be empty. */
  heard: string[]
}

const koreanClusters: Cluster[] = [
  {
    // One result for pointing and asking, not three near-identical cards (spec: this-one, this-one-please, give-me-please).
    id: 'this-one-please-group',
    title: 'This one, please',
    aliases: ['point', 'i want this', 'i’ll have this', 'that one', 'give me', 'want'],
    forms: [
      { id: 'this-one-please', note: 'Point and say the whole line. Works at a menu, a counter or a ticket desk.' },
      { id: 'this-one', note: 'Just 이거 while pointing, or as the answer to “Which one?”' },
      { id: 'give-me-please', note: 'Put 주세요 after any item to ask for it politely, as in 물 주세요, water please.' },
    ],
    heard: [],
  },
  {
    id: 'for-here-to-go',
    title: 'For here / To go',
    aliases: ['takeaway', 'take away', 'takeout', 'take out', 'eat in', 'dine in', 'stay'],
    forms: [
      { id: 'to-go', note: 'A polite request that works anywhere. In a restaurant 포장 means takeout; in a shop it means gift-wrapping.' },
      { id: 'eat-here', note: 'A full sentence, “I’ll eat here.” Works at restaurants and cafés.' },
      { id: 'for-here', note: 'The usual short answer to 드시고 가세요? at a café counter, for drinks too.' },
      { id: 'take-away', note: '“I’ll take it with me.” A natural answer at a café counter.' },
    ],
    heard: ['for-here-heard'],
  },
]

/** Clusters are Korean lookup data; a downloaded pack has none today. */
export const clusters: Cluster[] = activePack() ? [] : koreanClusters

/** Every id that only appears inside its cluster, never as a result of its own. */
export const clustered = new Set(clusters.flatMap((c) => [...c.forms.map((f) => f.id), ...c.heard]))

/** A form as the cluster shows it: its own text and recording, with the cluster's register note. */
export const clusterForm = (form: Cluster['forms'][number]): Expression => ({ ...expressionById.get(form.id)!, usageNote: form.note })

export const clusterMembers = (c: Cluster) => [...c.forms.map((f) => f.id), ...c.heard].map((id) => expressionById.get(id)!)
