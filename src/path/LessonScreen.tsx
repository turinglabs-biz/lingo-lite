import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { reportProblem } from '../analytics/analytics.ts'
import { playRecording, stopClip } from '../audio/player.ts'
import type { Speed } from '../audio/voices.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import { Illustration } from '../components/Illustration.tsx'
import { PlayButtons } from '../components/PlayButtons.tsx'
import { onHelpOpen } from '../help/Help.tsx'
import { hasSound } from '../packs/active.ts'
import { LanguageSlot } from '../packs/LanguageSlot.tsx'
import { setQuiet, useQuiet } from '../quiet.ts'
import { referenceOpen } from '../reference.ts'
import { SessionFrame } from '../session/parts.tsx'
import { DiscardButton } from './Discard.tsx'
import { chime, wake } from './game/chime.ts'
import { Flap } from './game/Flap.tsx'
import './game/game.css'
import { cues, drawn, expression, firstLesson, isListening, lessonMap, optionLabel, whyOf, type LessonMap } from './lesson.ts'
import { isScored, RATINGS, stepsOf, type Challenge, type Marks, type Response } from './plan.ts'
import { ResultScreen, type Result } from './ResultScreen.tsx'
import { answer, claimResult, clearedIn, creditFinishes, dayReward, finishRun, isGone, mark, next, openAttempt, outlook, passedElsewhere, type Attempt } from './store.ts'

// One attempt, from what is saved about it: due reviews, the new Expressions, the scored checks, then the result. A set
// of reviews (R07) is the same with reviews only. Every step is saved before the next one shows, so the attempt can be
// paused or closed anywhere and opened again there.

/** One save at a time. After a failure, "Retry save" repeats exactly the same one. */
function useSave(onGone: () => void) {
  const [state, setState] = useState<'idle' | 'saving' | 'failed'>('idle')
  const last = useRef<(() => Promise<void>) | null>(null)
  const busy = useRef(false)
  const save = async (operation: () => Promise<void>) => {
    if (busy.current) return
    busy.current = true
    last.current = operation
    setState('saving')
    try {
      await operation()
      setState('idle')
    } catch (err) {
      if (isGone(err)) onGone()
      else {
        setState('failed')
        reportProblem('save_failed')
      }
    } finally {
      busy.current = false
    }
  }
  return { state, save, retry: () => last.current && save(last.current) }
}

/** The step's one main button. It becomes "Retry save" in place, so keyboard focus stays on it. */
function SaveButton({ saver, onSave, disabled = false, children }: { saver: ReturnType<typeof useSave>; onSave: () => void; disabled?: boolean; children: ReactNode }) {
  const failed = saver.state === 'failed'
  return (
    <>
      {failed && <p className="notice" role="alert">Couldn’t save</p>}
      <button type="button" className="primary-action" disabled={disabled} aria-disabled={saver.state === 'saving' || undefined} onClick={failed ? saver.retry : onSave}>
        {failed ? 'Retry save' : children}
      </button>
    </>
  )
}

/** A step's heading takes focus as it appears, so a screen reader reads each step and result once. */
function useFocusOnMount<T extends HTMLElement>() {
  const ref = useRef<T>(null)
  useEffect(() => ref.current?.focus(), [])
  return ref
}

/** Attempts only move forward, so one read before a save can't undo what that save returned. */
const newer = (now: Attempt, read: Attempt) => (read.at < now.at || (read.at === now.at && read.responses.size < now.responses.size) ? now : read)

