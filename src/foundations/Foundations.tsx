import { useEffect, useRef, useState } from 'react'
import { playClip, startRecording, stopClip } from '../audio/player.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import { PlayButtons } from '../components/PlayButtons.tsx'
import { ShowCard } from '../components/ShowCard.tsx'
import { db } from '../db.ts'
import { HelpButton } from '../help/Help.tsx'
import { shuffle } from '../domain/choices.ts'
import { useIgnored } from '../progress/ignored.tsx'
import { Counting } from './Counting.tsx'
import { advance, canCheck, choices, recommend, type Step } from './checks.ts'
import { course, type Lesson, type Term } from './course.ts'

import { units } from './units.ts'
import { packLessons } from './packLessons.ts'
import { activePack } from '../packs/active.ts'

declare const __FOUNDATION_TERMS__: Term[]
/**
 * Start Here in order: the five foundations, then the travel units. A downloaded pack brings only its own lessons
 * (none for most packs); Korean's are Korean content.
 */
const pack = activePack()
export const lessons = pack ? packLessons(pack.content) : [...course(__FOUNDATION_TERMS__), ...units]

type Navigation = { completed: Set<string>; open: (lesson: Lesson) => void }

export function LessonList({ completed, open }: Navigation) {
  const next = recommend(lessons, completed)
  const item = (lesson: Lesson) => (
    <li key={lesson.id}>
      <button type="button" className="row" onClick={() => open(lesson)}>
        <span>{lessons.indexOf(lesson) + 1}. {lesson.title}</span>
        <span className="small muted">
          {completed.has(lesson.id) ? 'Done' : lesson === next ? 'Up next' : lesson.gap ? 'Practice only' : 'Start'}
        </span>
      </button>
    </li>
  )
  const situations = lessons.filter(l => l.conversation)
  if (!lessons.length) return null
  return (
    <>
      <h2>Start Here</h2>
      <ol className="list">{lessons.filter(l => !l.conversation).map(item)}</ol>
      {situations.length > 0 && (
        <>
          <h3>Travel situations</h3>
          <ol className="list" start={lessons.indexOf(situations[0]) + 1}>{situations.map(item)}</ol>
        </>
      )}
    </>
  )
}

function Playback({ term, heard }: { term: Term; heard: () => void }) {
  const [failed, setFailed] = useState(false)
  const request = useRef(0)
  async function listen(speed: 'normal' | 'slow') {
    const current = ++request.current
    const played = await startRecording(term.id, speed)
    if (current !== request.current) return
    setFailed(!played)
    if (played) heard()
  }
  return (
    <>
      <div className="play-buttons">
        <button className="secondary-action" onClick={() => listen('normal')}>Listen</button>
        <button className="secondary-action" onClick={() => listen('slow')}>Slow</button>
      </div>
      {failed && <p role="alert">Couldn’t play the recording. Tap Listen to retry.</p>}
    </>
  )
}

// Optional month recall has no path to a completion or an Expression review.
function MonthPractice({ items }: { items: Term[] }) {
  const [months] = useState(() => shuffle(items, Math.random))
  const [index, setIndex] = useState(0)
  const [played, setPlayed] = useState(false)
  const [pick, setPick] = useState<Term>()
  const month = months[index]
  const [options, setOptions] = useState(() => monthChoices(month))
  function monthChoices(target: Term) {
    return shuffle([target, ...shuffle(items.filter(t => t !== target), Math.random).slice(0, 3)], Math.random)
  }
  if (!month) return <p>All twelve months practised.</p>
  return (
    <div className="options">
      <b>Which month? · {index + 1} of 12</b>
      <Playback key={month.id} term={month} heard={() => setPlayed(true)} />
      {played && options.map(t => (
        <button key={t.id} className="option" disabled={pick === month} onClick={() => setPick(t)}>{t.english}</button>
      ))}
      {pick && pick !== month && <p role="status">Try again.</p>}
      {pick === month && (
        <button className="primary-action" onClick={() => {
          const next = months[index + 1]
          if (next) setOptions(monthChoices(next))
          setPlayed(false)
          setPick(undefined)
          setIndex(index + 1)
        }}>{month.english} · {index === 11 ? 'Finish' : 'Next'}</button>
      )}
    </div>
  )
}

function FullScreen({ term, close }: { term: Term; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    return () => el.close()
  }, [])
  return (
    <dialog ref={dialog} className="foundation-show" aria-label={term.english} onCancel={close}>
      <ShowCard expression={term} onClose={close} />
      <button className="secondary-action" onClick={close}>Close</button>
      {/* The card is modal, so it carries its own Help button; Help opens over it. */}
      <HelpButton />
    </dialog>
  )
}

function Example({ term, label, show }: { term: Term; label?: string; show: () => void }) {
  const text = <ExpressionView expression={term} size="compact" />
  return (
    <li className="row">
      <div className="foundation-copy">
        {label && <div className="muted small">{label}</div>}
        {term.heard ? text : (
          <button className="row-main" aria-label={`Show ${term.english} full screen`} onClick={show}>{text}</button>
        )}
      </div>
      <PlayButtons expressionId={term.id} />
    </li>
  )
}

