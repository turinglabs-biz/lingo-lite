import { useEffect, useReducer, useState } from 'react'
import type { Expression } from '../catalog/index.ts'
import { Board } from './Board.tsx'
import { modes, type ShopMode } from './checkout.ts'
import { Checkout, startCheckout } from './Checkout.tsx'
import { Home, Show } from './Lookup.tsx'
import { checkLesson, lessonById, type Completed, type LessonId, type Step } from './foundations.ts'
import { Lesson } from './Lesson.tsx'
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
type Page = 'board' | Lookup | 'practice' | LessonId | ShopMode | { expression: Expression; from: Lookup }
type Pick = { step: Exclude<Step, 'passed'>; pick: string }

type Session = { page: Page; completed: Readonly<Completed>; step?: Step }

function isShopMode(page: Page): page is ShopMode {
  return typeof page === 'string' && Object.hasOwn(modes, page)
}

// Opening any page restarts its lesson at study. Only both checks on a ready lesson add completion.
export function navigate(state: Session, action: Page | 'check' | Pick): Session {
  const lesson = lessonById(state.page)
  if (action === 'check') {
    return lesson?.checks && state.step !== 'listen' && state.step !== 'say' ? { ...state, step: 'listen' } : state
  }
  if (typeof action === 'object' && 'pick' in action) {
    if (!lesson || state.step !== action.step) return state
    const step = checkLesson(lesson, action.step, action.pick)
    if (step === state.step) return state
    const passed = step === 'passed' && lesson.status === 'ready'
    return { ...state, step, completed: passed ? { ...state.completed, [lesson.id]: true } : state.completed }
  }
  return { page: action, completed: state.completed }
}

// Completion lives in this session only. Lessons never write Expression Progress or gate lookup and practice.
export function Preview({ installed, shop = false }: { installed: boolean; shop?: boolean }) {
  const [{ page, completed, step }, dispatch] = useReducer(navigate, {
    page: shop ? 'shop' : installed ? 'home' : 'board',
    completed: {},
  })
  const [queries, setQueries] = useState({ home: '', shop: '' })
  const isMode = isShopMode(page)
  const lesson = lessonById(page)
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
              completed={completed}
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
          {lesson && (
            <main>
              <Lesson
                key={lesson.id}
                lesson={lesson}
                step={step}
                completed={completed}
                check={() => dispatch('check')}
                pick={(step, pick) => dispatch({ step, pick })}
                open={open}
              />
            </main>
          )}
        </>
      )}
    </>
  )
}
