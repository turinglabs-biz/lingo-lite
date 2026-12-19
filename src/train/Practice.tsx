import { useState } from 'react'
import { shuffle } from '../domain/choices.ts'
import { checkReply, expressionsOf, replyOptions, type Turn } from '../domain/conversation.ts'
import type { PlayMode } from '../domain/types.ts'
import { phrase, repairs, train } from './content.ts'
import { Controls, play, repair, stop, them, you } from './playback.tsx'
import { Example, Korean, Say, Title } from './Study.tsx'

export function Line({ id, speaker }: { id: string; speaker?: string }) {
  const [shown, setShown] = useState(false)
  return (
    <section className="example" aria-label={speaker ? speaker + ' · Listen' : 'Latest directions'}>
      <small>{speaker ? speaker + ' · Listen' : train.role}</small>
      {shown && (
        <div role="status">
          <Korean id={id} />
          <p>{phrase(id).english}</p>
        </div>
      )}
      <Controls id={id} speaker={them} />
      <p>Repair · Ask for help</p>
      <div className="repairs">
        {(Object.keys(repairs) as (keyof typeof repairs)[]).map((action) => (
          <button key={action} onClick={() => repair(action, id, () => setShown(true))}>
            {action}
          </button>
        ))}
      </div>
    </section>
  )
}

type Question = Extract<Turn, { kind: 'catch' | 'reply' }>
type Answer = { correct: boolean; next: string; solution: string }

export function Prompt({ turn, advance, mode = 'guided', topic = train.topic }: {
  turn: Question
  advance: (answer: Answer) => void
  mode?: PlayMode
  topic?: string
}) {
  const [answer, setAnswer] = useState<Answer>()
  const [options] = useState(() =>
    turn.kind === 'reply'
      ? replyOptions(turn, topic, (turn.distractors ?? []).map(phrase), new Set(), Math.random, 4, mode)
      : shuffle([turn.answer, ...turn.wrong], Math.random),
  )

  function pick(id: string) {
    if (turn.kind === 'reply') {
      const result = checkReply(turn, id)
      const solution = result.expected ?? id
      play(solution, 'normal', you)
      setAnswer({ ...result, solution })
    } else {
      const correct = id === turn.answer
      stop()
      if (!correct) play(turn.expressionId, 'normal', them)
      setAnswer({ correct, next: turn.next, solution: turn.answer })
    }
  }

  return (
    <>
      <Title>{turn.kind === 'catch' ? turn.question : mode === 'guided' ? turn.intent : 'Your reply'}</Title>
      {answer ? (
        <>
          <div role="status">
            <p>{answer.correct ? 'Correct' : 'The answer is'}</p>
            {turn.kind === 'reply' ? <Korean id={answer.solution} /> : answer.solution}
          </div>
          <button className="primary" onClick={() => advance(answer)}>
            Next
          </button>
        </>
      ) : turn.kind === 'reply' ? (
        <Say choices={options} pick={pick} />
      ) : (
        <div className="list">
          {options.map((option) => (
            <button key={option} onClick={() => pick(option)}>
              {option}
            </button>
          ))}
        </div>
      )}
    </>
  )
}

export function Practice({ count }: { count: () => void }) {
  const [current, setCurrent] = useState<string>()
  const [line, setLine] = useState<string>()
  const [score, setScore] = useState(0)
  const turn = current && train.turns[current]
  if (!turn)
    return (
      <>
        <Title>{train.title}</Title>
        <p>{train.setting} Listen to each part, then practise both replies.</p>
        {expressionsOf(train).map((id) => (
          <Example key={id} id={id} speaker={phrase(id).heard ? them : you} />
        ))}
        <button
          className="primary"
          onClick={() => {
            stop()
            setCurrent(train.start)
          }}
        >
          Start conversation
        </button>
      </>
    )
  if (turn.kind === 'end')
    return (
      <>
        <Title>Conversation finished</Title>
        <p>{score} of 3 answers correct</p>
        <button className="primary" onClick={count}>
          Try Numbers
        </button>
      </>
    )
  function advance(answer: Answer) {
    stop()
    if (answer.correct) setScore((n) => n + 1)
    const next = train.turns[answer.next]
    if (next.kind === 'line') {
      setLine(next.expressionId)
      play(next.expressionId, 'normal', them)
      setCurrent(next.next)
    } else setCurrent(answer.next)
  }
  return (
    <>
      {line && <Line id={line} />}
      {(turn.kind === 'reply' || turn.kind === 'catch') && <Prompt key={current} turn={turn} advance={advance} />}
    </>
  )
}
