import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { bootPack } from '../packs/boot.ts'
import { packName, selectedPackId } from '../packs/registry.ts'
import { stored } from '../preview.ts'
import { recoveryStatus } from './recovery.ts'
import { resetPending, resumeReset, watchReset } from './reset.ts'
import { transition, wasAcknowledged } from './transition.ts'
import { keepOffline } from './worker.ts'

/** An ordinary start is quicker than this and shows nothing of the gate. */
const SHOW_AFTER_MS = 600

const Reference = lazy(async () => {
  const available = await bootPack(true)
  const { TransitionReference } = await import('./reference.tsx')
  return {
    default: () => <TransitionReference missing={available ? undefined : packName(selectedPackId())} />,
  }
})

/**
 * Someone whose history was just deleted, at the relaunch or by Reset Progress, has no Progress to be known by. They are
 * no newcomer, so they get Home and not the landing page (src/start.tsx).
 */
async function rememberLearner(generation: number) {
  if (!generation && !(await wasAcknowledged())) return
  try {
    localStorage.setItem(stored('lingo-lite.started'), '1')
  } catch {
    // Storage blocked: they see the landing page and start from there.
  }
}

async function start(generation: number) {
  await rememberLearner(generation)
  if (await bootPack()) {
    await import('../start.tsx')
    return
  }
  keepOffline()
  await import('../packs/recovery.tsx')
}

const Label = () => (__R12_FIXTURE__ ? <p>Disposable R12 fixture</p> : null)

function Gate() {
  const [notice, setNotice] = useState(false)
  const [busy, setBusy] = useState(true)
  const [slow, setSlow] = useState(false)
  const [problem, setProblem] = useState('')
  const [resetting, setResetting] = useState(false)
  const [reference, setReference] = useState(false)
  const usedReference = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const run = async (acknowledge = false) => {
    setBusy(true)
    setProblem('')
    try {
      if (await transition(acknowledge) === 'ready') {
        setResetting(await resetPending())
        const generation = await resumeReset()
        // A deferred reference view may have loaded a different catalogue. Start with a fresh module graph.
        if (usedReference.current) location.reload()
        else {
          watchReset(generation)
          gate.unmount()
          await start(generation)
        }
        return
      }
      setNotice(true)
    } catch (error) {
      console.warn('Lingo Lite: study is paused', error)
      setProblem(error instanceof Error ? error.message : 'Storage could not be verified')
      setNotice(false)
    }
    setBusy(false)
  }
  useEffect(() => {
    void run()
    const timer = setTimeout(() => setSlow(true), SHOW_AFTER_MS)
    return () => clearTimeout(timer)
  }, [])
  // Only someone who has used the app here before gets one of these, and what it starts must be able to finish offline.
  // A slow start can also be a newcomer's, who may only want to look at the landing page.
  const returning = notice || resetting || !!problem
  const shown = returning || slow
  useEffect(() => {
    if (shown) heading.current?.focus()
  }, [shown])
  useEffect(() => {
    if (returning) keepOffline()
  }, [returning])
  if (!shown) return null

  const title = resetting ? 'Finishing Reset Progress' : notice ? 'A new learning path' : problem ? 'Lingo Lite can’t open your progress' : 'Opening Lingo Lite'
  return (
    <main className="session">
      <div className="session-body">
        <h1 ref={heading} tabIndex={-1}>{title}</h1>
        <Label />
        {/* The approved wording (spec, One-time launch reset). */}
        {notice && <>
          <p>To start the new learning path, Lingo Lite will permanently delete your previous learning history on this device. This includes lesson and review progress, Conversation history, XP and Stars, streaks and achievements across your languages. Phrases you ignored will appear again.</p>
          <p>Your settings, Focus phrases, saved reference preferences and downloads will stay. Deleted history cannot be restored.</p>
        </>}
        {busy && <p role="status">{resetting ? 'Clearing progress on this device…' : 'Checking progress storage…'}</p>}
        {problem && <p className="notice" role="alert">{problem}. Study stays paused.</p>}
        {notice && <button type="button" className="primary-action" disabled={busy} onClick={() => void run(true)}>Continue to the new path</button>}
        {problem && <button type="button" className="primary-action" disabled={busy} onClick={() => void run()}>Retry</button>}
        <button type="button" className="secondary-action" aria-expanded={reference} onClick={() => { usedReference.current = true; setReference(!reference) }}>
          {reference ? 'Close reference' : 'Open reference'}
        </button>
        {reference && <Suspense fallback={<p role="status">Opening reference…</p>}><Reference /></Suspense>}
      </div>
    </main>
  )
}

function Recovery() {
  const [status, setStatus] = useState('Checking the saved transition…')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus()
    void recoveryStatus().then(setStatus, () => setStatus('The saved transition could not be verified.'))
  }, [])
  return (
    <main className="session">
      <div className="session-body">
        <h1 ref={heading} tabIndex={-1}>Lingo Lite recovery</h1>
        <Label />
        <p>Lessons and Stats are paused for now. This version changes nothing you have saved. Help and Phrasebook still work below.</p>
        <p>To go on learning, open Lingo Lite again when an update is out. History that was already deleted cannot be restored.</p>
        <p className="muted small" role="status">{status}</p>
        <Suspense fallback={<p role="status">Opening reference…</p>}><Reference /></Suspense>
      </div>
    </main>
  )
}

const gate = createRoot(document.getElementById('root')!)
if (__R12_RECOVERY__) keepOffline()
gate.render(__R12_RECOVERY__ ? <Recovery /> : <Gate />)
