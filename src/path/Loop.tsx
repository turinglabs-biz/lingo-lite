import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { reportProblem } from '../analytics/analytics.ts'
import { stopClip } from '../audio/player.ts'
import { activePackId, hasSound } from '../packs/active.ts'
import { packName } from '../packs/registry.ts'
import { useNow } from '../progress/useProgress.ts'
import { useQuiet } from '../quiet.ts'
import { openReference } from '../reference.ts'
import { Calendar } from './Calendar.tsx'
import { DiscardButton } from './Discard.tsx'
import { lessonMap, PATH } from './lesson.ts'
import { LessonScreen } from './LessonScreen.tsx'
import './loop.css'
import { Misses } from './Misses.tsx'
import { PathList } from './PathList.tsx'
import { localDate } from './plan.ts'
import type { RecallOffer } from './queue.ts'
import { ALL_PASSED, allPassed, ContinueDescription } from './ResultScreen.tsx'
import { creditFinishes, isGone, outlook, practice, startContinue, startLesson, startRecall, type Attempt, type ContinueStart, type Finish } from './store.ts'

const GONE = 'This attempt was ended in another tab.'

/** What the loop puts in the app's own tabs. */
export interface LoopTabs {
  home: (onConversations: () => void) => ReactNode
  stats: ReactNode
}

/**
 * Counts practice and settles dates that are over: at the start, on coming back, and when the date changes on screen. An
 * interval sees midnight, and a clock that was moved, without writing every minute.
 */