export function LessonScreen({ attempt: opened, onDone, onNext, onRecall, onGone }: { attempt: Attempt; onDone: () => void; onNext: () => void; onRecall: () => void; onGone: () => void }) {
  const [attempt, setAttempt] = useState(opened)
  const [result, setResult] = useState<Result | null>(null)
  const finishedAt = useRef<Date | null>(null)
  const { at, responses, content, marks, run } = attempt
  const { challenges, teach, kind } = run.plan
  const runId = run.id
  const map = lessonMap(run.plan.lessonId)

  const adopt = useCallback((read: Attempt) => setAttempt((now) => newer(now, read)), [])
  const gone = useRef(onGone)
  useEffect(() => {
    gone.current = onGone
  })
  const reopen = useCallback(
    () => openAttempt(runId).then(adopt, (err: unknown) => { if (isGone(err)) gone.current() }),
    [runId, adopt],
  )
  // Back in this tab: another one may have gone further, finished or discarded the attempt.
  const showing = !result
  useEffect(() => {
    if (!showing) return
    const refresh = () => { if (document.visibilityState === 'visible') void reopen() }
    document.addEventListener('visibilitychange', refresh)
    window.addEventListener('focus', refresh)
    // Help was just saved as opened (src/reference.ts), so the question behind it shows that.
    const stopHelp = onHelpOpen(refresh)
    return () => {
      stopHelp()
      document.removeEventListener('visibilitychange', refresh)
      window.removeEventListener('focus', refresh)
    }
  }, [showing, reopen])

  if (result) return <ResultScreen {...result} onDone={onDone} onNext={onNext} onRecall={onRecall} />

  const steps = stepsOf(run.plan)
  const step = steps[at]
  const goOn = async () => {
    const moved = await next(runId, at)
    stopClip()
    adopt(moved)
    window.scrollTo(0, 0)
  }
  const seeResults = async () => {
    stopClip()
    wake()
    // The date is captured once: a retry after midnight still credits the day the lesson was finished.
    finishedAt.current ??= new Date()
    const finish = await finishRun(runId, finishedAt.current)
    await creditFinishes()
    const [passedBefore, cleared, view, reward] = await Promise.all([passedElsewhere(finish), clearedIn(runId), outlook(), dayReward(finish.date)])
    // Last, so a read that fails before it can't use up the celebration.
    const claimed = await claimResult(finish)
    setResult({ finish, passedBefore, cleared, view, ...(reward ? { reward } : {}), ...claimed })
  }
  const forward: Forward = at === steps.length - 1 ? { label: 'See results', go: seeResults } : { label: 'Next', go: goOn }

  const answered = steps.slice(0, at).filter((s) => 'challenge' in s).length
  const title = 'teach' in step ? `New phrase ${teach.indexOf(step.teach) + 1} of ${teach.length}` : `${answered + 1} of ${challenges.length}`
  const challenge = 'challenge' in step ? challenges[step.challenge] : undefined
  // The bar moves as an answer is saved, so the last one fills it.
  const position = answered + ('challenge' in step && responses.has(step.challenge) ? 1 : 0)

  return (
    <SessionFrame title={title} position={position} total={challenges.length} onQuit={onDone} quitLabel={kind ? 'Pause review' : 'Pause lesson'} below={<LanguageSlot />}>
      {attempt.finish ? (
        <Notice key="finished" title={kind ? 'This review is finished' : 'This lesson is finished'} onGone={onGone} forward={{ label: 'See results', go: seeResults }} />
      ) : content === 'blocked' ? (
        <Blocked key={`blocked-${at}`} what={challenge ? 'question' : 'phrase'} runId={runId} onRetry={reopen} onPause={onDone} />
      ) : content === 'hidden' ? (
        <Notice key={`hidden-${at}`} title="This question is no longer available" onGone={onGone} forward={forward}>{challenge?.skipped ? 'It is left out of this review.' : 'Your answer is saved.'}</Notice>
      ) : 'teach' in step ? (
        <Teach key={step.teach} id={step.teach} map={map} forward={forward} onGone={onGone} />
      ) : (
        <Question
          // Another tab may have had to replace this question, and then a choice made here isn't one of its options.
          key={`${step.challenge}-${challenge!.scene}`}
          runId={runId}
          index={step.challenge}
          challenge={challenge!}
          map={map}
          standalone={!!kind}
          saved={marks}
          response={responses.get(step.challenge)}
          onAnswered={(r) => setAttempt((now) => ({ ...now, responses: new Map(now.responses).set(step.challenge, r) }))}
          forward={forward}
          onGone={onGone}
        />
      )}
    </SessionFrame>
  )
}

