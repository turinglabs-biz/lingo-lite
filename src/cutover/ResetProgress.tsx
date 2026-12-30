import { useState } from 'react'
import { stopSharing, useSharing } from '../analytics/analytics.ts'
import { beginReset } from './reset.ts'

export function ResetProgress() {
  const sharing = useSharing()
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState('')

  const confirm = async () => {
    setBusy(true)
    setProblem('')
    // First, so it is off even if the reset can't start.
    stopSharing()
    try {
      await beginReset()
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Reset Progress couldn’t start. Try again.')
      setBusy(false)
    }
  }

  return <li className="row danger-zone">
    <span>
      Reset Progress
      <span className="muted small block">Permanently deletes learning history and Focus across all languages, including streaks, freezes and achievements. Your settings and downloads stay.{sharing && ' Sharing usage counts is turned off.'}</span>
      {busy && <span className="small block" role="status">Starting Reset Progress…</span>}
      {problem && <span className="small block" role="alert">{problem}</span>}
    </span>
    {confirming ? <span className="confirm">
      <button type="button" disabled={busy} onClick={() => { setConfirming(false); setProblem('') }}>Cancel</button>
      <button type="button" className="danger" disabled={busy} onClick={() => void confirm()}>Delete everything</button>
    </span> : <button type="button" className="danger" onClick={() => setConfirming(true)}>Reset</button>}
  </li>
}
