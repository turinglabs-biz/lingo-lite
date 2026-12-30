import type { SettledDay, JournalEntry } from './streak.ts'

// Lifetime achievements, for every language together (R10; spec "Meaningful rewards and recall"). Pure: `newAwards` reads
// what is already saved and says which are missing. The store adds those in the transaction that counts practice. An
// award is only ever added: nothing here can change one, repeat it or take it back.
//
// There are three, and no thresholds of their own: the first practice day, the first freeze, and passing a whole
// published path. The longest streak is a record that streak.ts keeps, not an award.

/** What a finish says when its pass was the last one missing from a whole published path. Saved with the finish. */
export interface Completion {
  /** The edition of the path it completed. Lessons added later make another one. */
  edition: string
  /** The language's name then, because a language can be gone from the device later. */
  packName: string
}

export interface Award extends Partial<Completion> {
  /** `first-day`, `first-freeze` or `path:<pack>:<edition>`. */
  id: string
  /** The practice date it was earned on. */
  date: string
  /** The finish that earned it, as it is counted (finishKey in store.ts). */
  finish?: string
  pack?: string
}

export interface Evidence {
  /** Practice days, in any order. */
  days: readonly (Pick<SettledDay, 'date'> & { status?: SettledDay['status']; finish?: string })[]
  journal: readonly JournalEntry[]
  /** Every language's saved finishes, whether or not their dates are counted yet. */
  finishes: readonly { key: string; pack: string; date: string; at: number; passed: boolean; completes?: Completion }[]
}

export const pathAward = (pack: string, edition: string) => `path:${pack}:${edition}`

/**
 * What the learner has earned and `have` lacks. A path needs only its finish, so a wrong clock never delays it. The other
 * two follow from counted dates.
 */
export function newAwards({ days, journal, finishes }: Evidence, have: ReadonlySet<string>): Award[] {
  const out = new Map<string, Award>()
  const add = (award: Award) => { if (!have.has(award.id) && !out.has(award.id)) out.set(award.id, award) }

  const first = days.filter((d) => d.status === 'practised').sort((a, b) => a.date.localeCompare(b.date))[0]
  if (first) add({ id: 'first-day', date: first.date, ...(first.finish ? { finish: first.finish } : {}) })

  const freeze = journal.find((e) => e.type === 'grant')
  if (freeze) add({ id: 'first-freeze', date: freeze.date, ...(freeze.finish ? { finish: freeze.finish } : {}) })

  for (const f of [...finishes].sort((a, b) => a.at - b.at || a.key.localeCompare(b.key))) {
    if (f.passed && f.completes) add({ id: pathAward(f.pack, f.completes.edition), date: f.date, finish: f.key, pack: f.pack, ...f.completes })
  }
  return [...out.values()]
}

/** Whether passing this lesson now leaves none of the path unpassed. A lesson that can't be shown still has to be passed. */
export const completesPath = (path: readonly string[], passed: ReadonlySet<string>, lessonId: string) =>
  path.length > 0 && path.includes(lessonId) && path.every((id) => id === lessonId || passed.has(id))

/** An achievement in words. It says what was done, never what was learned. */
export const awardTitle = ({ id, packName, edition }: Award) =>
  id === 'first-day' ? 'First practice day' : id === 'first-freeze' ? 'First freeze earned' : `Path complete: ${packName}, edition ${edition}`

export const awardDetail = ({ id }: Award) =>
  id === 'first-day' ? 'You finished a full lesson.' : id === 'first-freeze' ? 'You practised on 7 days.' : 'You passed every lesson in this path.'