function Check({ lesson, finish }: { lesson: Lesson; finish: (passed: boolean) => void }) {
  const ignored = useIgnored()
  const [step, setStep] = useState<Step>('listen')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [meaning] = useState(() => choices(lesson, 'meaning', ignored))
  const [korean] = useState(() => choices(lesson, 'korean', ignored))
  const listening = step === 'listen' || step === 'meaning'

  async function answer(pick: string) {
    const next = advance(lesson, step, pick)
    if (step === next) return setError('Try again.')
    setError('')
    if (next === 'passed' || next === 'practised') {
      if (next === 'passed') {
        try {
          setSaving(true)
          await db.foundations.put({ id: lesson.id })
        } catch {
          setSaving(false)
          setError('Couldn’t save. Pick your answer again to retry.')
          return
        }
      }
      void playClip(lesson.say.id, 'normal')
      finish(next === 'passed')
    } else {
      if (next === 'say') stopClip()
      setStep(next)
    }
  }

  return (
    <div className="options">
      <b>{listening ? '1 of 2 · What did you hear?' : '2 of 2 · Say it aloud'}</b>
      {listening ? <Playback term={lesson.listen} heard={() => step === 'listen' && answer('played')} /> : <p>{lesson.prompt}</p>}
      {step === 'say' && <button className="primary-action" onClick={() => answer('spoken')}>I said it</button>}
      {(step === 'meaning' || step === 'korean') && (listening ? meaning : korean).map(option => (
        <button key={option.id} disabled={saving} className="option" onClick={() => answer(option.id)}>
          {listening ? option.label : <ExpressionView expression={option.term!} size="compact" showEnglish={false} />}
        </button>
      ))}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}

export function Foundations({ lesson, completed, open, close, practise }: Navigation & {
  lesson: Lesson
  close: () => void
  /** Opens a travel unit's Conversation, whether or not any lesson is done. */
  practise?: (conversationId: string) => void
}) {
  const ignored = useIgnored()
  const [showing, show] = useState<Term>()
  const [stage, setStage] = useState<'study' | 'check' | 'passed' | 'practised'>('study')
  const [practice, setPractice] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [stage])
  useEffect(() => stopClip, [])
  const next = recommend(lessons, new Set([...completed, ...(stage === 'passed' ? [lesson.id] : [])]))
  const conversation = lesson.conversation && practise && (
    <button className="secondary-action" onClick={() => { stopClip(); practise(lesson.conversation!) }}>
      Practise the conversation
    </button>
  )
  return (
    <section className="screen foundation">
      <button className="row-main" onClick={close}>‹ Back</button>
      <h1 tabIndex={-1} ref={heading}>{lesson.title}</h1>
      {stage === 'study' ? (
        <>
          <p>{lesson.goal}</p>
          {lesson.gap && <p className="notice"><b>Practice only. </b>{lesson.gap} This won’t complete the lesson.</p>}
          {lesson.id === 'numbers' && <Counting lesson={lesson} />}
          <ul className="list">
            {lesson.examples.map(({ label, term }) => (
              <Example key={term.id} label={label} term={term} show={() => show(term)} />
            ))}
          </ul>
          {canCheck(lesson, ignored) ? (
            <button className="primary-action" onClick={() => { stopClip(); setStage('check') }}>Try both checks</button>
          ) : <p>Some phrases are marked Ignored. Restore them in Phrasebook to try both checks.</p>}
          {conversation}
          {lesson.groups.map(group => (
            <details key={group.title}>
              <summary>{group.title}</summary>
              <p>{group.hint}</p>
              <ul className="list">
                {group.items.map(term => <Example key={term.id} term={term} show={() => show(term)} />)}
              </ul>
              {lesson.id === 'dates' && (
                practice ? <MonthPractice items={group.items} /> :
                  <button className="secondary-action" onClick={() => setPractice(true)}>Practise months</button>
              )}
            </details>
          ))}
        </>
      ) : stage === 'check' ? (
        <>
          <Check lesson={lesson} finish={passed => setStage(passed ? 'passed' : 'practised')} />
          <button className="secondary-action" onClick={() => { stopClip(); setStage('study') }}>Review examples</button>
        </>
      ) : (
        <>
          <p role="status">{stage === 'passed' ? 'Lesson complete.' : 'Practice finished. This lesson is still in progress.'}</p>
          <ExpressionView expression={lesson.say} size="medium" />
          <PlayButtons expressionId={lesson.say.id} />
          {conversation}
          {next && next.id !== lesson.id && <button className="primary-action" onClick={() => open(next)}>Next · {next.title}</button>}
          <button className="secondary-action" onClick={() => { stopClip(); setStage('study') }}>Practise again</button>
        </>
      )}
      {stage !== 'check' && <LessonList completed={completed} open={item => {
        if (item.id !== lesson.id) return open(item)
        stopClip()
        setStage('study')
        window.scrollTo(0, 0)
      }} />}
      {showing && <FullScreen term={showing} close={() => show(undefined)} />}
    </section>
  )
}
