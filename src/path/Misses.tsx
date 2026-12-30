import { useCallback, useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { stopClip } from '../audio/player.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import { Illustration } from '../components/Illustration.tsx'
import { PlayButtons } from '../components/PlayButtons.tsx'
import { useReference } from '../reference.ts'
import { expression, lessonMap, whyOf } from './lesson.ts'
import type { Miss } from './plan.ts'
import { missesIn, startContinue, type Attempt, type Finish } from './store.ts'

// Before a retry: what was missed and why, outside any score. Only "Start new questions" begins an attempt.

export const skillOf = ({ kind, mode, assisted }: Miss['checks'][number]) => {
  const skill =
    kind === 'listening' ? (mode === 'sound' ? 'Understanding it when you hear it' : 'Understanding it when you read it')
    : kind === 'recall' ? 'Remembering how to say it'
    : kind === 'context' ? 'Using it in a situation'
    : 'Knowing what it is for'
  return assisted ? `${skill} (you had help)` : skill
}

export function MissList({ misses, lessonId }: { misses: Miss[]; lessonId: string }) {
  return (
    <ul className="path-misses">
      {misses.map(({ target, checks }) => (
        <li key={target}>
          <h2>{expression(target).english}</h2>
          <p className="muted">To practise: {[...new Set(checks.map(skillOf))].join(', ')}</p>
          <p>{whyOf(lessonMap(lessonId), target)}</p>
          <div className="answer">
            <Illustration expressionId={target} size="small" />
            <ExpressionView expression={expression(target)} size="medium" showEnglish={false} />
            <PlayButtons expressionId={target} />
          </div>
        </li>
      ))}
    </ul>
  )
}

export function Misses({ runId, lessonId, onStart, onReview, onBack }: { runId: string; lessonId: string; onStart: (attempt: Attempt) => void; onReview: (finish: Finish) => void; onBack: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [misses, setMisses] = useState<Miss[]>()
  const [problem, setProblem] = useState('')
  const [starting, setStarting] = useState(false)
  // It shows answers, so a lesson in another tab must know. The attempt started from here begins without them.
  useReference(!starting)

  const load = useCallback(() => {
    setProblem('')
    missesIn(runId).then(setMisses, () => setProblem('Couldn’t open your last answers.'))
  }, [runId])
  useEffect(load, [load])
  useEffect(() => heading.current?.focus(), [])

  const start = async () => {
    if (starting) return
    flushSync(() => setStarting(true))
    setProblem('')
    stopClip()
    try {
      const opened = await startContinue(runId)
      if (opened && 'retry' in opened) onReview(opened.retry)
      else if (opened) onStart(opened)
      else onBack()
    } catch {
      setStarting(false)
      setProblem('Couldn’t start the lesson. Try again.')
    }
  }

  return (
    <section className="session">
      <div className="session-body path-result">
        <h1 tabIndex={-1} ref={heading}>Review before you retry</h1>
        <p className="muted">This isn’t scored. The next attempt asks in new situations.</p>
        {problem && <p className="notice" role="alert">{problem}</p>}
        {problem && !misses && <button type="button" className="secondary-action" onClick={load}>Try again</button>}
        {misses && <MissList misses={misses} lessonId={lessonId} />}
        <button type="button" className="primary-action" onClick={start}>Start new questions</button>
        <button type="button" className="secondary-action" onClick={() => { stopClip(); onBack() }}>Done for now</button>
      </div>
    </section>
  )
}
