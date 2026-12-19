import { useEffect, useReducer, useState } from 'react'
import type { Expression } from '../catalog/index.ts'
import { Board } from './Board.tsx'
import { Home, Show } from './Lookup.tsx'
import { Numbers } from './Numbers.tsx'
import { Practice } from './Practice.tsx'
import { savePreview } from './offline.ts'
import { stop } from './playback.tsx'

function Offline() {
  const [ready, setReady] = useState<boolean>()
  function save() {
    setReady(undefined)
    savePreview().then(setReady)
  }
  useEffect(save, [])
  return (
    <div role="status" className="offline">
      {ready === undefined ? (
        'Saving for offline use…'
      ) : ready ? (
        'Saved for offline use'
      ) : (
        <>
          Offline save failed. <button onClick={save}>Retry</button>
        </>
      )}
    </div>
  )
}

type Page = 'board' | 'home' | 'practice' | 'numbers' | Expression

type Session = { page: Page; completed: Readonly<Record<string, boolean>> }

export function navigate(state: Session, action: Page | 'numbers-passed'): Session {
  if (action === 'numbers-passed') {
    return state.page === 'numbers' ? { ...state, completed: { ...state.completed, numbers: true } } : state
  }
  return { ...state, page: action }
}

// This session has one completion marker. There is no shared progress store or implicit course order.
export function Preview({ installed }: { installed: boolean }) {
  const [{ page, completed }, dispatch] = useReducer(navigate, { page: installed ? 'home' : 'board', completed: {} })
  const [query, setQuery] = useState('')
  function open(next: Page) {
    stop()
    dispatch(next)
  }
  function home() {
    history.replaceState(null, '', '#phrases')
    open('home')
  }
  return (
    <>
      <header className="brand">
        {page === 'home' || page === 'board' ? (
          <b>Lingo Lite</b>
        ) : (
          <button onClick={home}>
            <span aria-hidden="true">←</span> Train phrases
          </button>
        )}
        <small>KR · Preview</small>
      </header>
      {page === 'board' ? (
        <Board enter={home} />
      ) : (
        <>
          <div hidden={page !== 'home'}>
            <Offline />
          </div>
          {page === 'home' && <Home query={query} setQuery={setQuery} show={open} open={open} counted={!!completed.numbers} />}
          {typeof page === 'object' && <Show expression={page} />}
          {page === 'practice' && (
            <main>
              <Practice count={() => open('numbers')} />
            </main>
          )}
          {page === 'numbers' && (
            <main>
              <Numbers passed={() => dispatch('numbers-passed')} />
            </main>
          )}
        </>
      )}
    </>
  )
}
