import { useLiveQuery } from 'dexie-react-hooks'
import { useMemo, useSyncExternalStore } from 'react'
import { expressions as koreanExpressions } from '../../catalog/catalog.ts'
import { koreanWithheld } from '../catalog/withheld.ts'
import { progressOf } from '../db.ts'
import type { Progress } from '../progress/useProgress.ts'
import { activePackId, KOREAN } from './active.ts'
import { downloadablePacks, installStore } from './registry.ts'
import { sharedStats, type PackProgress, type SharedStats } from './stats.ts'

/** Korean Expressions Stats may count: every one in the Catalog except those withheld for native review. */
const koreanCountable: ReadonlySet<string> = new Set(koreanExpressions.map((e) => e.id).filter((id) => !koreanWithheld.has(id)))

const countable = (pack: string) => (pack === KOREAN ? koreanCountable : undefined)

/** Every pack's install state, live. */
export function useInstallStates() {
  const store = installStore()
  const snapshot = () => JSON.stringify(downloadablePacks.map((p) => store.get(p.id) ?? null))
  const json = useSyncExternalStore(store.subscribe, snapshot)
  return useMemo(() => new Map(downloadablePacks.map((p, i) => [p.id, JSON.parse(json)[i] ?? undefined])), [json])
}

/** Packs other than the active one whose Progress feeds Stats: Korean, and any pack this device has started to install. */
function useOtherPacks(): string[] {
  const states = useInstallStates()
  return [KOREAN, ...downloadablePacks.map((p) => p.id).filter((id) => states.get(id))].filter((id) => id !== activePackId())
}

/**
 * The one Stats view: Practice time, Phrases learned, XP and the Streak across every pack. The active pack's rows are
 * the ones Progress already read; only other packs are read here (none while Korean is the only pack). Undefined while
 * loading.
 */
export function useSharedStats(progress: Progress | undefined): SharedStats | undefined {
  const others = useOtherPacks()
  const rest = useLiveQuery(
    (): Promise<PackProgress[]> =>
      Promise.all(
        others.map(async (pack) => {
          const db = progressOf(pack)
          const [cards, sessions, answers] = await Promise.all([db.cards.toArray(), db.sessions.toArray(), db.answers.toArray()])
          return { pack, cards, sessions, answers, countable: countable(pack) }
        }),
      ),
    [others.join()],
  )
  return useMemo(() => {
    if (!progress || !rest) return undefined
    const active = activePackId()
    const own = { pack: active, cards: progress.storedCards, sessions: progress.sessions, answers: progress.answers, countable: countable(active) }
    return sharedStats([own, ...rest], progress.now)
  }, [progress, rest])
}