interface Forward {
  label: string
  go: () => Promise<void>
}

function ForwardButton({ forward, onGone }: { forward: Forward; onGone: () => void }) {
  const saver = useSave(onGone)
  return <SaveButton saver={saver} onSave={() => saver.save(forward.go)}>{forward.label}</SaveButton>
}

function Notice({ title, forward, onGone, children }: { title: string; forward: Forward; onGone: () => void; children?: ReactNode }) {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  return (
    <>
      <h2 className="path-question" tabIndex={-1} ref={heading}>{title}</h2>
      {children && <p>{children}</p>}
      <ForwardButton forward={forward} onGone={onGone} />
    </>
  )
}

/** The saved step may not be shown and nothing approved can stand in for it. It never counts as answered. */
function Blocked({ what, runId, onRetry, onPause }: { what: string; runId: string; onRetry: () => void; onPause: () => void }) {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  return (
    <>
      <h2 className="path-question" tabIndex={-1} ref={heading}>This {what} isn’t available</h2>
      <p>Your earlier answers are saved. You can pause and come back after an update, or discard this attempt.</p>
      <button type="button" className="primary-action" onClick={onRetry}>Try again</button>
      <button type="button" className="secondary-action" onClick={onPause}>Pause for now</button>
      <DiscardButton runId={runId} onDiscarded={onPause} />
    </>
  )
}

function Teach({ id, map, forward, onGone }: { id: string; map?: LessonMap; forward: Forward; onGone: () => void }) {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  const e = expression(id)
  return (
    <>
      <h2 className="english-prompt" tabIndex={-1} ref={heading}>{e.english}</h2>
      <Illustration expressionId={id} />
      <ExpressionView expression={e} showEnglish={false} />
      <PlayButtons expressionId={id} size="large" />
      <p>{whyOf(map, id)}</p>
      {e.heard && <p className="muted">You’ll hear this one. You only need to understand it, not say it.</p>}
      <ForwardButton forward={forward} onGone={onGone} />
    </>
  )
}

