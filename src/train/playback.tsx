import { useState } from 'react'
import { clipUrl, pickVoice, type Speed, type Voice } from '../audio/voices.ts'
import { repairs } from './content.ts'

// Keep a single tap-unlocked element for iOS. Only play source recordings in the preview.
type Playback = 'ended' | 'interrupted' | 'failed'
let player: HTMLAudioElement | undefined
const previous = new Map<string, Voice>()
let cancel = () => {}

export function stop() {
  cancel()
  player?.pause()
}

// A replaced or failed Repair must never start its follow-up Line.
export function play(id: string, speed: Speed = 'normal', speaker?: Voice): Promise<Playback> {
  stop()
  const voice = speaker ?? pickVoice(speed, previous.get(id))
  previous.set(id, voice)
  const audio = (player ??= new Audio())
  audio.src = clipUrl(id, voice, speed)
  return new Promise((resolve) => {
    const finish = (result: Playback) => {
      if (cancel !== interrupt) return
      cancel = () => {}
      audio.onended = audio.onerror = null
      resolve(result)
    }
    const interrupt = () => finish('interrupted')
    cancel = interrupt
    audio.onended = () => finish('ended')
    audio.onerror = () => finish('failed')
    audio.play().catch(() => finish('failed'))
  })
}

export function Controls({ id, speaker }: { id: string; speaker?: Voice }) {
  const [failed, setFailed] = useState(false)
  function listen(speed: Speed) {
    setFailed(false)
    play(id, speed, speaker).then((result) => {
      if (result === 'failed') setFailed(true)
    })
  }
  return (
    <div className="controls">
      <button onClick={() => listen('normal')}>
        <span aria-hidden="true">▶</span> Listen
      </button>
      <button onClick={() => listen('slow')}>
        Slow <small aria-hidden="true">0.75×</small>
      </button>
      {failed && <span role="alert">Clip unavailable. Try again.</span>}
    </div>
  )
}

export const you = 'female'
export const them = 'male'

export async function repair(action: keyof typeof repairs, line: string, reveal: () => void) {
  if ((await play(repairs[action], 'normal', you)) !== 'ended') return
  if (action === 'English') reveal()
  else void play(line, action === 'Slower' ? 'slow' : 'normal', them)
}
