// O5: optional delayed-recall evidence (spec.md "O5", test M14). FIXTURES ONLY.
// The thresholds of 48 hours and 30 days are candidates, not launch commitments, and nothing here is shown to a learner.
// The app does not save when a phrase was last seen before an answer, so real evidence could not be derived today.
// Every observation is invented by src/path/delayed-recall.test.ts. Nothing in the app imports this, and it opens no
// storage.

const HOUR = 3_600_000

export const THRESHOLDS = { '48h': 48 * HOUR, '30d': 30 * 24 * HOUR } as const

type Seen = {
  pack: string
  phrase: string
  /** When it happened. Left out when nobody recorded it. */
  at?: number
}

/** Anything that showed the learner the phrase without being an answer. */
export type Exposure = Seen & { type: 'teaching' | 'correction' | 'watch' | 'replay' }

/** An answer is also an exposure: it resets the gap for whatever comes after it, in every Direction. */
export type Answer = Seen & {
  type: 'answer'
  direction: 'speak' | 'listen' | 'see'
  /** `choice`: picked from written or heard options. `unaided`: produced with no options, then checked. */
  check: 'choice' | 'unaided'
  /** The first answer in its attempt. */
  first: boolean
  /** It counted towards the result. */
  deciding: boolean
  correct: boolean
  /** Help or any other assistance. */
  assisted: boolean
  /** The scene alone gave the answer away. */
  contextualGuess: boolean
  /** Asked again in the same sitting. */
  retry: boolean
  /** The recording really played and was heard. Only a `listen` answer needs it. */
  heard?: boolean
}

export type Observations = {
  /** In the order they happened. */
  events: readonly (Exposure | Answer)[]
  /** The scheduler's modelled chance of remembering, by `<pack>:<phrase>`. It may fall. */
  estimates?: Readonly<Record<string, number>>
  /** Passed lessons, as `<pack>:<lesson>`. */
  passes?: readonly string[]
}

/** Four different claims, never added together. Award ids are `<claim>:<pack>:<phrase>:<threshold>`. */
export type Evidence = {
  checkedRecognition: string[]
  unaidedRecall: string[]
  estimates: Record<string, number>
  passes: string[]
}

const counts = (a: Answer) =>
  a.first && a.deciding && a.correct && !a.assisted && !a.contextualGuess && !a.retry &&
  (a.direction !== 'listen' || a.heard === true)

export function delayedEvidence({ events, estimates = {}, passes = [] }: Observations): Evidence {
  // Awards are only ever added, so a later lapse takes nothing back.
  const recognition = new Set<string>()
  const recall = new Set<string>()
  /** The latest exposure of each phrase in each pack; `undefined` once any of them has no time. */
  const lastSeen = new Map<string, number | undefined>()
  for (const e of events) {
    const key = `${e.pack}:${e.phrase}`
    const known = lastSeen.has(key)
    const before = lastSeen.get(key)
    if (e.type === 'answer' && counts(e) && e.at !== undefined && before !== undefined) {
      const [claim, awards] = e.check === 'unaided' ? (['recall', recall] as const) : (['recognition', recognition] as const)
      for (const [name, wait] of Object.entries(THRESHOLDS)) if (e.at - before >= wait) awards.add(`${claim}:${key}:${name}`)
    }
    // Read the earlier time first, then record this one.
    const unknown = e.at === undefined || (known && before === undefined)
    lastSeen.set(key, unknown ? undefined : Math.max(e.at!, before ?? e.at!))
  }
  return {
    checkedRecognition: [...recognition],
    unaidedRecall: [...recall],
    estimates: { ...estimates },
    passes: [...passes],
  }
}
