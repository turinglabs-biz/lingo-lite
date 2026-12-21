import { useState } from 'react'
import { shuffle } from '../domain/choices.ts'
import { resolveVariants, walkIntended } from '../domain/conversation.ts'
import type { PlayMode } from '../domain/types.ts'
import { checkout, forMode, modes, type ShopMode } from './checkout.ts'
import { Line, Prompt } from './Practice.tsx'
import { Example, Say, Title } from './Study.tsx'
import { phrase } from './content.ts'
import { play, stop, them, you } from './playback.tsx'

type Open = (mode: ShopMode) => void

function Guide({ open }: { open: Open }) {
  const [recall, setRecall] = useState<'start' | 'retry' | 'ready'>('start')
  const [choices] = useState(() => shuffle(['thank-you', 'how-much', 'card-ok', 'pay-cash'], Math.random))
  if (recall !== 'ready')
    return (
      <>
        <small>Quick guide · Courtesy</small>
        <Title>How do you thank the clerk?</Title>
        <Say
          choices={choices}
          pick={(id) => {
            play('thank-you', 'normal', you)
            setRecall(id === 'thank-you' ? 'ready' : 'retry')
          }}
        />
        {recall === 'retry' && <Example id="thank-you" label="Try again" speaker={you} />}
      </>
    )
  return (
    <>
      <Title>At the counter</Title>
      <Example id="thank-you" label="Correct · Close with thanks" speaker={you} />
      <Example id="how-much" label="Ask the price" speaker={you} />
      <Example id="card-ok" label="Check before paying" speaker={you} />
      <Example id="pay-cash" label="If cards aren’t accepted" speaker={you} />
      <p>{checkout.setting}</p>
      <nav>
        <button onClick={() => open('watch')}>Watch</button>
        <button onClick={() => open('guided')}>Guided play</button>
      </nav>
    </>
  )
}

function Watch({ open }: { open: Open }) {
  const [script] = useState(() => walkIntended(checkout).flatMap((key) => {
    const turn = checkout.turns[key]
    if (turn.kind === 'line') return [turn.expressionId]
    if (turn.kind === 'reply') return [turn.accepted[0].expressionId]
    return []
  }))
  const [playing, setPlaying] = useState<string>()
  const [failed, setFailed] = useState(false)

  async function playAll() {
    setFailed(false)
    for (const id of script) {
      setPlaying(id)
      const result = await play(id, 'normal', phrase(id).heard ? them : you)
      if (result !== 'ended') {
        setFailed(result === 'failed')
        break
      }
    }
    setPlaying(undefined)
  }

  return (
    <>
      <Title>{`Watch · ${checkout.title}`}</Title>
      <p>{checkout.setting}</p>
      <button className="primary" onClick={playAll} disabled={!!playing}>{playing ? 'Playing…' : 'Play all'}</button>
      {failed && <p role="alert">Clip unavailable. Try again.</p>}
      {script.map((id) => (
        <div key={id} aria-current={id === playing}>
          <Example id={id} label={phrase(id).heard ? 'Clerk · Listen only' : 'You'} speaker={phrase(id).heard ? them : you} />
        </div>
      ))}
      <nav>
        <button onClick={() => open('guided')}>Guided play</button>
        <button onClick={() => open('free')}>Free play</button>
      </nav>
    </>
  )
}

function step(key: string) {
  const current = resolveVariants(checkout, key)
  const turn = checkout.turns[current]
  return turn.kind === 'line' ? { current: turn.next, line: turn.expressionId } : { current }
}

const opening = step(checkout.start)

// Play on the entry tap to unlock the shared player on iOS.
export function startCheckout() {
  if (opening.line) play(opening.line, 'normal', them)
}

function Play({ mode, open }: { mode: PlayMode; open: Open }) {
  const [{ current, line }, setStep] = useState(opening)
  const [score, setScore] = useState({ right: 0, total: 0 })
  const turn = checkout.turns[current]
  if (turn.kind === 'end')
    return (
      <>
        <Title>Checkout finished</Title>
        <p>{score.right} of {score.total} answers correct</p>
        <nav>
          <button onClick={() => open('watch')}>Watch</button>
          <button onClick={() => open(mode === 'guided' ? 'free' : 'guided')}>
            {mode === 'guided' ? 'Free play' : 'Guided play'}
          </button>
        </nav>
      </>
    )
  if (turn.kind !== 'reply' && turn.kind !== 'catch') throw new Error('Expected checkout question')
  return (
    <>
      <small>{modes[mode]} · {checkout.title}</small>
      {line && <Line key={line} id={line} speaker={checkout.role} />}
      {!line && <p>{current === 'thanks' ? 'Payment complete.' : 'Time to pay.'}</p>}
      <Prompt
        key={current}
        turn={turn.kind === 'reply' ? forMode(turn, mode) : turn}
        mode={mode}
        topic={checkout.topic}
        advance={(answer) => {
          stop()
          setScore({ right: score.right + Number(answer.correct), total: score.total + 1 })
          const next = step(answer.next)
          if (next.line) play(next.line, 'normal', them)
          setStep(next)
        }}
      />
    </>
  )
}

export function Checkout({ mode, open }: { mode: ShopMode; open: Open }) {
  if (mode === 'guide') return <Guide open={open} />
  if (mode === 'watch') return <Watch open={open} />
  return <Play key={mode} mode={mode} open={open} />
}
