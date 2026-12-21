import type { Expression } from '../catalog/index.ts'
import { Example, Title } from './Study.tsx'
import { requestParts, search, shopSearch } from './content.ts'
import { Controls } from './playback.tsx'
import { modes, type ShopMode } from './checkout.ts'
import { lessons, recommend, type Completed, type LessonId } from './foundations.ts'

export function Home({
  query,
  setQuery,
  show,
  open,
  completed,
  shop = false,
}: {
  query: string
  setQuery: (query: string) => void
  show: (e: Expression) => void
  open: (page: LessonId | 'practice' | 'shop' | ShopMode) => void
  completed: Completed
  shop?: boolean
}) {
  const results = shop ? shopSearch(query) : [...search(query), ...(query.trim() ? shopSearch(query) : [])]
  const cards = results.filter((e) => !e.heard)
  return (
    <main>
      <Title>{shop ? 'Shop and pay' : 'Train phrases'}</Title>
      <input
        type="search"
        aria-label={shop ? 'Search shop phrases' : 'Search train phrases'}
        autoComplete="off"
        placeholder={shop ? 'Search price, card, cash…' : 'Search train, exit, card…'}
        value={query}
        onChange={(ev) => setQuery(ev.target.value)}
      />
      {shop ? (
        <nav className="checkout" aria-label="Checkout practice">
          {(Object.keys(modes) as ShopMode[]).map((mode) => (
            <button key={mode} onClick={() => open(mode)}>{modes[mode]}</button>
          ))}
        </nav>
      ) : (
        <nav>
          <button onClick={() => open('shop')}>Shop and pay</button>
          <button onClick={() => open('practice')}>Train practice</button>
        </nav>
      )}
      {cards.length > 0 && <small>Say or show</small>}
      <div className="list">
        {cards.map((e) => (
          <button className="result" key={e.id} onClick={() => show(e)}>
            <span>
              {e.english}
              <span className="sub">{e.romanization}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </button>
        ))}
      </div>
      {results.filter((e) => e.heard).map((e) => (
        <Example key={e.id} id={e.id} label="You may hear · Listen only" />
      ))}
      {!results.length && <p role="status">{shop ? 'No matches. Try “price” or “card”.' : 'No matches. Try “exit” or “station”.'}</p>}
      {!shop && <StartHere completed={completed} open={open} />}
    </main>
  )
}

const coverage = { ready: '', sample: 'Sample only', reference: 'Reference only' }

// A recommendation, not a gate. Every lesson stays open in any order.
function StartHere({ completed, open }: { completed: Completed; open: (id: LessonId) => void }) {
  const next = recommend(completed)
  return (
    <nav className="start" aria-label="Start here">
      <small>Start here</small>
      {lessons.map((lesson) => (
        <button className="result" key={lesson.id} onClick={() => open(lesson.id)}>
          <span>
            <b>{lesson.title}</b>
            <span className="sub">
              {completed[lesson.id]
                ? 'Passed'
                : [next === lesson && 'Next', coverage[lesson.status]].filter(Boolean).join(' · ')}
            </span>
          </span>
        </button>
      ))}
    </nav>
  )
}

export function Show({ expression: e }: { expression: Expression }) {
  if (e.heard) return null
  return (
    <main className="show">
      <Title>
        <span lang="ko">{e.hangul}</span>
      </Title>
      <strong>{e.romanization}</strong>
      <p>{e.english}</p>
      {e.id === 'this-one-please' && (
        <details>
          <summary>How to ask politely</summary>
          <p>Point to the item. Say what you want first, then add the polite request.</p>
          {requestParts.map((id, i) => <Example key={id} id={id} label={i ? 'Polite request' : 'Item'} />)}
        </details>
      )}
      <footer>
        <Controls id={e.id} />
      </footer>
    </main>
  )
}
