import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState, type CSSProperties } from 'react'
import { flushSync } from 'react-dom'
import { board, phrase } from './content.ts'
import { reelClock, steps } from './reels.ts'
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

type Tick = (late: number) => void
type ReelClock = { id: string; ticks: Set<Tick> }
const Clock = createContext<ReelClock | null>(null)

function useClock(run: number, stepMs: number, reduced: boolean) {
  const clock = useMemo(() => ({ id: `${run}-${stepMs}`, ticks: new Set<Tick>() }), [run, stepMs])
  const { ticks } = clock
  useLayoutEffect(() => {
    if (reduced || !ticks.size) return
    const offset = reelClock(performance.now(), stepMs)
    let frame: number
    function advance(now: number) {
      const late = offset(now)
      if (late !== undefined) {
        flushSync(() => {
          for (const tick of ticks) tick(late)
        })
      }
      if (ticks.size) frame = requestAnimationFrame(advance)
    }
    frame = requestAnimationFrame(advance)
    return () => cancelAnimationFrame(frame)
  }, [ticks, stepMs, reduced])
  return clock
}

function Cell({ target, reel }: { target: string; reel: string }) {
  const { id, ticks } = useContext(Clock)!
  const [stop, setStop] = useState({ face: target === ' ' ? ' ' : reel[0], late: 0, id })
  const { face } = stop
  const late = stop.id === id ? stop.late : 0
  const next = steps(face, target, reel)[0]
  useLayoutEffect(() => {
    if (!next) return
    const tick: Tick = (late) => setStop({ face: next, late, id })
    ticks.add(tick)
    return () => {
      ticks.delete(tick)
    }
  }, [ticks, next, id])
  return (
    <span className="cell" data-face={face}>
      <Half side="upper" glyph={next ?? face} />
      <Half side="lower" glyph={face} />
      {next && (
        <span key={id + next} className="flap" style={{ '--offset': `-${late}ms` } as CSSProperties}>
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

export function Board({ enter, shop }: { enter: () => void; shop: () => void }) {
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
  const [seconds, setSeconds] = useState(1)
  const [run, setRun] = useState(0)
  const stepMs = (seconds * 1000) / 25
  const boardClock = useClock(index, stepMs, reduced)
  const demoClock = useClock(run, stepMs, reduced)
  const replay = () => setRun((current) => current + 1)
  const e = phrases[index]
  return (
    <main className="landing" style={{ '--step-time': `${stepMs}ms` } as CSSProperties}>
      <h1>Korean by train</h1>
      <section className="board" aria-label="Departures">
        <header>
          <span>Seoul metro</span>
          <span>0{index + 1} / 03</span>
        </header>
        <ol role="list" aria-live="polite" aria-atomic="true">
          <Clock.Provider value={boardClock}>
            <Row label="English" field="english" index={index} reduced={reduced} />
            <Row label="Say it" field="romanization" index={index} reduced={reduced} />
            <Row label="Korean" field="hangul" index={index} reduced={reduced} />
          </Clock.Provider>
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
      <section className="pace" aria-label="Board speed">
        <header>
          <strong>A→Z test · Board speed</strong>
          <span className="sample" aria-hidden="true">
            {reduced ? 'Z' : (
              <Clock.Provider value={demoClock}>
                <Cell key={run} target="Z" reel={latin} />
              </Clock.Provider>
            )}
          </span>
        </header>
        <div role="group" aria-label="Time for 25 flips">
          {[1, 2, 3, 4, 5].map((pace) => (
            <button key={pace} aria-pressed={seconds === pace} onClick={() => {
              setSeconds(pace)
              replay()
            }}>
              {pace}s
            </button>
          ))}
          <button onClick={replay} disabled={reduced}>Replay</button>
        </div>
      </section>
      <div className="destinations">
        <button className="primary" onClick={enter}>Open train phrases</button>
        <button className="primary" onClick={shop}>Shop and pay</button>
      </div>
      <p>Open to save this sample for offline use.</p>
    </main>
  )
}