function Question({ runId, index, challenge: c, map, standalone, saved, response, onAnswered, forward, onGone }: {
  runId: string
  index: number
  challenge: Challenge
  map?: LessonMap
  /** In a set of reviews, not a lesson. */
  standalone: boolean
  /** What already happened on this question, before a restart included. */
  saved: Marks
  response?: Response
  onAnswered: (response: Response) => void
  forward: Forward
  onGone: () => void
}) {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  const choices = useRef<HTMLDivElement>(null)
  const saver = useSave(onGone)
  const quiet = useQuiet()
  const [added, setAdded] = useState<Marks>({})
  const [playFailed, setPlayFailed] = useState(false)
  const [picked, setPicked] = useState<string | null>(null)
  /** Marks that couldn't be saved, so what they stand for isn't shown yet. */
  const [unsaved, setUnsaved] = useState<Marks | null>(null)
  const marks: Marks = { ...saved, ...added }
  const gone = useRef(onGone)
  useEffect(() => {
    gone.current = onGone
  })

  /** Saved first and shown second, so closing the app can't undo what the learner has already seen. */
  const add = useCallback(async (more: Marks) => {
    try {
      await mark(runId, index, more)
      setAdded((now) => ({ ...now, ...more }))
      setUnsaved(null)
    } catch (err) {
      if (isGone(err)) gone.current()
      else {
        setUnsaved((now) => ({ ...now, ...more }))
        reportProblem('save_failed')
      }
    }
  }, [runId, index])

  const answered = !!response
  // The button just pressed is gone, so keyboard focus moves on to the choices. Quiet's own button stays, and keeps it.
  useEffect(() => {
    if (added.thought || (added.written && document.activeElement === document.body)) choices.current?.focus()
  }, [added.thought, added.written])
  // Quiet, or a recording that doesn't play, turns an unanswered listening question into its written form for good.
  const listening = isListening(c)
  const toWrite = listening && !answered && !marks.written && (quiet || playFailed)
  useEffect(() => {
    if (toWrite) void add({ written: true })
  }, [toWrite, add])

  // Once answered, the question stays in the form it was answered in. Only a listening question has a silent form.
  const mode = response?.mode ?? (listening && marks.written ? 'silent' : 'sound')
  const { played, written, given, thinkFirst, pictured } = cues(c, mode)
  const open = answered || (thinkFirst ? !!marks.thought : played ? !!marks.heard && !toWrite : true)
  const locked = answered || saver.state !== 'idle'
  const scored = isScored(c)
  const labels = (map ?? firstLesson).labels

  const play = async (speed: Speed) => {
    const outcome = await playRecording(given, speed)
    if (outcome === 'ended') await add({ heard: true })
    // A replay that fails after the recording was heard changes nothing.
    if (outcome === 'failed' && !marks.heard) {
      setPlayFailed(true)
      reportProblem('audio_failed')
    }
  }
  const check = (choice: string | null) => {
    if (!choice) return
    stopClip()
    // Fixed now, so a retry saves the same answer. The saved one wins if another tab answered first.
    const how = { assisted: !!marks.assisted, mode }
    wake()
    void saver.save(async () => {
      const saved = await answer(runId, index, choice, how)
      onAnswered(saved)
      if (saved.correct) chime('right')
    })
  }

  return (
    <>
      <div className="prompt">
        {c.kind === 'review' && <span className="eyebrow">{!standalone ? 'Review · not part of the score' : c.extra ? 'Extra practice' : 'Due review'}</span>}
        <h2 id="question" className="path-question" tabIndex={-1} ref={heading}>
          <span>{c.scene}</span> <b>{c.ask}</b>
        </h2>
      </div>

      {/* The picture is the question, so a screen reader needs it too. It says the meaning, never the answer. */}
      {pictured && !answered && drawn(c.target) && <div role="img" aria-label={expression(c.target).english}><Illustration expressionId={c.target} size="large" /></div>}

      {played && !answered && !toWrite && (
        <>
          <div className="play-buttons large">
            <button type="button" className="play" onClick={() => play('normal')} aria-label={labels.play}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
              </svg>
            </button>
            <button type="button" className="play slow" onClick={() => play('slow')} aria-label={labels.playSlow}>0.75×</button>
          </div>
          <p className="muted" role="status">{marks.heard ? (c.cue || c.optionsAs === 'text' ? 'Now choose your answer.' : 'Now choose what you heard.') : 'Play the recording to the end, then choose.'}</p>
          {!locked && <button type="button" className="secondary-action" onClick={() => setQuiet(true)}>Can’t listen now · turn on Quiet</button>}
        </>
      )}
      {listening && playFailed && !answered && <p className="notice" role="status">The recording didn’t play. Read it instead.</p>}
      {written && !answered && <ExpressionView expression={expression(given)} showEnglish={false} />}
      {listening && written && !answered && !playFailed && <PlayButtons expressionId={given} />}
      {listening && quiet && !answered && (hasSound() ? (
        <>
          <p className="muted small" role="status">Quiet is on in the whole app, so listening questions are written. {scored ? 'The score is the same.' : 'This listening review stays due.'}</p>
          <button type="button" className="secondary-action" onClick={() => setQuiet(false)}>Turn Quiet off</button>
        </>
      ) : (
        <p className="muted small" role="status">This language has no recordings, so listening questions are written. The score is the same.</p>
      ))}

      {marks.assisted && !answered && <p className="muted small">You opened Help or other phrases, so this one won’t {scored ? 'count toward your score' : 'change when you see it again'}.{referenceOpen(true) && ' They are still open in another tab or window. Close them there before the next question.'}</p>}

      {unsaved && !answered && (
        <>
          <p className="notice" role="alert">Couldn’t save</p>
          <button type="button" className="primary-action" onClick={() => add(unsaved)}>Retry save</button>
        </>
      )}

      {thinkFirst && !open && !unsaved && <button type="button" className="primary-action" onClick={() => add({ thought: true })}>I’ve thought or said it</button>}

      {open && c.selfRated && !answered && (
        <div className="path-rating" role="group" aria-labelledby="question" tabIndex={-1} ref={choices}>
          <Answer target={c.target} />
          <p>Did you recall it without help? The app can’t check this, so it only sets when you see the phrase again.</p>
          <SaveButton saver={saver} onSave={() => check(RATINGS.recalled)}>I recalled it</SaveButton>
          {saver.state !== 'failed' && <button type="button" className="secondary-action" aria-disabled={saver.state === 'saving' || undefined} onClick={() => check(RATINGS.helped)}>I needed help</button>}
        </div>
      )}

      {open && !c.selfRated && (
        <div className="options" role="radiogroup" aria-labelledby="question" tabIndex={-1} ref={choices}>
          {c.options.map((id) => {
            const chosen = (response?.picked ?? picked) === id
            const right = answered && id === c.target
            const state = !answered ? '' : right ? 'right' : chosen ? 'wrong' : 'dim'
            return (
              <label key={id} className={`option path-option ${state}`}>
                <input type="radio" name={`challenge-${index}`} checked={chosen} disabled={locked} onChange={() => setPicked(id)} />
                <span>
                  {c.optionsAs === 'korean' ? <ExpressionView expression={expression(id)} size="compact" showEnglish={false} /> : optionLabel(map, c, id)}
                  {right && <small>Right answer</small>}
                  {answered && chosen && !right && <small>Your answer</small>}
                </span>
              </label>
            )
          })}
        </div>
      )}

      {open && !c.selfRated && !answered && <SaveButton saver={saver} disabled={!picked} onSave={() => check(picked)}>Check</SaveButton>}

      {response && (
        <>
          <Feedback challenge={c} why={whyOf(map, c.target)} response={response} />
          <ForwardButton forward={forward} onGone={onGone} />
        </>
      )}
    </>
  )
}

