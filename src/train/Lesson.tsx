import { useState } from 'react'
import { choiceOptions } from '../domain/choices.ts'
import { phrase } from './content.ts'
import { checkLesson, recommend, type Completed, type Lesson as Foundation, type LessonId, type Step } from './foundations.ts'
import { Controls, play, stop } from './playback.tsx'
import { Example, Say, Title } from './Study.tsx'

type Check = Exclude<Step, 'passed'>

export function Lesson({
  lesson,
  step,
  completed,
  check,
  pick,
  open,
}: {
  lesson: Foundation
  step?: Step
  completed: Completed
  check: () => void
  pick: (step: Check, id: string) => void
  open: (id: LessonId) => void
}) {
  const { checks } = lesson
  function start() {
    if (!checks) return
    play(checks.listen)
    check()
  }
  if (!step || !checks)
    return (
      <>
        <Title>{lesson.title}</Title>
        {completed[lesson.id] && <small>Passed</small>}
        <p>{lesson.goal}</p>
        {lesson.status !== 'ready' && (
          <p role="note" className="gap">
            {lesson.gap}
          </p>
        )}
        {lesson.examples.map((e) => (
          <Example key={e.id} id={e.id} label={e.label} />
        ))}
        {lesson.reference.map((group) => (
          <details key={group.title}>
            <summary>{group.title}</summary>
            <p>{group.hint}</p>
            {group.ids.map((id) => (
              <Example key={id} id={id} label="Reference" />
            ))}
          </details>
        ))}
        {checks && (
          <button className="primary" onClick={start}>
            Start checks
          </button>
        )}
      </>
    )
  if (step === 'passed') {
    const next = recommend(completed)
    return (
      <>
        <Title>Both checks passed</Title>
        <Example id={checks.say} />
        {lesson.status === 'ready' ? (
          <p role="status">Lesson complete.</p>
        ) : (
          <p role="note" className="gap">
            Practice only. {lesson.gap}
          </p>
        )}
        {next && next.id !== lesson.id && (
          <button className="primary" onClick={() => open(next.id)}>
            Next: {next.title}
          </button>
        )}
        <button onClick={start}>Practise again</button>
      </>
    )
  }
  return <Question key={step} lesson={lesson} step={step} pick={pick} />
}

function Question({ lesson, step, pick }: { lesson: Foundation; step: Check; pick: (step: Check, id: string) => void }) {
  const [missed, setMissed] = useState(false)
  const id = lesson.checks![step]
  const examples = lesson.examples.map((e) => phrase(e.id))
  const [choices] = useState(() => choiceOptions(phrase(id), examples, new Set(), new Set()))
  // Bare digits read better than “three (Sino-Korean)” when the learner is picking what they heard.
  const meaning = (option: string) => {
    const label = lesson.examples.find((e) => e.id === option)!.label
    return /^\d+$/.test(label) ? label : phrase(option).english
  }
  function choose(picked: string) {
    const next = checkLesson(lesson, step, picked)
    if (next === step) {
      setMissed(true)
      play(id)
      return
    }
    stop()
    if (next === 'passed') play(id)
    pick(step, picked)
  }
  return (
    <>
      <small>{step === 'listen' ? 'Check 1 / 2' : 'Correct · Check 2 / 2'}</small>
      {step === 'listen' ? (
        <>
          <Title>Which did you hear?</Title>
          <Controls id={id} />
          <div className="list">
            {choices.map((option) => (
              <button key={option} onClick={() => choose(option)}>
                {meaning(option)}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <Title>{lesson.checks!.prompt}</Title>
          <Say choices={choices} pick={choose} />
        </>
      )}
      {missed && <p role="status">Try again. Listen for {phrase(id).romanization}.</p>}
    </>
  )
}
