import { isQuiet, onQuietChange } from '../../quiet.ts'

// Two short sounds, made on the device, so there is no file to load. Quiet silences them. A phone only lets a page make
// sound after a tap, so `wake` runs in the tap itself and `chime` when the answer or the finish is saved.

type Kind = 'right' | 'finish'
/** Start in seconds, pitch in hertz, length in seconds. The finish follows the board: its flaps turn, then the stamp lands. */
const NOTES: Record<Kind, [number, number, number][]> = {
  right: [[0, 659, 0.12], [0.09, 988, 0.22]],
  finish: [[0.15, 523, 0.16], [0.27, 659, 0.16], [0.39, 784, 0.16], [0.51, 1047, 0.3], [1.55, 784, 0.18], [1.67, 1319, 0.5]],
}

let context: AudioContext | undefined
let resting: ReturnType<typeof setTimeout> | undefined

export function wake() {
  if (isQuiet() || typeof AudioContext === 'undefined') return
  try {
    clearTimeout(resting)
    context ??= new AudioContext()
    void context.resume().catch(() => {})
    // If nothing follows, the phone's sound is let go again.
    resting = setTimeout(hush, 4000)
  } catch {
    // No sound is never a problem: everything is on screen too.
  }
}

/** Ends any sound, and lets other apps have the speaker back. */
export function hush() {
  clearTimeout(resting)
  const ending = context
  context = undefined
  void ending?.close().catch(() => {})
}
onQuietChange(() => { if (isQuiet()) hush() })

export function chime(kind: Kind) {
  if (!context || isQuiet()) return
  const at = context.currentTime + 0.02
  for (const [start, pitch, length] of NOTES[kind]) {
    const tone = context.createOscillator()
    const volume = context.createGain()
    tone.type = 'triangle'
    tone.frequency.value = pitch
    volume.gain.setValueAtTime(0, at + start)
    volume.gain.linearRampToValueAtTime(0.14, at + start + 0.012)
    volume.gain.exponentialRampToValueAtTime(0.001, at + start + length)
    tone.connect(volume).connect(context.destination)
    tone.start(at + start)
    tone.stop(at + start + length)
  }
  clearTimeout(resting)
  resting = setTimeout(hush, kind === 'finish' ? 2600 : 700)
}
