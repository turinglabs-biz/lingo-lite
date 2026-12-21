import { useState } from 'react'
import { choiceOptions } from '../domain/choices.ts'
import { numbers, phrase } from './content.ts'
import { Controls, play, stop } from './playback.tsx'
import { Example, Say, Title } from './Study.tsx'

const answers = { listen: 'sino-3', say: 'sino-4' }
type Check = keyof typeof answers

export function checkNumber(step: Check, id: string) {
  if (id !== answers[step]) return step
  return step === 'listen' ? 'say' : 'passed'
}

export function Numbers({ passed }: { passed: () => void }) {
  const [step, setStep] = useState<'study' | Check | 'passed'>('study')
  if (step === 'study')
    return (
      <>
        <Title>Count from 1 to 5</Title>
        <p>Use Sino-Korean numbers for numbered exits, prices and minutes. Count along with each recording.</p>
        {numbers.map((id, i) => (
          <Example key={id} id={id} label={String(i + 1)} />
        ))}
        <button
          className="primary"
          onClick={() => {
            play(answers.listen)
            setStep('listen')
          }}
        >
          Start checks
        </button>
      </>
    )
  if (step === 'passed')
    return (
      <>
        <Title>Both checks passed</Title>
        <Example id={answers.say} />
        <button
          className="primary"
          onClick={() => {
            stop()
            setStep('study')
          }}
        >
          Count again
        </button>
      </>
    )
  return (
    <Question
      key={step}
      step={step}
      advance={(next) => {
        setStep(next)
        if (next === 'passed') passed()
      }}
    />
  )
}

function Question({ step, advance }: { step: Check; advance: (next: Check | 'passed') => void }) {
  const [missed, setMissed] = useState(false)
  const id = answers[step]
  const [choices] = useState(() => choiceOptions(phrase(id), numbers.map(phrase), new Set(), new Set()))
  function pick(picked: string) {
    const next = checkNumber(step, picked)
    if (next === step) {
      setMissed(true)
      play(id)
    } else {
      stop()
      if (next === 'passed') play(id)
      advance(next)
    }
  }
  return (
    <>
      <small>{step === 'listen' ? 'Check 1 / 2' : 'Correct · Check 2 / 2'}</small>
      {step === 'listen' ? (
        <>
          <Title>Which number did you hear?</Title>
          <Controls id={id} />
          <div className="list">
            {choices.map((option) => (
              <button key={option} onClick={() => pick(option)}>
                {numbers.indexOf(option) + 1}
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <Title>Say four in Sino-Korean</Title>
          <Say choices={choices} pick={pick} />
        </>
      )}
      {missed && <p role="status">Try again. Listen for {phrase(id).romanization}.</p>}
    </>
  )
}
