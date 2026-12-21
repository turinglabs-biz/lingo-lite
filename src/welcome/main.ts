// The landing page (welcome/index.html): what Lingo Lite is, shown with real phrases and audio. No React and no
// Progress: it only reads the Catalog and plays Clips.
import '@fontsource-variable/onest'
import '@fontsource-variable/unbounded'
import { illustrationSvg } from '../../catalog/illustrations.ts'
import { clipUrl, pickVoice, type Speed, type Voice } from '../audio/voices.ts'
import { expressionById, topics } from '../catalog/index.ts'
// Only the course (src/catalog/inventory.ts): omitted Expressions and withheld safety content are never shown, counted or
// played here.
import { learnCatalog as catalog } from '../catalog/inventory.ts'
import { BOARD, mountBoard } from './board.ts'
import './welcome.css'

const BASE = import.meta.env.BASE_URL
const motionQuery = matchMedia('(prefers-reduced-motion: reduce)')
const reduced = motionQuery.matches
const $ = <T extends Element>(selector: string, root: ParentNode = document) => root.querySelector<T>(selector)!
const $$ = <T extends Element>(selector: string, root: ParentNode = document) => [...root.querySelectorAll<T>(selector)]
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const expression = (id: string) => expressionById.get(id)!

// ---------- Page facts ----------

for (const a of $$<HTMLAnchorElement>('[data-start]')) a.href = `${BASE}?start`
for (const el of $$('[data-count="phrases"]')) el.textContent = String(catalog.length)
// Topics with something to learn; one left with only omitted Expressions isn't shown or counted.
const shownTopics = topics.filter((t) => catalog.some((e) => e.topic === t.id))
for (const el of $$('[data-count="topics"]')) el.textContent = String(shownTopics.length)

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

