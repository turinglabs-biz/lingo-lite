// The landing page (welcome/index.html): one split-flap board with real phrases and audio. No React and no Progress: it
// only reads the Catalog and plays Clips.
import '@fontsource/barlow-semi-condensed/latin-600.css'
import '@fontsource-variable/onest'
import { clipUrl, pickVoice, type Speed, type Voice } from '../audio/voices.ts'
import { BOARD, mountBoard, mountDestination } from './board.ts'
import { SEOUL } from './destinations.ts'
import './welcome.css'

const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
// The width of the phone layout in welcome.css.
const phoneQuery = matchMedia('(max-width: 600px)')
const $ = <T extends Element>(selector: string) => document.querySelector<T>(selector)!

$<HTMLAnchorElement>('[data-start]').href = `${import.meta.env.BASE_URL}?start`

// ---------- Audio: one element, a random Voice for Normal, the same Voice again for Slow ----------

// Created on first play, so loading the page fetches no Clip.
let audio: HTMLAudioElement
const lastVoice = new Map<string, Voice>()
let onTick: ((progress: number) => void) | null = null
let onStop: (() => void) | null = null
let onFail: (() => void) | null = null

function finish() {
  onTick = onFail = null
  const stop = onStop
  onStop = null
  stop?.()
}

function stopAudio() {
  audio?.pause()
  finish()
}

function play(id: string, speed: Speed, tick: (progress: number) => void, stop: () => void, fail: () => void) {
  finish()
  if (!audio) {
    audio = new Audio()
    audio.addEventListener('ended', finish)
    audio.addEventListener('error', () => {
      const failed = onFail
      finish()
      failed?.()
    })
  }
  const voice = pickVoice(speed, lastVoice.get(id))
  lastVoice.set(id, voice)
  onTick = tick
  onStop = stop
  onFail = fail
  audio.src = clipUrl(id, voice, speed)
  audio.play().catch((error: unknown) => {
    // A newer play() replaced this one: that is not a failure.
    if (error instanceof DOMException && error.name === 'AbortError') return
    const failed = onFail
    finish()
    failed?.()
  })
  requestAnimationFrame(frame)
}

function frame() {
  if (audio.paused) return
  if (audio.duration > 0) onTick?.(audio.currentTime / audio.duration)
  requestAnimationFrame(frame)
}

// ---------- The board ----------

const boardEl = $<HTMLElement>('.board')
const board = mountBoard(boardEl, motionQuery, phoneQuery)
mountDestination($<HTMLElement>('.destination'), SEOUL, motionQuery)
const boardError = $<HTMLElement>('.board-error')

// Listen and Slow stay where they are for every phrase; a failed Clip says so and can simply be tried again.
for (const b of boardEl.querySelectorAll<HTMLButtonElement>('[data-play]')) {
  b.addEventListener('click', () => {
    boardError.textContent = ''
    play(
      BOARD[board.index],
      b.dataset.play as Speed,
      board.speak,
      () => {
        b.classList.remove('playing')
        board.speak(null)
      },
      () => (boardError.textContent = 'Clip unavailable. Try again.'),
    )
    b.classList.add('playing')
  })
}
$<HTMLButtonElement>('.board-next').addEventListener('click', () => {
  stopAudio()
  boardError.textContent = ''
  board.show(board.index + 1)
})
