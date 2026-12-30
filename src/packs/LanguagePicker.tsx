import { useEffect, useRef, useState } from 'react'
import { activePackId, KOREAN } from './active.ts'
import { download, downloadablePacks, packName } from './registry.ts'
import { switchPack, type SwitchProblem } from './switch.ts'
import type { InstallState, PackDescriptor } from './types.ts'
import { useInstallStates } from './useInstallStates.ts'
import './language.css'

// The language in use, and one tap to change it. A download only makes a pack ready: switching is always a tap of its own.

const flagOf = (id: string) => (id === KOREAN ? '🇰🇷' : downloadablePacks.find((p) => p.id === id)?.flag)

function Flag({ id }: { id: string }) {
  const flag = flagOf(id)
  return flag ? <span aria-hidden="true">{flag}</span> : null
}

export default function LanguageButton() {
  const [open, setOpen] = useState(false)
  const active = activePackId()
  return (
    <>
      <button type="button" className="language-button" aria-label={`Language, ${packName(active)}`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Flag id={active} />
        <span>{packName(active)}</span>
      </button>
      {open && <Picker active={active} onClose={() => setOpen(false)} />}
    </>
  )
}

interface RowsProps {
  active: string
  states: Map<string, InstallState | undefined>
  opening?: string
  onSwitch(id: string): void
  onDownload(pack: PackDescriptor): void
}

export function LanguageRows({ active, states, opening, onSwitch, onDownload }: RowsProps) {
  return (
    <ul className="list" aria-label="Languages">
      {[KOREAN, ...downloadablePacks.map((p) => p.id)].map((id) => {
        const pack = downloadablePacks.find((p) => p.id === id)
        const state = states.get(id)
        const name = packName(id)
        let status = 'Not downloaded'
        let action: string | undefined = `Download ${name}`
        if (id === active) [status, action] = ['In use', undefined]
        else if (id === opening) [status, action] = ['Opening…', `Switch to ${name}`]
        else if (id === KOREAN || state?.state === 'ready') [status, action] = ['Ready offline', `Switch to ${name}`]
        else if (state?.state === 'downloading') [status, action] = [state.total ? `Downloading · ${state.done} of ${state.total} files` : 'Downloading…', undefined]
        else if (state?.state === 'failed') [status, action] = [`Unavailable · ${state.error}`, `Retry ${name}`]
        const ready = id === KOREAN || state?.state === 'ready'
        return (
          <li key={id} className="row" data-pack={id}>
            <Flag id={id} />
            <span className="language-text">
              {name}
              <span className="muted small block" role={id === opening || state?.state === 'downloading' ? 'status' : undefined}>{status}</span>
            </span>
            {action && (
              <button type="button" aria-disabled={id === opening || undefined} onClick={() => (ready ? onSwitch(id) : onDownload(pack!))}>
                {action}
              </button>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function Picker({ active, onClose }: { active: string; onClose(): void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const states = useInstallStates()
  const [opening, setOpening] = useState<string>()
  const [problem, setProblem] = useState<{ id: string; kind: SwitchProblem }>()
  // Only the newest switch is wanted. The ref also stops a second tap before the screen has caught up.
  const wanted = useRef<{ id?: string; turn: number }>({ turn: 0 })

  const cancel = () => {
    wanted.current = { turn: wanted.current.turn + 1 }
    setOpening(undefined)
    setProblem(undefined)
  }
  useEffect(() => {
    const el = dialog.current!
    if (!el.open) el.showModal()
    heading.current!.focus()
    return () => {
      wanted.current = { turn: wanted.current.turn + 1 }
      el.close()
    }
  }, [])

  const switchTo = async (id: string) => {
    if (wanted.current.id === id) return
    cancel()
    const turn = wanted.current.turn
    wanted.current.id = id
    setOpening(id)
    const kind = await switchPack(id, () => wanted.current.turn === turn)
    // Without a problem the app is reloading, so "Opening…" stays up.
    if (!kind || wanted.current.turn !== turn) return
    cancel()
    setProblem({ id, kind })
  }
  // The close event arrives a moment late, so the switch is called off right at the tap or Escape.
  const stay = () => {
    cancel()
    dialog.current?.close()
  }

  return (
    // A close event from a Strict Mode remount is stale and ignored.
    <dialog ref={dialog} className="language-picker" aria-label="Choose a language" onCancel={cancel} onClose={() => { if (!dialog.current?.open) { cancel(); onClose() } }}>
      <h2 ref={heading} tabIndex={-1}>Language</h2>
      {problem && problem.kind !== 'cancelled' && (
        <p className="notice" role="alert">
          {problem.kind === 'unavailable' ? `${packName(problem.id)} isn’t available on this device right now.` : 'Couldn’t save your place, so nothing changed. Try again.'}
        </p>
      )}
      <LanguageRows active={active} states={states} opening={opening} onSwitch={switchTo} onDownload={(pack) => { cancel(); void download(pack) }} />
      <button type="button" className="secondary-action" onClick={stay}>Stay in {packName(active)}</button>
    </dialog>
  )
}
