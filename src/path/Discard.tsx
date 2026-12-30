import { useEffect, useRef, useState } from 'react'
import { discardRun } from './store.ts'

/** Ends a paused or blocked attempt, once the learner has seen what that costs. */
export function DiscardButton({ runId, onDiscarded }: { runId: string; onDiscarded?: () => void }) {
  const [asking, setAsking] = useState(false)
  return (
    <>
      <button type="button" className="secondary-action" onClick={() => setAsking(true)}>Discard attempt</button>
      {asking && <Confirm runId={runId} onClose={() => setAsking(false)} onDiscarded={onDiscarded} />}
    </>
  )
}

function Confirm({ runId, onClose, onDiscarded }: { runId: string; onClose: () => void; onDiscarded?: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const el = dialog.current!
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  const discard = async () => {
    setFailed(false)
    try {
      await discardRun(runId)
      onClose()
      onDiscarded?.()
    } catch {
      setFailed(true)
    }
  }
  return (
    // Escape keeps the attempt. A close event from a Strict Mode remount is stale and ignored.
    <dialog ref={dialog} className="path-leave" aria-labelledby="discard-title" onClose={() => { if (!dialog.current?.open) onClose() }}>
      <h2 id="discard-title">Discard this attempt?</h2>
      <p>You’ll get no score or daily credit for it. Answers you already gave still count for review scheduling.</p>
      {failed && <p className="notice" role="alert">Couldn’t discard it. Try again.</p>}
      <button type="button" className="primary-action" onClick={() => dialog.current?.close()}>Keep it</button>
      <button type="button" className="secondary-action" onClick={discard}>Yes, discard</button>
    </dialog>
  )
}
