import { useEffect, useState } from 'react'
import { board, phrase } from './content.ts'
import { steps } from './reels.ts'
import { Controls, stop } from './playback.tsx'

const phrases = board.map(phrase)
const korean = [...new Set(phrases.flatMap((e) => [...e.hangul]))].join('')
const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ -?'

function Half({ side, glyph }: { side: 'upper' | 'lower'; glyph: string }) {
  return (
    <span className={`half ${side}`}>
      <span>{glyph}</span>
    </span>
  )
}

function Cell({ target, reel }: { target: string; reel: string }) {
  const [face, setFace] = useState(target === ' ' ? ' ' : reel[0])
  // Only commit a stop when its panel lands. A new target can reuse the current
  // forward step or remove it immediately if we're already at the destination.
  const next = steps(face, target, reel)[0]
  return (
    <span className="cell" data-face={face}>
      <Half side="upper" glyph={next ?? face} />
      <Half side="lower" glyph={face} />
      {next && (
        <span
          key={next}
          className="flap"
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget) setFace(next)
          }}
        >
          <Half side="upper" glyph={face} />
          <Half side="lower" glyph={next} />
        </span>
      )}
    </span>
  )
}

function Row({
  label,
  field,
  index,
  reduced,
}: {
  label: string
  field: 'english' | 'romanization' | 'hangul'
  index: number
  reduced: boolean
}) {
  const values = phrases.map((e) => e[field])
  const text = values[index]
  const ko = field === 'hangul'
  const length = Math.max(...values.map((s) => s.length))
  return (
    <li>
      <small>{label}</small>
      <div lang={ko ? 'ko' : undefined}>
        {reduced ? (
          <div className="static">
            {values.map((value, i) => (
              <span key={value} aria-hidden={i !== index}>
                {value}
              </span>
            ))}
          </div>
        ) : (
          <>
            <span className="sr">{text}</span>
            <div className="reels" aria-hidden="true">
              {[...text.toUpperCase().padEnd(length)].map((target, i) => (
                <Cell key={i} target={target} reel={ko ? korean : latin} />
              ))}
            </div>
          </>
        )}
      </div>
    </li>
  )
}

export function Board({ enter }: { enter: () => void }) {
  const [index, setIndex] = useState(0)
  const [media] = useState(() => matchMedia('(prefers-reduced-motion: reduce)'))
  const [reduced, setReduced] = useState(media.matches)
  useEffect(() => {
    const theme = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    if (!theme) return
    const previous = theme.content
    theme.content = '#eef0f3'
    return () => {
      theme.content = previous
    }
  }, [])
  useEffect(() => {
    const update = () => setReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [media])
  const e = phrases[index]
  return (
    <main className="landing">
      <h1>Korean by train</h1>
      <section className="board" aria-label="Departures">
        <header>
          <span>Seoul metro</span>
          <span>0{index + 1} / 03</span>
        </header>
        <ol role="list" aria-live="polite" aria-atomic="true">
          <Row label="English" field="english" index={index} reduced={reduced} />
          <Row label="Say it" field="romanization" index={index} reduced={reduced} />
          <Row label="Korean" field="hangul" index={index} reduced={reduced} />
        </ol>
        <Controls key={e.id} id={e.id} />
        <button
          className="next"
          onClick={() => {
            stop()
            setIndex((current) => (current + 1) % phrases.length)
          }}
        >
          Next phrase <span aria-hidden="true">→</span>
        </button>
      </section>
      <button className="primary" onClick={enter}>
        Open train phrases <span aria-hidden="true">→</span>
      </button>
      <p>Open to save this sample for offline use.</p>
    </main>
  )
}
