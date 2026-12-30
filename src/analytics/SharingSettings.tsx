import { useEffect, useState } from 'react'
import { sharingAvailable, startSharing, stopSharing, useSharing } from './analytics.ts'

/**
 * The only place that asks. It is there when this server can pass counts on, and always while sharing is on, so it can be
 * turned off offline too.
 */
export function SharingSettings() {
  const sharing = useSharing()
  const [available, setAvailable] = useState(false)
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    let live = true
    void sharingAvailable().then((yes) => { if (live) setAvailable(yes) })
    return () => {
      live = false
    }
  }, [])
  if (!available && !sharing) return null
  return (
    <li>
      <label className="row toggle">
        <span>
          Share usage counts
          <span id="sharing-about" className="muted small block">
            Optional. Sends a count when you turn this on, when a lesson or review starts or finishes, and when opening, saving or sound fails. The first finish in each period also says roughly how long ago you turned this on.
          </span>
          <span className="muted small block">
            Never your phrases, answers, scores, streaks or language. Counts go through our server to PostHog in the EU with no ID and without your IP address. With few users, a count may still reflect one person’s use. Our server’s ordinary visit logs are separate and may include your IP address.
          </span>
          <span className="muted small block">
            Turning this off stops new counts. Nothing links a count to you, so we can’t find and delete the ones already sent.
          </span>
          {failed && <span className="small block" role="alert">Couldn’t save your choice, so sharing stays off.</span>}
        </span>
        <input
          id="share-usage"
          type="checkbox"
          aria-label="Share usage counts"
          aria-describedby="sharing-about"
          checked={sharing}
          onChange={(e) => {
            if (e.target.checked) setFailed(!startSharing())
            else {
              setFailed(false)
              stopSharing()
            }
          }}
        />
      </label>
    </li>
  )
}