function useSettled() {
  const [state, setState] = useState<'waiting' | 'ready' | 'failed'>('waiting')
  const settle = useCallback(() => {
    setState((s) => (s === 'failed' ? 'waiting' : s))
    creditFinishes().then(() => setState('ready'), () => setState((s) => (s === 'ready' ? s : 'failed')))
  }, [])
  useEffect(() => {
    settle()
    let last = Date.now()
    const timer = setInterval(() => {
      const now = Date.now()
      if (now < last || localDate(new Date(now)) !== localDate(new Date(last))) settle()
      last = now
    }, 30_000)
    const onVisible = () => { if (document.visibilityState === 'visible') settle() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [settle])
  useEffect(() => { if (state === 'failed') reportProblem('open_failed') }, [state])
  return { state, settle }
}

/** The learning loop: its Home and calendar, and one attempt or its review at a time in place of every other screen. */
export default function Loop({ children }: { children: (tabs: LoopTabs) => ReactNode }) {
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [reviewing, setReviewing] = useState<Pick<Finish, 'runId' | 'lessonId'> | null>(null)
  const [notice, setNotice] = useState('')
  const [starting, setStarting] = useState(false)
  const busy = useRef(false)
  const settled = useSettled()

  const show = (opened: Attempt | null) => {
    stopClip()
    setReviewing(null)
    setAttempt(opened)
  }
  /** Opens an attempt, from Home or from a result. If it can't, Home says why. */
  const go = async (opening: () => Promise<ContinueStart>) => {
    if (busy.current) return
    busy.current = true
    setStarting(true)
    setNotice('')
    try {
      const opened = await opening()
      if (opened && 'retry' in opened) review(opened.retry)
      else show(opened ?? null)
    } catch (err) {
      if (!isGone(err)) reportProblem('open_failed')
      setNotice(isGone(err) ? GONE : 'Couldn’t start the lesson. Try again.')
      show(null)
    } finally {
      busy.current = false
      setStarting(false)
    }
  }
  const review = (finish: Pick<Finish, 'runId' | 'lessonId'>) => openReference(() => {
    show(null)
    setReviewing(finish)
  })
  const follow = () => go(() => startContinue())
  const recall = () => go(() => startRecall())

  if (attempt) {
    return (
      <LessonScreen
        key={attempt.run.id}
        attempt={attempt}
        onDone={() => show(null)}
        onNext={follow}
        onRecall={recall}
        onGone={() => {
          setNotice(GONE)
          show(null)
        }}
      />
    )
  }
  if (reviewing) return <Misses key={reviewing.runId} {...reviewing} onStart={show} onReview={review} onBack={() => setReviewing(null)} />
  return children({
    home: (onConversations) => <PathHome settled={settled} notice={notice} starting={starting} onOpen={go} onFollow={follow} onRecall={recall} onConversations={onConversations} />,
    stats: <Practice settled={settled} />,
  })
}

type Settled = ReturnType<typeof useSettled>

/** The minute, so what is due and what "today" means stay right while a screen stays open. */
const useToday = () => localDate(new Date(useNow()))

function Practice({ settled }: { settled: Settled }) {
  const today = useToday()
  const saved = useLiveQuery(() => practice(today), [today])
  if (settled.state === 'failed') return <Unopened onRetry={settled.settle} />
  return saved && settled.state === 'ready' ? <Calendar {...saved} today={today} /> : null
}

function Unopened({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="screen">
      <p className="notice" role="alert">Couldn’t open your saved lesson.</p>
      <button type="button" className="primary-action" onClick={onRetry}>Try again</button>
    </section>
  )
}

function PathHome({ settled, notice, starting, onOpen, onFollow, onRecall, onConversations }: {
  settled: Settled
  notice: string
  starting: boolean
  onOpen: (opening: () => Promise<Attempt>) => void
  onFollow: () => void
  onRecall: () => void
  onConversations: () => void
}) {
  const now = useNow()
  const today = localDate(new Date(now))
  const quiet = useQuiet()
  const { state, settle } = settled
  // Back from a lesson: whatever it finished is counted before anything is said about today.
  useEffect(settle, [settle])

  // Live, so a lesson finished or paused in another tab shows here too.
  const saved = useLiveQuery(
    async () => (state === 'ready' ? { practice: (await practice(today)).summary, view: await outlook(Math.max(now, Date.now())) } : undefined),
    [state, today, now, quiet],
  )

  const open = saved?.view.open
  const states = saved?.view.states ?? []
  const next = saved?.view.next
  const nextId = next && 'lessonId' in next ? next.lessonId : (saved?.view.blocked ?? '')
  // With no lesson open or next, the path is passed, and the last one stands for it.
  const lesson = lessonMap(open?.run.plan.lessonId ?? '') ?? lessonMap(nextId) ?? PATH[PATH.length - 1]
  const passed = states[PATH.indexOf(lesson)] === 'passed'
  const last = saved?.view.finishes.filter((f) => f.lessonId === lesson.id).at(-1)
  const reviewing = !!open?.run.plan.kind
  // After the last lesson there is none to name: only reviews, or nothing that has to be done.
  const after = !!saved && !open && !nextId && allPassed(saved.view)
  return (
    <section className="screen home path-home">
      <div className="home-hero">
        <span className="eyebrow">{packName(activePackId())} travel starter pack</span>
        <h1>{reviewing || (after && next?.kind === 'recall') ? 'Review' : after ? 'Caught up' : lesson.title}</h1>
      </div>
      {notice && <p className="notice" role="alert">{notice}</p>}
      {state === 'failed' && (
        <>
          <p className="notice" role="alert">Couldn’t open your saved lesson.</p>
          <button type="button" className="primary-action" onClick={settle}>Try again</button>
        </>
      )}
      {saved && next && (
        <>
          <p className="muted">{saved.practice.practisedToday ? 'Daily goal complete' : 'Today’s goal: one full lesson'}</p>
          <p className="path-streak">Streak: {days(saved.practice.current)} · Freezes: {saved.practice.freezes} of 5</p>
          {saved.practice.checkClock && <p className="notice" role="status">Check your device date. Practice since it moved backward is saved and waits to be counted.</p>}
          {after && <p>{ALL_PASSED}</p>}
          {last && (
            <p>
              {after && `“${lesson.title}”. `}
              {!passed ? `Lesson complete: ${last.correct} of ${last.total} correct. Next lesson unlocks at 80%.`
                : last.passed ? `Lesson passed: ${last.correct} of ${last.total} correct.`
                : `Revisit: ${last.correct} of ${last.total} correct. Your pass still counts.`}
            </p>
          )}
          {open && (
            <>
              <p>Paused: {open.responses.size} of {open.run.plan.challenges.filter((c) => !c.skipped).length} answered.</p>
              <button type="button" className="primary-action" onClick={onFollow} aria-disabled={starting}>{reviewing ? 'Resume review' : 'Resume lesson'}</button>
              <DiscardButton runId={open.run.id} />
            </>
          )}
          {(next.kind === 'lesson' || next.kind === 'detour') && (
            <>
              <button type="button" className="primary-action" onClick={onFollow} aria-disabled={starting}>Continue</button>
              <ContinueDescription view={saved.view} />
            </>
          )}
          {next.kind === 'retest' && last && <button type="button" className="primary-action" onClick={onFollow} aria-disabled={starting}>Retry lesson</button>}
          {saved.view.blocked && <p className="notice" role="status">“{lesson.title}” isn’t available right now. It keeps its place, and you can review meanwhile.</p>}
          {!open && <Reviews view={saved.view} starting={starting} onStart={next.kind === 'recall' ? onFollow : onRecall} onFocus={() => onOpen(() => startRecall('focus'))} />}
          <PathList lessons={PATH} states={states} open={open?.run.plan.lessonId} onRevisit={(id) => onOpen(() => startLesson(id))} />
        </>
      )}
      <button type="button" className="secondary-action conversations-action" onClick={onConversations}>Conversations</button>
    </section>
  )
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
const phrases = (n: number) => `${n} ${n === 1 ? 'phrase' : 'phrases'}`

/** What a set of reviews holds and whether it counts as today's lesson, before it is started. */
const about = ({ kind, due, extra }: RecallOffer) => {
  const what = !due.length ? `${phrases(extra.length)} you’ve learned` : extra.length ? `${due.length} due and ${extra.length} for extra practice` : `${phrases(due.length)}`
  return kind === 'recall' ? `A full lesson: ${what}.` : `A short review: ${what}. Too short for the daily goal.`
}

/** Reviews: the main action when no lesson is next, and one tap away beside a lesson. The count is the real queue's. */
function Reviews({ view: { queue, offer, focus, next }, starting, onStart, onFocus }: { view: Awaited<ReturnType<typeof outlook>>; starting: boolean; onStart: () => void; onFocus: () => void }) {
  const main = next.kind === 'recall'
  return (
    <div className="path-reviews">
      {next.kind === 'caught-up' && <p><strong>Caught up.</strong> No reviews are due.</p>}
      {queue.due.length > 0 && <p>{queue.due.length === 1 ? '1 review is due.' : `${queue.due.length} reviews are due.`}</p>}
      {/* A language without recordings never gets sound back, so there is nothing to wait for. */}
      {queue.deferred.length > 0 && hasSound() && <p className="muted">{queue.deferred.length === 1 ? '1 listening review waits' : `${queue.deferred.length} listening reviews wait`} until you turn Quiet off.</p>}
      {next.kind !== 'detour' && offer && (offer.due.length > 0 || next.kind === 'caught-up') && (
        <>
          <button type="button" className={main ? 'primary-action' : 'secondary-action'} onClick={onStart} aria-disabled={starting}>{offer.due.length ? 'Review due phrases' : 'Practise learned phrases'}</button>
          <p className="muted small">{about(offer)}</p>
        </>
      )}
      {focus && (
        <>
          <button type="button" className="secondary-action" onClick={onFocus} aria-disabled={starting}>Practise Focus phrases</button>
          <p className="muted small">{about(focus)}</p>
        </>
      )}
    </div>
  )
}
