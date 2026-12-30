import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { KOREAN } from './active.ts'
import { download, downloadablePacks, packName, selectedPackId } from './registry.ts'
import { packWorks, switchPack } from './switch.ts'
import { useInstallStates } from './useInstallStates.ts'

// The chosen language can't start (R06). It stays chosen, under its own name, until it works again or the learner picks
// another one that does. No database is opened here, because no language is running.

const nothingToHold = async () => {}

function Recovery({ id }: { id: string }) {
  const name = packName(id)
  const pack = downloadablePacks.find((p) => p.id === id)
  const states = useInstallStates()
  const state = states.get(id)
  const heading = useRef<HTMLHeadingElement>(null)
  /** The language being opened now. Choosing another one replaces it. */
  const target = useRef('')
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  useEffect(() => heading.current?.focus(), [])

  const open = async (to: string) => {
    if (target.current === to) return
    target.current = to
    setBusy(to)
    setProblem('')
    const wanted = () => target.current === to
    // Its files may only have been out of reach for a moment, so they are read again before anything is downloaded.
    if (to === id && pack && !(await packWorks(id))) await download(pack)
    if (!wanted()) return
    const failed = await switchPack(to, wanted, nothingToHold)
    if (!failed || !wanted()) return
    target.current = ''
    setBusy('')
    setProblem(failed === 'unsaved' ? 'Couldn’t save your choice. Try again.' : `${packName(to)} still can’t open.`)
  }

  const others = [KOREAN, ...downloadablePacks.map((p) => p.id)].filter((p) => p !== id && (p === KOREAN || states.get(p)?.state === 'ready'))
  return (
    <main className="session">
      <div className="session-body">
        <h1 tabIndex={-1} ref={heading}>{name} can’t open</h1>
        <p>Some of its files aren’t on this device. It is still your language, and your progress in it is kept.</p>
        <p role="status">
          {!busy ? '' : state?.state === 'downloading' && busy === id && state.total ? `Downloading · ${state.done} of ${state.total} files` : `Opening ${packName(busy)}…`}
        </p>
        {problem && <p className="notice" role="alert">{problem} {state?.state === 'failed' && state.error}</p>}
        {pack && <button type="button" className="primary-action" aria-disabled={busy === id} onClick={() => open(id)}>Retry {name}</button>}
        {others.map((other) => <button key={other} type="button" className="secondary-action" onClick={() => open(other)}>Switch to {packName(other)}</button>)}
      </div>
    </main>
  )
}

createRoot(document.getElementById('root')!).render(<StrictMode><Recovery id={selectedPackId()} /></StrictMode>)
