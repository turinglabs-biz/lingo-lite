import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { expression, firstLesson, lessonMap, optionLabel } from './lesson.ts'
import { LessonScreen } from './LessonScreen.tsx'
import { MissList } from './Misses.tsx'
import { PathList } from './PathList.tsx'
import { planLesson, type Challenge, type Plan } from './plan.ts'
import type { Attempt } from './store.ts'

// What each step shows before the learner does anything. Everything after a tap is in scripts/loop-browser.mjs.

const plan = planLesson({ map: firstLesson, now: 0 })
const render = (over: Partial<Plan>, state: Partial<Attempt> = {}) =>
  screen({ run: { id: 'r', epoch: 'e', startedAt: 0, at: 0, plan: { ...plan, ...over } }, ...state })
const screen = (over: Partial<Attempt> & Pick<Attempt, 'run'>) =>
  renderToStaticMarkup(createElement(LessonScreen, { attempt: { at: 0, responses: new Map(), content: 'ok', marks: {}, ...over }, onDone() {}, onNext() {}, onRecall() {}, onGone() {} }))
const alone = (c: Challenge, state: Partial<Attempt> = {}) => render({ teach: [], challenges: [c] }, state)
const radios = (html: string) => html.match(/type="radio"/g)?.length ?? 0

it('opens on the first new phrase, with its meaning, both spellings and labelled playback', () => {
  const html = render({})
  for (const part of ['New phrase 1 of 3', '>Hello</h2>', 'an-nyeong-ha-se-yo', '안녕하세요', 'aria-label="Play"', 'aria-label="Play slowly"', '>Next<']) expect(html).toContain(part)
})

it('opens on due reviews when there are any, outside the score', () => {
  const review: Challenge = { kind: 'review', target: 'sorry', scene: 'I’m sorry', ask: 'How do you say this?', optionsAs: 'korean', options: ['yes', 'sorry'] }
  const html = render({ challenges: [review, ...plan.challenges] })
  expect(html).toContain('1 of 9')
  expect(html).toContain('not part of the score')
  expect(radios(html)).toBe(0)
})

it.each(plan.challenges.map((c, i) => [i + 1, c] as const))('check %i shows no answer too early', (_, c) => {
  const html = alone(c)
  const { hangul, romanization } = expression(c.target)
  expect(html).toContain('1 of 1')
  expect(html).not.toMatch(/checked|Right answer|Correct/)
  if (c.kind === 'recall' || c.kind === 'listening') {
    // The options and the Korean are not on the page at all, so nothing can read them out early.
    expect(radios(html)).toBe(0)
    for (const secret of [hangul, romanization]) expect(html).not.toContain(secret)
    expect(html).toContain(c.kind === 'recall' ? 'I’ve thought or said it' : 'Can’t listen now')
  } else {
    expect(radios(html)).toBe(4)
    expect(html).toMatch(/<button[^>]*disabled=""[^>]*>Check/)
    // Purpose options need the Korean as their cue.
    if (c.optionsAs !== 'korean') expect(html).toContain(hangul)
    for (const id of c.options) expect(html).toContain(c.optionsAs === 'korean' ? expression(id).hangul : optionLabel(firstLesson, c, id))
  }
})

it('opens each question again exactly as it was left', () => {
  const [listening, recall] = (['listening', 'recall'] as const).map((kind) => plan.challenges.find((c) => c.kind === kind)!)
  expect(radios(alone(recall, { marks: { thought: true } }))).toBe(4)
  const heard = alone(listening, { marks: { heard: true } })
  expect(radios(heard)).toBe(4)
  expect(heard).not.toContain(expression(listening.target).hangul)
  // Once written, it stays written: hearing it as well can't bring the listening form back.
  const written = alone(listening, { marks: { heard: true, written: true } })
  expect(written).toContain(expression(listening.target).hangul)
  expect(written).not.toContain('Can’t listen now')
  expect(alone(recall, { marks: { assisted: true } })).toContain('won’t count toward your score')
})

it('opens on feedback when the question was already answered', () => {
  const [c] = plan.challenges
  const html = alone(c, { responses: new Map([[0, { picked: c.target, correct: true, assisted: true, mode: 'sound' }]]) })
  for (const part of ['Correct', 'Right answer', 'doesn’t count toward your score', '>See results<']) expect(html).toContain(part)
  expect(html).not.toContain('>Check<')
})

