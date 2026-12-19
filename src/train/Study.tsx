import { useEffect, useRef, useState, type ReactNode } from 'react'
import { phrase } from './content.ts'
import { Controls } from './playback.tsx'
import type { Voice } from '../audio/voices.ts'

export function Title({ children }: { children: ReactNode }) {
  const title = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    title.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [children])
  return (
    <h1 tabIndex={-1} ref={title}>
      {children}
    </h1>
  )
}

export function Korean({ id }: { id: string }) {
  const e = phrase(id)
  return (
    <>
      <strong>{e.romanization}</strong> <span lang="ko">{e.hangul}</span>
    </>
  )
}

export function Example({ id, label, speaker }: { id: string; label?: string; speaker?: Voice }) {
  const e = phrase(id)
  return (
    <section className="example" aria-label={e.english}>
      <small>{label ?? (e.heard ? 'You may hear' : 'You')}</small>
      <div>
        <Korean id={id} />
      </div>
      <p>{e.english}</p>
      <Controls id={id} speaker={speaker} />
    </section>
  )
}

// Keep Korean choices hidden until the learner has attempted recall (ADR 0003).
export function Say({ choices, pick }: { choices: string[]; pick: (id: string) => void }) {
  const [ready, setReady] = useState(false)
  return ready ? (
    <div className="list">
      {choices.map((id) => (
        <button key={id} onClick={() => pick(id)}>
          <Korean id={id} />
        </button>
      ))}
    </div>
  ) : (
    <>
      <p>Say it aloud, then pick what you said.</p>
      <button className="primary" onClick={() => setReady(true)}>
        I said it
      </button>
    </>
  )
}
