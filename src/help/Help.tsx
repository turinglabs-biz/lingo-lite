import { createContext, lazy, Suspense, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { stopClip } from '../audio/player.ts'
import { expressionById } from '../catalog/index.ts'
import { helpSections } from '../catalog/essentials.ts'
import { findPhrases } from '../catalog/search.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import { PlayButtons } from '../components/PlayButtons.tsx'
import { ShowCard } from '../components/ShowCard.tsx'
import { PhraseResults } from '../screens/Phrasebook.tsx'
import { activePack } from '../packs/active.ts'
import { openReference, useReference } from '../reference.ts'

// Help (Ticket 09): one tap from every signed-in screen, including active lessons, reviews and Conversations. It opens
// as a modal over whatever is on screen, so nothing underneath unmounts: an answer in progress, a Conversation's turn
// and a lesson's step are all where the learner left them when Help closes. Help only shows and plays phrases; it
// never records an answer, touches a session or changes Progress.

// With the learning loop: Quiet's button, and what to say when Help can't open.
const LazyQuiet = __LEARNING_LOOP__ ? lazy(() => import('./QuietButton.tsx')) : null
const ReferenceNotice = __LEARNING_LOOP__ ? lazy(() => import('./ReferenceNotice.tsx')) : null
const useShowing = __LEARNING_LOOP__ ? useReference : () => {}

/** Quiet beside Help. A modal screen adds its own, as with HelpButton. */
export const QuietControl = () => LazyQuiet && <Suspense fallback={null}><LazyQuiet /></Suspense>

const listeners = new Set<() => void>()

/** Runs when Help opens, so playback that chains Clips (Watch) can stop instead of talking over Help. */
export function onHelpOpen(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

const OpenHelp = createContext<() => void>(() => {})

/** Provides Help to the whole app: the button and the dialog it opens. */
export function HelpProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const value = useMemo(
    () => () => {
      const show = () => {
        listeners.forEach((l) => l())
        stopClip()
        setOpen(true)
      }
      // A waiting lesson question first saves that Help was opened. If it can't, Help stays closed.
      if (__LEARNING_LOOP__) openReference(show)
      else show()
    },
    [],
  )
  useShowing(open)
  return (
    <OpenHelp.Provider value={value}>
      {children}
      <QuietControl />
      <HelpButton />
      {open && <HelpDialog onClose={() => setOpen(false)} />}
      {ReferenceNotice && <Suspense fallback={null}><ReferenceNotice /></Suspense>}
    </OpenHelp.Provider>
  )
}

/** The Help button, fixed at the top right of every screen. A modal screen (a lesson's full-screen card) adds its own. */
export function HelpButton() {
  const open = useContext(OpenHelp)
  return (
    <button type="button" className="help-button" onClick={open} aria-haspopup="dialog">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.8" />
        <path d="M9.6 9.4a2.5 2.5 0 0 1 4.8.9c0 1.7-2.4 2-2.4 3.7M12 17h.01" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      Help
    </button>
  )
}

export function HelpDialog({ onClose }: { onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [query, setQuery] = useState('')
  const [showing, setShowing] = useState<string | null>(null)
  const found = useMemo(() => findPhrases(query), [query])

  useEffect(() => {
    const el = dialog.current!
    if (!el.open) el.showModal?.()
    heading.current?.focus()
    return () => el.close?.()
  }, [])
  // Back from a show card lands on the list again, at its heading.
  useEffect(() => {
    if (!showing) heading.current?.focus({ preventScroll: true })
  }, [showing])

  const close = () => {
    stopClip()
    dialog.current?.close()
  }
  const back = () => {
    stopClip()
    setShowing(null)
  }
  const e = showing ? expressionById.get(showing) : undefined

  return (
    // Escape closes Help (the dialog's cancel), and so does Close; either way the screen underneath is as it was.
    // A close event that arrives after the dialog opened again (Strict Mode remounts) is stale and ignored.
    // Named by aria-label, not the heading: the heading is gone while a show card is open, and the dialog keeps its name.
    <dialog ref={dialog} className="help" aria-label="Help" onClose={() => { if (!dialog.current?.open) onClose() }}>
      {e ? (
        <div className="show-frame">
          <ShowCard expression={e} onClose={back} />
          <button type="button" className="secondary-action" onClick={back}>Back to Help</button>
          <QuietControl />
        </div>
      ) : (
        <div className="help-body">
          <header className="help-head">
            <h2 id="help-title" tabIndex={-1} ref={heading}>Help</h2>
            <QuietControl />
            <button type="button" className="secondary-action help-close" onClick={close}>Close</button>
          </header>
          <p className="muted small">Show a card or play it aloud. Closing Help takes you back to where you were.</p>
          <input
            type="search"
            className="search"
            aria-label="Search all quick phrases"
            placeholder={activePack()?.content.searchPlaceholder ?? 'Search English, romanization or 한글'}
            value={query}
            onChange={(ev) => setQuery(ev.target.value)}
            autoComplete="off"
          />
          {query.trim() ? (
            <>
              <PhraseResults found={found} onShow={setShowing} />
              {!found.groups.length && !found.heard.length && <p className="muted">Nothing matches “{query}”.</p>}
            </>
          ) : (
            helpSections.map((s) => (
              <div key={s.title} className="group">
                <h3>{s.title}</h3>
                <ul className="list">
                  {s.ids.map((id) => {
                    const ex = expressionById.get(id)!
                    return (
                      <li key={id} className="row">
                        <button type="button" className="row-main" onClick={() => setShowing(id)} aria-label={`Show ${ex.english} full screen`}>
                          <ExpressionView expression={ex} size="compact" />
                        </button>
                        <PlayButtons expressionId={id} />
                      </li>
                    )
                  })}
                </ul>
              </div>
            ))
          )}
          <p className="muted small help-scope">Everyday help only. This version has no emergency or allergy cards.</p>
        </div>
      )}
    </dialog>
  )
}