describe('a set of reviews', () => {
  const review = (over: Partial<Challenge>): Challenge => ({ kind: 'review', direction: 'speak', target: 'sorry', scene: 'I’m sorry', ask: 'How do you say this?', optionsAs: 'korean', options: ['yes', 'sorry'], ...over })
  const recall = (c: Challenge, state: Partial<Attempt> = {}) => render({ kind: 'recall', lessonId: 'recall', teach: [], challenges: [c] }, state)
  const { hangul, english } = expression('sorry')

  it('says which are due and which are extra', () => {
    expect(recall(review({}))).toContain('Due review')
    expect(recall(review({ extra: true }))).toContain('Extra practice')
  })

  it('shows the answer to a self-rated one only after think-or-say, and then asks for the rating', () => {
    const c = review({ selfRated: true, options: ['sorry'] })
    expect(recall(c)).not.toContain(hangul)
    expect(recall(c)).not.toContain('I recalled it')
    const shown = recall(c, { marks: { thought: true } })
    for (const part of [hangul, 'I recalled it', 'I needed help', 'only sets when you see the phrase again']) expect(shown).toContain(part)
    expect(radios(shown)).toBe(0)
    const rated = recall(c, { responses: new Map([[0, { picked: 'helped', correct: false, assisted: false, mode: 'sound' }]]) })
    expect(rated).toContain('You needed help')
    expect(rated).not.toContain('I recalled it')
  })

  it('names the picture of a See review, and never says a Listen review in writing', () => {
    expect(recall(review({ direction: 'see', target: 'thank-you', scene: 'Look at the picture.', options: ['thank-you', 'yes'] }))).toContain('role="img" aria-label="Thank you"')
    const listen = recall(review({ direction: 'listen', scene: 'A phrase you’ve learned.', optionsAs: 'english' }))
    expect(listen).toContain('aria-label="Play"')
    for (const secret of [hangul, english]) expect(listen).not.toContain(secret)
  })
})

describe('a line to answer, and written answers (R09)', () => {
  const map = lessonMap('here-or-to-go')!
  const { challenges } = planLesson({ map, now: 0 })
  const show = (c: Challenge, state: Partial<Attempt> = {}) => render({ lessonId: map.id, teach: [], challenges: [c] }, state)
  const reply = challenges.find((c) => c.cue)!
  const line = expression(reply.cue!)

  it('plays the line and shows no Korean before it was heard', () => {
    const html = show(reply)
    expect(html).toContain('aria-label="Play"')
    expect(radios(html)).toBe(0)
    for (const secret of [line.hangul, line.english, expression(reply.target).hangul]) expect(html).not.toContain(secret)
  })

  it('then shows the replies, still without writing the line', () => {
    const html = show(reply, { marks: { heard: true } })
    expect(radios(html)).toBe(4)
    expect(html).toContain('Now choose your answer.')
    expect(html).toContain(expression(reply.target).hangul)
    expect(html).not.toContain(line.hangul)
  })

  it('writes the line, never the answer’s meaning, in the silent form', () => {
    const html = show(reply, { marks: { written: true } })
    expect(html).toContain(line.hangul)
    expect(radios(html)).toBe(4)
    for (const secret of [line.english, expression(reply.target).english]) expect(html).not.toContain(secret)
  })

  it('says what the line meant after the answer', () => {
    const html = show(reply, { responses: new Map([[0, { picked: reply.target, correct: true, assisted: false, mode: 'sound' }]]) })
    expect(html).toContain(`What they said means “${line.english}”`)
  })

  it('shows written answers as they are, and never an id', () => {
    const total = challenges.find((c) => c.optionsAs === 'text' && c.target === 'price-12000-heard')!
    const html = show(total, { marks: { heard: true } })
    for (const id of total.options) expect(html).toContain(id === total.target ? total.right! : id)
    expect(html).not.toContain(total.target)
  })

  it('teaches and asks a Start Here number', () => {
    const numbers = lessonMap('numbers-1-to-3')!
    const plan = planLesson({ map: numbers, now: 0 })
    const teaching = screen({ run: { id: 'r', epoch: 'e', startedAt: 0, at: 0, plan } })
    for (const part of ['New phrase 1 of 3', '일', 'aria-label="Play"']) expect(teaching).toContain(part)
    for (const c of plan.challenges) expect(() => render({ lessonId: numbers.id, teach: [], challenges: [c] }, { marks: { heard: true, thought: true } })).not.toThrow()
  })
})

