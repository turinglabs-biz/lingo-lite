import { setQuiet, useQuietSetting } from '../quiet.ts'
import './quiet.css'

/** Quiet, beside Help on every screen. Loaded only in the preview (Help.tsx). Its shape changes as well as its color. */
export default function QuietButton() {
  const on = useQuietSetting()
  return (
    <button type="button" role="switch" aria-checked={on} className="quiet-button" title={on ? 'Quiet is on' : 'Quiet is off'} onClick={() => setQuiet(!on)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 10v4h3l4 4V6L7 10z" />
        {on ? <path d="M15 9.5l5 5M20 9.5l-5 5" /> : <path d="M15 9.5a4 4 0 0 1 0 5M17.5 7a8 8 0 0 1 0 10" />}
      </svg>
      Quiet
    </button>
  )
}
