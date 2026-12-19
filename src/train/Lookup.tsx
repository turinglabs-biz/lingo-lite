import type { Expression } from '../catalog/index.ts'
import { Title } from './Study.tsx'
import { search } from './content.ts'
import { Controls } from './playback.tsx'

export function Home({
  query,
  setQuery,
  show,
  open,
  counted,
}: {
  query: string
  setQuery: (query: string) => void
  show: (e: Expression) => void
  open: (page: 'numbers' | 'practice') => void
  counted: boolean
}) {
  const results = search(query)
  return (
    <main>
      <Title>Train phrases</Title>
      <input
        type="search"
        aria-label="Search train phrases"
        autoComplete="off"
        placeholder="Search train, exit, 출구…"
        value={query}
        onChange={(ev) => setQuery(ev.target.value)}
      />
      <nav>
        <button onClick={() => open('practice')}>Train practice</button>
        <button onClick={() => open('numbers')}>Numbers {counted && '· Passed'}</button>
      </nav>
      <small>Say or show</small>
      <div className="list">
        {results.map((e) => (
          <button className="result" key={e.id} onClick={() => show(e)}>
            <span>
              {e.english}
              <span className="sub">{e.romanization}</span>
            </span>
            <span aria-hidden="true">↗</span>
          </button>
        ))}
      </div>
      {!results.length && <p role="status">No matches. Try “exit” or “station”.</p>}
    </main>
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
      <footer>
        <Controls id={e.id} />
      </footer>
    </main>
  )
}