function play(id: string, speed: Speed, tick?: (progress: number) => void, stop?: () => void, fail?: () => void) {
  finish()
  if (!audio) {
    audio = new Audio()
    audio.addEventListener('ended', () => {
      onTick?.(1)
      finish()
    })
    audio.addEventListener('error', () => {
      const failed = onFail
      finish()
      failed?.()
    })
  }
  const voice = pickVoice(speed, lastVoice.get(id))
  lastVoice.set(id, voice)
  onTick = tick ?? null
  onStop = stop ?? null
  onFail = fail ?? null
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

// ---------- Phrases set as syllables ----------

interface Syllables {
  spans: HTMLElement[]
  /** Colors the syllables in reading order, 0–1, in proportion to their length. */
  fill: (progress: number) => void
}

/** Renders a Romanization as syllable spans (hyphens kept as quiet separators) that can be filled as it is spoken. */
function syllables(el: HTMLElement, romanization: string): Syllables {
  el.textContent = ''
  const spans: HTMLElement[] = []
  const parts: { el: HTMLElement; start: number; length: number }[] = []
  let total = 0
  romanization.split(' ').forEach((word, w) => {
    if (w > 0) el.append(' ')
    // A word stays on one line when it fits, and breaks after a hyphen (a zero-width space) only when it's too wide.
    const wordEl = document.createElement('span')
    wordEl.className = 'word'
    el.append(wordEl)
    word.split('-').forEach((syllable, s) => {
      if (s > 0) {
        const hy = document.createElement('span')
        hy.className = 'hy'
        hy.textContent = '-'
        wordEl.append(hy, '​')
        spans.push(hy)
      }
      const span = document.createElement('span')
      span.className = 'syl'
      span.textContent = syllable
      wordEl.append(span)
      spans.push(span)
      parts.push({ el: span, start: total, length: syllable.length })
      total += syllable.length
    })
  })
  spans.forEach((s, i) => s.style.setProperty('--i', String(i)))
  return {
    spans,
    fill(progress) {
      const at = progress * total
      for (const p of parts) p.el.style.setProperty('--fill', clamp01((at - p.start) / p.length).toFixed(3))
    },
  }
}

// ---------- Hero: the departures board ----------

const boardEl = $<HTMLElement>('.board')
const board = mountBoard(boardEl, motionQuery)
const boardError = $<HTMLElement>('.board-error')
const playButtons = $$<HTMLButtonElement>('[data-play]', boardEl)

// Listen and Slow stay where they are for every phrase; a failed Clip says so and can simply be tried again.
for (const b of playButtons) {
  b.addEventListener('click', () => {
    boardError.textContent = ''
    for (const other of playButtons) other.classList.toggle('playing', other === b)
    play(
      BOARD[board.index],
      b.dataset.play as Speed,
      undefined,
      () => b.classList.remove('playing'),
      () => (boardError.textContent = 'Clip unavailable. Try again.'),
    )
  })
}
$<HTMLButtonElement>('.board-next', boardEl).addEventListener('click', () => {
  stopAudio()
  boardError.textContent = ''
  board.show(board.index + 1)
})

// ---------- Situations: rows of real phrases that slide as the page scrolls ----------

const rowsEl = $<HTMLElement>('.rows')
const rows = shownTopics.map((topic, i) => {
  const items = catalog.filter((e) => e.topic === topic.id)
  const row = document.createElement('div')
  row.className = 'row'
  const label = document.createElement('h3')
  label.className = 'row-label'
  label.innerHTML = `<span></span><span class="row-count">${items.length}</span>`
  label.firstElementChild!.textContent = topic.name
  const track = document.createElement('div')
  track.className = 'track'
  for (const e of items) {
    const chip = document.createElement('button')
    chip.type = 'button'
    chip.className = 'chip'
    chip.innerHTML = `<span class="chip-rom" lang="ko-Latn"></span><span class="chip-en"></span>`
    chip.firstElementChild!.textContent = e.romanization
    chip.lastElementChild!.textContent = e.english
    chip.setAttribute('aria-label', `Play ${e.english}: ${e.romanization}`)
    chip.addEventListener('click', () => {
      chip.classList.add('playing')
      play(e.id, 'normal', undefined, () => chip.classList.remove('playing'))
    })
    track.append(chip)
  }
  // Once someone swipes, scrolls or tabs through a row, it's theirs: stop driving it from the page scroll.
  const takeOver = () => (track.dataset.manual = 'true')
  for (const type of ['pointerdown', 'wheel', 'focusin', 'touchstart'] as const) track.addEventListener(type, takeOver, { passive: true })
  row.append(label, track)
  rowsEl.append(row)
  return { track, direction: i % 2 === 0 ? 1 : -1 }
})

// ---------- Practice: a phone whose screen follows the step being read ----------

const phone = $<HTMLElement>('.phone')
const screens = practiceScreens()
$('.phone-screen', phone).innerHTML = screens.map((html, i) => `<div class="screen" data-screen="${i + 1}">${html}</div>`).join('')
for (const step of $$<HTMLElement>('.step')) {
  // On small screens each step carries its own phone instead of a sticky one.
  const n = Number(step.dataset.stepIndex)
  step.insertAdjacentHTML('beforeend', `<div class="step-phone" aria-hidden="true"><div class="phone-screen"><div class="screen">${screens[n - 1]}</div></div></div>`)
}
const stepObserver = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      const n = (entry.target as HTMLElement).dataset.stepIndex!
      phone.dataset.active = n
      for (const s of $$('.step')) s.classList.toggle('active', (s as HTMLElement).dataset.stepIndex === n)
    }
  },
  { rootMargin: '-45% 0px -45% 0px' },
)
for (const s of $$('.step')) stepObserver.observe(s)

function practiceScreens(): string[] {
  const e = expression('bathroom-where')
  const picture = illustrationSvg(e.id) ?? ''
  // Options as a real Speak question offers them: from the course only.
  const options = ['station-where', 'bathroom-where', 'where-is-it', 'go-straight'].map(expression)
  const bar = (n: number) => `<div class="app-bar"><span>✕</span><i><b style="width:${n}%"></b></i></div>`
  return [
    `${bar(20)}
     <p class="app-eyebrow">New Expression</p>
     <div class="app-picture">${picture}</div>
     <p class="app-rom">${e.romanization}</p>
     <p class="app-hangul" lang="ko">${e.hangul}</p>
     <p class="app-en">${e.english}</p>
     <div class="app-play"><span class="app-btn">▶</span><span class="app-btn soft">0.75×</span></div>
     <span class="app-primary">Next</span>`,
    `${bar(55)}
     <p class="app-eyebrow">Say it in Korean</p>
     <p class="app-prompt">${e.english}</p>
     ${options.map((o) => `<span class="app-option${o.id === e.id ? ' right' : ''}">${o.romanization}</span>`).join('')}
     <span class="app-primary">Next</span>`,
    `<p class="app-brand">Lingo Lite</p>
     <p class="app-hello" lang="ko">안녕하세요!</p>
     <div class="app-stats"><p><b>12</b>reviews due</p><p><b>38</b>Learned</p><p><b>3/17</b>Batches</p></div>
     <span class="app-primary">Continue · review 12</span>
     <span class="app-secondary">New Batch · 15 Expressions</span>`,
    `<div class="app-show">
       <div class="app-picture big">${picture}</div>
       <p class="app-show-hangul" lang="ko">${e.hangul}</p>
       <p class="app-rom">${e.romanization}</p>
       <p class="app-en">${e.english}</p>
       <p class="app-hint">Tap anywhere to close</p>
     </div>`,
  ]
}