it('shows nothing of a step whose content may not be shown', () => {
  const [c] = plan.challenges
  for (const [content, says, offers] of [['blocked', 'This question isn’t available', 'Discard attempt'], ['hidden', 'This question is no longer available', 'See results']] as const) {
    const html = alone(c, { content })
    for (const part of [says, offers]) expect(html).toContain(part)
    for (const secret of [c.scene, expression(c.target).hangul, expression(c.target).romanization]) expect(html).not.toContain(secret)
    expect(radios(html)).toBe(0)
  }
})

it('starts nothing else while an attempt is paused', () => {
  const lessons = [{ id: 'a', title: 'First' }, { id: 'b', title: 'Second' }]
  const html = renderToStaticMarkup(createElement(PathList, { lessons, states: ['passed', 'retry'], open: 'b', onRevisit() {} }))
  expect(html).toContain('In progress')
  expect(html).not.toContain('<button')
})

it('shows a locked lesson with what it waits for, and Revisit only on a passed one', () => {
  const lessons = [{ id: 'a', title: 'First' }, { id: 'b', title: 'Second' }, { id: 'c', title: 'Third' }]
  const html = renderToStaticMarkup(createElement(PathList, { lessons, states: ['passed', 'retry', 'locked'], onRevisit() {} }))
  for (const part of ['Passed', 'Retry available', 'Locked. Pass “Second” first.']) expect(html).toContain(part)
  expect(html.match(/<button/g)).toHaveLength(1)
})

it('explains each missed phrase and the skill to practise', () => {
  const html = renderToStaticMarkup(createElement(MissList, { lessonId: firstLesson.id, misses: [{ target: 'thank-you', checks: [{ kind: 'listening', mode: 'silent', assisted: false }, { kind: 'recall', mode: 'sound', assisted: true }] }] }))
  for (const part of ['Thank you', 'Understanding it when you read it', 'Remembering how to say it (you had help)', 'Use Thank you after someone helps you.', 'gam-sa-ham-ni-da']) expect(html).toContain(part)
})

// ---------- The scored player ----------

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
})

/** A stand-in audio element that behaves as the HTML standard says around play, pause and the natural end. */
class FakeAudio extends EventTarget {
  #src = ''
  paused = true
  ended = false
  error: object | null = null
  refuse = ''
  get src() { return this.#src }
  set src(value: string) {
    this.#src = value
    this.paused = true
    this.ended = false
    this.dispatchEvent(new Event('emptied'))
  }
  async play() {
    if (this.refuse) throw new DOMException('', this.refuse)
    this.paused = false
  }
  pause() {
    if (this.paused) return
    this.paused = true
    this.dispatchEvent(new Event('pause'))
  }
  finish() {
    this.ended = true
    this.pause()
    this.dispatchEvent(new Event('ended'))
  }
}

async function player() {
  const audio = new FakeAudio()
  vi.stubGlobal('Audio', function () { return audio })
  vi.resetModules()
  return { audio, ...(await import('../audio/player.ts')) }
}
const started = () => new Promise((resolve) => setTimeout(resolve))

it('reports a recording as ended only at its natural end', async () => {
  const { audio, playRecording, stopClip } = await player()
  const whole = playRecording('hello', 'normal')
  await started()
  audio.finish()
  expect(await whole).toBe('ended')

  const cut = playRecording('hello', 'normal')
  await started()
  stopClip()
  expect(await cut).toBe('stopped')
})

it('never counts a recording that another one replaced', async () => {
  const { audio, playRecording } = await player()
  const first = playRecording('hello', 'normal')
  await started()
  const second = playRecording('hello', 'slow')
  await started()
  audio.finish()
  expect([await first, await second]).toEqual(['stopped', 'ended'])
})

it('reports a recording that will not load, breaks off or is interrupted', async () => {
  const { audio, playRecording } = await player()
  audio.refuse = 'NotSupportedError'
  expect(await playRecording('hello', 'normal')).toBe('failed')
  audio.refuse = 'AbortError'
  expect(await playRecording('hello', 'normal')).toBe('stopped')
  audio.refuse = ''
  const broken = playRecording('hello', 'normal')
  await started()
  audio.error = {}
  audio.dispatchEvent(new Event('error'))
  expect(await broken).toBe('failed')
})
