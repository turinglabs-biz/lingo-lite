import { useState } from 'react'
import { EchoSettings } from '../echo/EchoSettings.tsx'
import { activePack } from '../packs/active.ts'
import { LanguageSettings } from '../packs/LanguageSettings.tsx'
import { resetProgress } from '../progress/store.ts'
import { updateSettings, useSettings } from '../settings.ts'

export function SettingsScreen({ onOpenEchoLab }: { onOpenEchoLab: () => void }) {
  const { hangulFirst } = useSettings()
  const korean = !activePack()
  const [confirming, setConfirming] = useState(false)
  return (
    <section className="screen">
      <h1>Settings</h1>
      <LanguageSettings />
      <ul className="list">
        {korean && <li>
          <label className="row toggle">
            <span>
              Show Hangul first
              <span className="muted small block">Romanization becomes the subtle line instead.</span>
            </span>
            <input id="hangul-first" type="checkbox" checked={hangulFirst} onChange={(e) => updateSettings({ hangulFirst: e.target.checked })} />
          </label>
        </li>}
        {/* Echo is Korean-only (ADR 0004). */}
        {korean && <EchoSettings />}
        {korean && <li>
          <button type="button" className="row" onClick={onOpenEchoLab}>
            <span>
              Echo lab
              <span className="muted small block">Echo in detail: raw scores, each sound's rating, timings and your recordings.</span>
            </span>
            <span className="muted" aria-hidden="true">
              ›
            </span>
          </button>
        </li>}
        <li className="row danger-zone">
          <span>
            Reset Progress
            <span className="muted small block">Deletes all answers, schedules, Stars and stats on this device, in every language.</span>
          </span>
          {!confirming ? (
            <button type="button" className="danger" onClick={() => setConfirming(true)}>
              Reset
            </button>
          ) : (
            <span className="confirm">
              <button type="button" onClick={() => setConfirming(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="danger"
                onClick={async () => {
                  await resetProgress()
                  setConfirming(false)
                }}
              >
                Delete everything
              </button>
            </span>
          )}
        </li>
      </ul>
      <p className="muted small about">Lingo Lite · everything stays on this device.</p>
    </section>
  )
}
