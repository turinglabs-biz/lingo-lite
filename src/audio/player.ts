import { expressionById } from '../catalog/index.ts'
import { activePack, hasSound } from '../packs/active.ts'
import { isQuiet, onQuietChange } from '../quiet.ts'
import { clipUrl, pickVoice, type Speed, type Voice } from './voices.ts'

// One shared element: starting a Clip stops the previous one, and iOS only needs it unlocked once by a tap.
const audio = typeof Audio !== 'undefined' ? new Audio() : undefined
const lastHeard = new Map<string, Voice>()

/**
 * Plays a Clip: Normal picks a random Voice, Slow repeats the Voice just heard for that Expression. A Conversation
 * passes its speaker's Voice instead, so each speaker keeps one Voice for the whole run.
 * Never rejects; autoplay that the browser blocks is silently skipped (the play buttons still work).
 */
export async function playClip(expressionId: string, speed: Speed, fixedVoice?: Voice): Promise<void> {
  await startRecording(expressionId, speed, fixedVoice, true)
}

/** For every Clip the learner didn't ask for with a play button. In Quiet it does nothing. */
export async function autoPlayClip(expressionId: string, speed: Speed, fixedVoice?: Voice): Promise<void> {
  if (!isQuiet()) await playClip(expressionId, speed, fixedVoice)
}

// Turning Quiet on also stops what is playing now.
onQuietChange(() => {
  if (!isQuiet()) return
  stopClip()
  if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel()
})

// Listen checks unlock only after the actual recording starts. The usual player keeps its device fallback.
export async function startRecording(expressionId: string, speed: Speed, fixedVoice?: Voice, fallback = false): Promise<boolean> {
  const voice = fixedVoice ?? pickVoice(speed, lastHeard.get(expressionId))
  lastHeard.set(expressionId, voice)
  if (!audio || !hasSound()) return false
  audio.src = clipUrl(expressionId, voice, speed)
  try {
    await audio.play()
    return true
  } catch (err) {
    if ((err as DOMException).name === 'NotAllowedError' || (err as DOMException).name === 'AbortError') return false
    // Clip missing: fall back to the device's Korean voice.
    if (fallback) speakWithDevice(expressionId, speed)
    return false
  }
}

/**
 * Plays a Clip and resolves once it has finished, failed or been replaced, so a Conversation can play one speaker
 * after the other. A safety timeout keeps a stalled Clip from blocking.
 */
export function playClipToEnd(expressionId: string, speed: Speed, fixedVoice?: Voice): Promise<void> {
  return new Promise((resolve) => {
    if (!audio) return resolve()
    const events = ['ended', 'error', 'pause', 'emptied'] as const
    const timer = setTimeout(done, 10_000)
    function done() {
      clearTimeout(timer)
      events.forEach((e) => audio!.removeEventListener(e, done))
      resolve()
    }
    playClip(expressionId, speed, fixedVoice).then(() => events.forEach((e) => audio!.addEventListener(e, done)))
  })
}

/**
 * Plays a recording for a scored listening check and says whether it reached its end. Unlike the usual player it never
 * uses the device's voice, because only the checked recording can be scored.
 */
export async function playRecording(expressionId: string, speed: Speed): Promise<'ended' | 'failed' | 'stopped'> {
  if (!audio) return 'failed'
  const voice = pickVoice(speed, lastHeard.get(expressionId))
  lastHeard.set(expressionId, voice)
  audio.src = clipUrl(expressionId, voice, speed)
  const src = audio.src
  try {
    await audio.play()
  } catch (err) {
    return (err as DOMException).name === 'AbortError' ? 'stopped' : 'failed'
  }
  return new Promise((resolve) => {
    const events = ['ended', 'error', 'pause', 'emptied'] as const
    const settle = () => {
      events.forEach((e) => audio!.removeEventListener(e, settle))
      // At its natural end a recording fires `pause` first, so the element is asked rather than the event.
      resolve(audio!.src !== src ? 'stopped' : audio!.error ? 'failed' : audio!.ended ? 'ended' : 'stopped')
    }
    if (audio!.paused || audio!.src !== src) settle()
    else events.forEach((e) => audio!.addEventListener(e, settle))
  })
}

export function stopClip() {
  audio?.pause()
}

function speakWithDevice(expressionId: string, speed: Speed) {
  // Only Korean falls back to the device's voice; a downloaded pack plays its own checked Clips or nothing.
  if (activePack()) return
  const expression = expressionById.get(expressionId)
  if (!expression || typeof speechSynthesis === 'undefined') return
  const utterance = new SpeechSynthesisUtterance(expression.hangul)
  utterance.lang = 'ko-KR'
  utterance.rate = speed === 'slow' ? 0.75 : 1
  speechSynthesis.speak(utterance)
}