const Answer = ({ target }: { target: string }) => (
  <div className="answer">
    <Illustration expressionId={target} size="small" />
    <ExpressionView expression={expression(target)} size="medium" />
    <PlayButtons expressionId={target} />
  </div>
)

/** Shows the target only: translating a wrong pick could give away a later answer. */
function Feedback({ challenge: c, why, response }: { challenge: Challenge; why: string; response: Response }) {
  const heading = useFocusOnMount<HTMLHeadingElement>()
  return (
    <div className={`path-feedback ${response.correct ? 'is-right' : 'is-missed'}`}>
      <div className="verdict">
        <Flap mood={response.correct ? 'happy' : 'oops'} />
        {response.correct && <span className="sparks" aria-hidden="true">{[0, 1, 2, 3, 4, 5, 6].map((i) => <i key={i} className="paper" />)}</span>}
        <h3 tabIndex={-1} ref={heading}>{c.selfRated ? (response.correct ? 'You recalled it' : 'You needed help') : response.correct ? 'Correct' : 'Not quite'}</h3>
      </div>
      {isScored(c) && response.assisted && <p>You opened Help or other phrases, so this one doesn’t count toward your score.</p>}
      {c.cue && <p>What they said means “{expression(c.cue).english}”</p>}
      {why && <p>{why}</p>}
      <Answer target={c.target} />
    </div>
  )
}