// ---------- Echo: the score ring counts up once, when it comes into view ----------

const echo = $<HTMLElement>('.echo-visual')
const SCORE = 92
new IntersectionObserver(
  (entries, observer) => {
    if (!entries.some((e) => e.isIntersecting)) return
    observer.disconnect()
    const set = (v: number) => {
      echo.style.setProperty('--score', String(v))
      $('[data-score]', echo).textContent = String(Math.round(v))
    }
    if (reduced) return set(SCORE)
    const start = performance.now()
    const step = (now: number) => {
      const t = clamp01((now - start) / 1400)
      set(SCORE * (1 - (1 - t) ** 3))
      if (t < 1) requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  },
  { threshold: 0.5 },
).observe(echo)

// ---------- Focus: pin a phrase and it moves up the queue ----------

const focusList = $<HTMLUListElement>('.focus-list')
const FOCUS = ['water-please', 'card-ok', 'bill-please', 'english-menu']
const pinned: string[] = []
for (const id of FOCUS) {
  const e = expression(id)
  const li = document.createElement('li')
  li.dataset.id = id
  li.innerHTML = `<span class="focus-text"><span class="focus-rom" lang="ko-Latn"></span><span class="focus-en"></span></span>
    <button type="button" class="pin" aria-pressed="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.5 3.5h5v5.5l3 3v1.5h-11V12l3-3z"/><path d="M12 13.5v7"/></svg></button>`
  $('.focus-rom', li).textContent = e.romanization
  $('.focus-en', li).textContent = e.english
  const pin = $<HTMLButtonElement>('.pin', li)
  pin.setAttribute('aria-label', `Pin ${e.english}`)
  pin.addEventListener('click', () => {
    const on = !pinned.includes(id)
    if (on) pinned.push(id)
    else pinned.splice(pinned.indexOf(id), 1)
    pin.setAttribute('aria-pressed', String(on))
    li.classList.toggle('pinned', on)
    reorderFocus()
  })
  focusList.append(li)
}

/** Pinned phrases first, in the order they were pinned, sliding to their new places. */
function reorderFocus() {
  const items = $$<HTMLLIElement>('li', focusList)
  const before = new Map(items.map((li) => [li, li.getBoundingClientRect().top]))
  const order = [...pinned, ...FOCUS.filter((id) => !pinned.includes(id))]
  for (const id of order) focusList.append(items.find((li) => li.dataset.id === id)!)
  if (reduced) return
  for (const li of items) {
    const dy = before.get(li)! - li.getBoundingClientRect().top
    if (!dy) continue
    li.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.7,.2,1)' })
  }
}

// ---------- Offline: the airplane-mode switch ----------

const toggle = $<HTMLButtonElement>('.switch')
toggle.addEventListener('click', () => {
  const on = toggle.getAttribute('aria-checked') !== 'true'
  toggle.setAttribute('aria-checked', String(on))
  $('.offline-demo').classList.toggle('offline', on)
})

// ---------- Closing phrase, filled as the last section scrolls into place ----------

// A course goodbye (said as you leave); an omitted Expression is never shown here.
const finalPhrase = syllables($<HTMLElement>('.final-phrase'), expression('goodbye-staying').romanization)

// ---------- Scroll and pointer: one animation frame drives every scroll-linked piece ----------

const topbar = $<HTMLElement>('.topbar')
const heroEl = $<HTMLElement>('.hero')
const situations = $<HTMLElement>('.situations')
const finalEl = $<HTMLElement>('.final')
let queued = false

function schedule() {
  if (queued) return
  queued = true
  requestAnimationFrame(update)
}

function update() {
  queued = false
  const vh = innerHeight
  topbar.classList.toggle('solid', scrollY > heroEl.offsetHeight - 80)

  if (!reduced) {
    const r = situations.getBoundingClientRect()
    const progress = clamp01((vh - r.top) / (vh + r.height))
    for (const { track, direction } of rows) {
      if (track.dataset.manual) continue
      const room = track.scrollWidth - track.clientWidth
      const middle = room / 2
      track.scrollLeft = middle + (progress - 0.5) * Math.min(room, 900) * direction
    }
  }

  const f = finalEl.getBoundingClientRect()
  finalPhrase.fill(reduced ? 1 : clamp01((vh - f.top) / (vh * 0.8)))
}

addEventListener('scroll', schedule, { passive: true })
addEventListener('resize', schedule)
update()
