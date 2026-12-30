import { useEffect, useState } from 'react'
import { activePackId, KOREAN } from './active.ts'
import { download, downloadablePacks, selectPack } from './registry.ts'
import type { InstallState } from './types.ts'
import { useInstallStates } from './useInstallStates.ts'

// Language in Settings. What is installed and ready offline is shown on its own line, apart from which language is in
// use; a pack can be chosen only once its download has passed its checks. Korean is built in and needs no download,
// so a Korean user never has to pick anything.

/** Korean is installed with the app: it is ready offline once the app's service worker has saved everything. */
function useKoreanOffline() {
  const [ready, setReady] = useState(false)
  useEffect(() => {
    let live = true
    navigator.serviceWorker?.ready.then(() => live && setReady(true))
    return () => {
      live = false
    }
  }, [])
  return ready
}

function status(state: InstallState | undefined): string {
  if (!state) return 'Not downloaded'
  if (state.state === 'downloading') return state.total ? `Downloading · ${state.done} of ${state.total} files` : 'Downloading…'
  if (state.state === 'failed') return `Download failed · ${state.error}`
  return `Ready offline · ${Math.max(1, Math.round(state.bytes / 1024))} KB`
}

export function LanguageSettings() {
  const states = useInstallStates()
  const koreanReady = useKoreanOffline()
  const active = activePackId()
  const choose = (id: string) =>
    active === id ? (
      <span className="muted small">In use</span>
    ) : (
      <button type="button" onClick={() => selectPack(id)} aria-label={`Use ${id === KOREAN ? 'Korean' : downloadablePacks.find((p) => p.id === id)?.name}`}>
        Use
      </button>
    )
  return (
    <>
      <h2>Language</h2>
      <ul className="list languages" aria-label="Languages">
        <li className="row" data-pack={KOREAN}>
          <span>
            Korean
            <span className="muted small block pack-status">{koreanReady ? 'Built in · ready offline' : 'Built in · saving for offline use…'}</span>
          </span>
          {choose(KOREAN)}
        </li>
        {downloadablePacks.map((p) => {
          const state = states.get(p.id)
          return (
            <li key={p.id} className="row" data-pack={p.id}>
              <span>
                {p.name}
                <span className="muted small block pack-status" role="status">{status(state)}</span>
              </span>
              {state?.state === 'ready' ? (
                choose(p.id)
              ) : state?.state === 'downloading' ? null : (
                <button type="button" onClick={() => download(p)} aria-label={`${state?.state === 'failed' ? 'Retry' : 'Download'} ${p.name}`}>
                  {state?.state === 'failed' ? 'Retry' : 'Download'}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </>
  )
}
