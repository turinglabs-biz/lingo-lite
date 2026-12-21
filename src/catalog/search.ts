import { expressionById, type Expression, type TopicId } from './index.ts'
import { clusterMembers, type Cluster } from './clusters.ts'
import { clusterById, core, situations, type Situation, type SituationId } from './essentials.ts'
import { aliasesOf } from './lookup.ts'
import { withheld } from './withheld.ts'

/** A say/show result: one Expression, or one grouped result whose forms never appear on their own. */
export type Item = { kind: 'phrase'; expression: Expression } | { kind: 'cluster'; cluster: Cluster }

export interface Group {
  situation: Situation
  items: Item[]
  /** Browse only: what you may hear in this situation, listen only. */
  heard: Expression[]
}

export interface Found {
  /** Say/show results by situation, Basics first. */
  groups: Group[]
  /** Search only: matching Heard Expressions, after every say/show result. Listen only: no Show, no Echo. */
  heard: Expression[]
}

// English and aliases ignore case, accents and punctuation; romanization also ignores hyphens and spaces.
const fold = (s: string) =>
  s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[-?!.,'’“”/()…]/g, ' ').replace(/\s+/g, ' ').trim()
const compact = (s: string) => fold(s).replace(/ /g, '')
const hangulOnly = (s: string) => s.normalize('NFC').replace(/[\s?!.,]/g, '')
// A forgiving pronunciation aid for a second pass: k/g, t/d, p/b, ch/j, r/l, eo/o, eu/u and doubled letters match.
const loose = (s: string) =>
  compact(s).replace(/eo/g, 'o').replace(/eu/g, 'u').replace(/ch/g, 'j').replace(/k/g, 'g').replace(/t/g, 'd')
    .replace(/p/g, 'b').replace(/l/g, 'r').replace(/(.)\1+/g, '$1')

function matcher(query: string) {
  const q = fold(query)
  const qCompact = q.replace(/ /g, '')
  const qHangul = hangulOnly(query)
  const exact = (e: Expression) =>
    fold(e.english).includes(q) ||
    aliasesOf(e.id).some((a) => fold(a).includes(q)) ||
    compact(e.romanization).includes(qCompact) ||
    (!!qHangul && hangulOnly(e.hangul).includes(qHangul))
  const qLoose = loose(query)
  const near = (e: Expression) => qLoose.length >= 3 && /^[a-z ]+$/.test(q) && loose(e.romanization).includes(qLoose)
  return { q, exact, near }
}

const phrase = (id: string) => expressionById.get(id)!
const visible = (id: string) => core.has(id) && !withheld.has(id)

/**
 * What lookup shows. With no query it browses every situation (an Expression may sit under several) with its "You may
 * hear" lines. A query finds each core Expression or cluster once, under its first situation, and lists Heard matches
 * last. Omitted and withheld Expressions are never returned. A second, looser romanization pass runs only when the
 * first finds nothing. Lookup never changes Progress.
 */
export function findPhrases(query: string, { situation = null, topic = null }: { situation?: SituationId | null; topic?: TopicId | null } = {}): Found {
  const inScope = (s: Situation) => !situation || s.id === situation
  const inTopic = (e: Expression) => !topic || e.topic === topic
  const { q, exact, near } = matcher(query)
  const run = (matches: (e: Expression) => boolean): Found => {
    const seen = new Set<string>()
    const groups: Group[] = []
    const heard: Expression[] = []
    for (const s of situations.filter(inScope)) {
      const items: Item[] = []
      for (const id of s.items) {
        const cluster = clusterById.get(id)
        if (cluster) {
          const members = clusterMembers(cluster).filter((e) => visible(e.id) && inTopic(e))
          const hit = !q || members.some(matches) || [cluster.title, ...cluster.aliases].some((a) => fold(a).includes(q))
          if (members.length && hit && (!q || !seen.has(id))) items.push({ kind: 'cluster', cluster })
          if (hit) seen.add(id)
          continue
        }
        const e = phrase(id)
        if (!visible(id) || !inTopic(e) || (q && (seen.has(id) || !matches(e)))) continue
        seen.add(id)
        items.push({ kind: 'phrase', expression: e })
      }
      const sHeard = s.heard.map(phrase).filter((e) => visible(e.id) && inTopic(e))
      if (q) heard.push(...sHeard.filter((e) => !seen.has(e.id) && matches(e) && seen.add(e.id)))
      if (items.length || (!q && sHeard.length)) groups.push({ situation: s, items, heard: q ? [] : sHeard })
    }
    return { groups, heard }
  }
  const found = run(exact)
  if (!q || found.groups.length || found.heard.length) return found
  return run(near)
}

/** Every Expression id a result shows, in order: cluster forms and their Heard lines included. For tests and counts. */
export function shownIds(found: Found): string[] {
  return [
    ...found.groups.flatMap((g) => [
      ...g.items.flatMap((i) => (i.kind === 'phrase' ? [i.expression.id] : clusterMembers(i.cluster).map((e) => e.id))),
      ...g.heard.map((e) => e.id),
    ]),
    ...found.heard.map((e) => e.id),
  ]
}

/** The say/show hits standing on their own (no cluster forms, no Heard lines), in order. */
export function phraseIds(found: Found): string[] {
  return found.groups.flatMap((g) => g.items.flatMap((i) => (i.kind === 'phrase' ? [i.expression.id] : [])))
}

/** The grouped results, as `situation:cluster`. */
export function clusterIds(found: Found): string[] {
  return found.groups.flatMap((g) => g.items.flatMap((i) => (i.kind === 'cluster' ? [`${g.situation.id}:${i.cluster.id}`] : [])))
}
