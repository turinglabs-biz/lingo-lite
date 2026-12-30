import { useEffect, useRef } from 'react'
import { forgetRefused, retryReference, useReferenceProblem } from '../reference.ts'
import './reference.css'

/** Why Help or other phrases stay closed. Loaded only in the preview (Help.tsx). */
export default function ReferenceNotice() {
  const problem = useReferenceProblem()
  return problem && <Notice key={problem} canLeave={problem === 'refused'} />
}

function Notice({ canLeave }: { canLeave: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    if (!el.open) el.showModal()
    return () => el.close()
  }, [])
  return (
    // Phrases already on screen stay covered until the save works, so that notice can't be dismissed. It retries by itself.
    <dialog
      ref={dialog}
      className="reference-notice"
      aria-labelledby="reference-notice-title"
      onCancel={(e) => { if (!canLeave) e.preventDefault() }}
      onClose={() => { if (canLeave && !dialog.current?.open) forgetRefused() }}
    >
      <h2 id="reference-notice-title">Couldn’t save</h2>
      <p>A lesson question may be waiting. Phrases stay closed until the app can save that you looked them up.</p>
      <button type="button" className="primary-action" onClick={retryReference}>Retry save</button>
      {canLeave && <button type="button" className="secondary-action" onClick={() => dialog.current?.close()}>Not now</button>}
    </dialog>
  )
}
