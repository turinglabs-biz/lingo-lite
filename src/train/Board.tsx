import { useEffect, useState } from 'react'
import { board, phrase } from './content.ts'
import { spin } from './reels.ts'
import { Controls, stop } from './playback.tsx'

const phrases = board.map(phrase)
const korean = [...new Set(phrases.flatMap((e) => [...e.hangul]))].join('')
const latin = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ -?'

function Cell({ target, reel }: { target: string; reel: string }) {
  const [{ face, prior }, setFace] = useState<{ face: string; prior?: string }>({ face: target === ' ' ? ' ' : reel[0] })
  // A new destination starts from the currently displayed face, even mid-flight.
  useEffect(() => spin(face, target, reel, (next) => setFace((current) => ({ face: next, prior: current.face }))), [target, reel])
  return (
    <span className="cell">
      <span key={face} data-prior={prior} data-face={face}>
        {face}
      </span>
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
    const update = () => setReduced(media.matches)
    media.addEventListener('change', update)
    return () => media.removeEventListener('change', update)
  }, [media])
  const e = phrases[index]
  return (
    <main>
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
            setIndex((index + 1) % phrases.length)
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
