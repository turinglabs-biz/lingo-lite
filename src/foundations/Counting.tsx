import { useState } from 'react'
import { stopClip } from '../audio/player.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import { PlayButtons } from '../components/PlayButtons.tsx'
import type { Lesson, Term } from './course.ts'
import { numberGuide, sections } from './numbers.ts'

function Word({ term }: { term: Term }) {
  return (
    <div className="row">
      <ExpressionView expression={term} size="compact" />
      <PlayButtons expressionId={term.id} />
    </div>
  )
}

export function Counting({ lesson }: { lesson: Lesson }) {
  const sequence = numberGuide(lesson)
  const [index, setIndex] = useState(lesson.gap ? 1 : 0)
  const current = sequence[index]
  function go(to: number) {
    stopClip()
    setIndex(to)
  }
  return (
    <section className="options" aria-label="Sino-Korean counting">
      <h2>Count to 100</h2>
      <div className="number-sections">
        {sections.map(s => (
          <button key={s.title} className={s.title === current.section ? 'chip on' : 'chip'}
            aria-pressed={s.title === current.section} onClick={() => go(sequence.findIndex(n => n.section === s.title))}>
            {s.title}
          </button>
        ))}
      </div>
      <strong aria-live="polite">{current.value}{current.explanation && ' = ' + current.explanation}</strong>
      {current.recording ? <Word term={current.recording} /> : current.value === 0 ? (
        <p>Zero has a different reading here from a phone digit. Its recording isn’t available yet.</p>
      ) : (
        <>
          <p>Listen to each part separately. The whole number can sound different and isn’t recorded yet.</p>
          {current.parts.map((term, i) => <Word key={i} term={term} />)}
        </>
      )}
      <div className="number-navigation">
        <button className="secondary-action" disabled={!index} onClick={() => go(index - 1)}>Previous</button>
        <button className="secondary-action" disabled={index === sequence.length - 1} onClick={() => go(index + 1)}>Next number</button>
      </div>
    </section>
  )
}
