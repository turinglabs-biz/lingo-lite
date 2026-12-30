import { useMemo, useSyncExternalStore } from 'react'
import { downloadablePacks, installStore } from './registry.ts'
import type { InstallState } from './types.ts'

/** Every pack's install state, live. */
export function useInstallStates(): Map<string, InstallState | undefined> {
  const store = installStore()
  const snapshot = () => JSON.stringify(downloadablePacks.map((p) => store.get(p.id) ?? null))
  const json = useSyncExternalStore(store.subscribe, snapshot)
  return useMemo(() => new Map(downloadablePacks.map((p, i) => [p.id, JSON.parse(json)[i] ?? undefined])), [json])
}
