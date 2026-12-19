import { useEffect, useReducer, useState } from 'react'
import type { Expression } from '../catalog/index.ts'
import { Board } from './Board.tsx'
import { modes, type ShopMode } from './checkout.ts'
import { Checkout, startCheckout } from './Checkout.tsx'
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

type Lookup = 'home' | 'shop'
type Page = 'board' | Lookup | 'practice' | 'numbers' | ShopMode | { expression: Expression; from: Lookup }

type Session = { page: Page; completed: Readonly<Record<string, boolean>> }

function isShopMode(page: Page): page is ShopMode {
  return typeof page === 'string' && Object.hasOwn(modes, page)
}

export function navigate(state: Session, action: Page | 'numbers-passed'): Session {
  if (action === 'numbers-passed') {
    return state.page === 'numbers' ? { ...state, completed: { ...state.completed, numbers: true } } : state
  }
  return { ...state, page: action }
}

// This session has one completion marker. There is no shared progress store or implicit course order.
export function Preview({ installed, shop = false }: { installed: boolean; shop?: boolean }) {
  const [{ page, completed }, dispatch] = useReducer(navigate, {
    page: shop ? 'shop' : installed ? 'home' : 'board',
    completed: {},
  })
  const [queries, setQueries] = useState({ home: '', shop: '' })
  const isMode = isShopMode(page)
  const back = typeof page === 'object' ? page.from : isMode ? 'shop' : 'home'
  function open(next: Page) {
    stop()
    if (next === 'guided' || next === 'free') startCheckout()
    if (next === 'shop' || next === 'home') history.replaceState(null, '', next === 'shop' ? '#shop' : '#phrases')
    dispatch(next)
  }
  return (
    <>
      <header className="brand">
        {page === 'home' || page === 'board' ? (
          <b>Lingo Lite</b>
        ) : (
          <button onClick={() => open(back)}>
            <span aria-hidden="true">←</span> {back === 'shop' ? 'Shop and pay' : 'Train phrases'}
          </button>
        )}
        <small>KR · Preview</small>
      </header>
      {page === 'board' ? (
        <Board enter={() => open('home')} shop={() => open('shop')} />
      ) : (
        <>
          <div hidden={page !== 'home' && page !== 'shop'}>
            <Offline />
          </div>
          {(page === 'home' || page === 'shop') && (
            <Home
              shop={page === 'shop'}
              query={queries[page]}
              setQuery={(value) => setQueries({ ...queries, [page]: value })}
              show={(expression) => open({ expression, from: page })}
              open={open}
              counted={!!completed.numbers}
            />
          )}
          {typeof page === 'object' && <Show expression={page.expression} />}
          {isMode && (
            <main className="shop-practice">
              <Checkout mode={page} open={open} />
            </main>
          )}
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
