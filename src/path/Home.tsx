import { useLiveQuery } from 'dexie-react-hooks'
import { useEffect, useRef, useState } from 'react'
import { activePackId, hasSound } from '../packs/active.ts'
import { packName } from '../packs/registry.ts'
import { useNow } from '../progress/useProgress.ts'
import { useQuiet } from '../quiet.ts'
import { DiscardButton } from './Discard.tsx'
import { Flap } from './game/Flap.tsx'
import './game/game.css'
import { Scene } from './game/Scene.tsx'
import { sceneOf } from './game/scenes.ts'
import { Tiles } from './game/Tiles.tsx'
import { FreezeMeter, Week } from './game/Week.tsx'
import { lessonMap, PATH } from './lesson.ts'
import { PathList } from './PathList.tsx'
import { localDate, neededToPass } from './plan.ts'
import type { RecallOffer } from './queue.ts'
import { ALL_PASSED, allPassed } from './ResultScreen.tsx'
import { outlook, practice, startLesson, startRecall, type Attempt, type Finish, type Outlook } from './store.ts'

// Home says one thing: what today holds and how far it has come. Everything else the path offers is one tap away, on
// Your path.

interface Props {
  settled: { state: 'waiting' | 'ready' | 'failed'; settle: () => void }
  notice: string
  starting: boolean
  onOpen: (opening: () => Promise<Attempt>) => void
  onFollow: () => void
  onRecall: () => void
  onConversations: () => void
  /** Shows today's finish again. */
  onReplay: () => void
}

export function PathHome({ settled, notice, starting, onOpen, onFollow, onRecall, onConversations, onReplay }: Props) {
  const now = useNow()
  const today = localDate(new Date(now))
  const quiet = useQuiet()
  const { state, settle } = settled
  const [route, setRoute] = useState(false)
  const routeButton = useRef<HTMLButtonElement>(null)
  // Back from a lesson: whatever it finished is counted before anything is said about today.
  useEffect(settle, [settle])

  // Live, so a lesson finished or paused in another tab shows here too.
  const saved = useLiveQuery(
    async () => (state === 'ready' ? { practice: await practice(today), view: await outlook(Math.max(now, Date.now())) } : undefined),
    [state, today, now, quiet],
  )

  const view = saved?.view
  const open = view?.open
  const states = view?.states ?? []
  const next = view?.next
  const nextId = next && 'lessonId' in next ? next.lessonId : (view?.blocked ?? '')
  // With no lesson open or next, the path is passed, and the last one stands for it.
  const lesson = lessonMap(open?.run.plan.lessonId ?? '') ?? lessonMap(nextId) ?? PATH[PATH.length - 1]
  const last = view?.finishes.filter((f) => f.lessonId === lesson.id).at(-1)
  const reviewing = !!open?.run.plan.kind
  // After the last lesson there is none to name: only reviews, or nothing that has to be done.
  const after = !!view && !open && !nextId && allPassed(view)
  const done = !!saved?.practice.summary.practisedToday
  const title = reviewing || (after && next?.kind === 'recall') ? 'Review' : after ? 'Caught up' : lesson.title

  if (route && saved) {
    return (
      <Route
        view={saved.view} lesson={lesson} last={last} after={after} starting={starting} notice={notice}
        onBack={() => { setRoute(false); requestAnimationFrame(() => routeButton.current?.focus()) }}
        onRevisit={(id) => onOpen(() => startLesson(id))}
        onRecall={next?.kind === 'recall' ? onFollow : onRecall}
        onFocusPhrases={() => onOpen(() => startRecall('focus'))}
        onConversations={onConversations}
      />
    )
  }
  const summary = saved?.practice.summary
  return (
    <section className="screen home path-home">
      <div className="home-scene">
        {/* Nothing is drawn or named until what is saved is read: it would be the wrong place for a moment. */}
        {view && (
          <>
            <Scene id={after || reviewing ? 'journey' : sceneOf(lesson.id)} />
            <Flap key={String(done)} mood={done ? 'proud' : 'wave'} />
          </>
        )}
        {done && (
          <button type="button" className="day-stamp" onClick={onReplay} aria-label="See today’s finish again">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
            <span>Done</span>
          </button>
        )}
      </div>
      <div className="home-hero">
        <h1>{view ? title : state === 'failed' ? 'Your lesson' : <span className="sr">Loading your lesson</span>}</h1>
        {view && next && <Brief view={view} last={last} after={after} />}
      </div>
      {notice && <p className="notice" role="alert">{notice}</p>}
      {state === 'failed' && (
        <>
          <p className="notice" role="alert">Couldn’t open your saved lesson.</p>
          <button type="button" className="primary-action" onClick={settle}>Try again</button>
        </>
      )}
      {saved && summary && next && (
        <>
          {summary.checkClock && <p className="notice" role="status">Check your device date. Practice since it moved backward is saved and waits to be counted.</p>}
          {saved.view.blocked && <p className="notice" role="status">“{lesson.title}” isn’t available right now. It keeps its place, and you can review meanwhile.</p>}
          {next.kind !== 'caught-up'
            ? <button type="button" className="primary-action" onClick={onFollow} aria-disabled={starting}>Continue</button>
            : next.optional && <button type="button" className="secondary-action" onClick={onRecall} aria-disabled={starting}>Practise learned phrases</button>}
          <div className={`today ${done ? 'is-done' : ''}`}>
            <div className="today-line">
              <p className="path-streak sr">Streak: {days(summary.current)} · Freezes: {summary.freezes} of 5</p>
              <p className="streak-count" aria-hidden="true"><Tiles text={String(summary.current)} /><span>day streak</span></p>
              <p className="today-goal">{done ? 'Daily goal complete' : 'Today’s goal: one full lesson'}</p>
            </div>
            <Week days={saved.practice.days} date={today} today={today} />
            <FreezeMeter toward={saved.practice.toward} freezes={summary.freezes} />
          </div>
          <button type="button" className="route-button" ref={routeButton} aria-label="Your path" aria-describedby="route-progress" onClick={() => { setRoute(true); window.scrollTo(0, 0) }}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 19a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM18 7a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM8.5 16.5H15a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h6.5" /></svg>
            <span><b>Your path</b><small id="route-progress">{states.filter((s) => s === 'passed').length} of {PATH.length} lessons{saved.view.queue.due.length > 0 && `, ${reviewsDue(saved.view.queue.due.length)}`}</small></span>
            <i aria-hidden="true" style={{ '--part': states.filter((s) => s === 'passed').length / PATH.length } as React.CSSProperties} />
          </button>
        </>
      )}
    </section>
  )
}

const days = (n: number) => `${n} ${n === 1 ? 'day' : 'days'}`
const phrases = (n: number) => `${n} ${n === 1 ? 'phrase' : 'phrases'}`
const reviewsDue = (n: number) => `${n} ${n === 1 ? 'review' : 'reviews'} due`

/** What Continue opens, in one line. */
function Brief({ view: { open, next, offer }, last, after }: { view: Outlook; last?: Finish; after: boolean }) {
  const text =
    open ? `Paused: ${open.responses.size} of ${open.run.plan.challenges.filter((c) => !c.skipped).length} answered.`
    : next.kind === 'detour' ? `Review ${offer?.due.length} due phrases before the next lesson.`
    : next.kind === 'retest' && last ? `${last.correct} of ${last.total} last time. Get ${neededToPass(last.total)} to open the next lesson.`
    : next.kind === 'lesson' ? about(lessonMap(next.lessonId)!)
    : next.kind === 'recall' && offer ? aboutRecall(offer)
    : next.kind === 'caught-up' && next.optional && offer ? aboutRecall(offer)
    : ''
  return (
    <>
      {after && <p>{ALL_PASSED}</p>}
      {text && <p className="muted">{text}</p>}
    </>
  )
}
const about = ({ teach }: { teach: unknown[] }) => (teach.length ? `Learn ${teach.length} new ${teach.length === 1 ? 'phrase' : 'phrases'} and use ${teach.length === 1 ? 'it' : 'them'}.` : 'Use what you’ve learned.')

/** What a set of reviews holds and whether it counts as today's lesson, before it is started. */
const aboutRecall = ({ kind, due, extra }: RecallOffer) => {
  const what = !due.length ? `${phrases(extra.length)} you’ve learned` : extra.length ? `${due.length} due and ${extra.length} for extra practice` : `${phrases(due.length)}`
  return kind === 'recall' ? `A full lesson: ${what}.` : `A short review: ${what}. Too short for the daily goal.`
}

/** The whole path, and everything beside it: a paused attempt, reviews, Focus phrases and Conversations. */
function Route({ view, lesson, last, after, starting, notice, onBack, onRevisit, onRecall, onFocusPhrases, onConversations }: {
  view: Outlook; lesson: { id: string; title: string }; last?: Finish; after: boolean; starting: boolean; notice: string
  onBack: () => void; onRevisit: (id: string) => void; onRecall: () => void; onFocusPhrases: () => void; onConversations: () => void
}) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus({ preventScroll: true }), [])
  const { open, states } = view
  const passed = states[PATH.findIndex((l) => l.id === lesson.id)] === 'passed'
  return (
    <section className="screen path-route">
      <button type="button" className="route-back" aria-label="Back to Home" onClick={onBack}><span aria-hidden="true">‹ </span>Back to Home</button>
      <h1 tabIndex={-1} ref={heading}>Your path</h1>
      <p className="muted">{packName(activePackId())}: {states.filter((s) => s === 'passed').length} of {PATH.length} lessons passed</p>
      {notice && <p className="notice" role="alert">{notice}</p>}
      {last && !open && (
        <p>
          {after && `“${lesson.title}”. `}
          {!passed ? `Lesson complete: ${last.correct} of ${last.total} correct. Next lesson unlocks at 80%.`
            : last.passed ? `Lesson passed: ${last.correct} of ${last.total} correct.`
            : `Revisit: ${last.correct} of ${last.total} correct. Your pass still counts.`}
        </p>
      )}
      {open ? (
        <div className="path-reviews">
          <p>A {open.run.plan.kind ? 'review' : 'lesson'} is paused. Continue on Home picks it up, or you can end it here.</p>
          <DiscardButton runId={open.run.id} />
        </div>
      ) : <Reviews view={view} starting={starting} onStart={onRecall} onFocus={onFocusPhrases} />}
      <button type="button" className="secondary-action conversations-action" onClick={onConversations}>Conversations</button>
      <PathList lessons={PATH} states={states} open={open?.run.plan.lessonId} onRevisit={onRevisit} />
    </section>
  )
}

/** Reviews beside the path. The count is the real queue's. */
function Reviews({ view: { queue, offer, focus, next }, starting, onStart, onFocus }: { view: Outlook; starting: boolean; onStart: () => void; onFocus: () => void }) {
  return (
    <div className="path-reviews">
      {next.kind === 'caught-up' && <p><strong>Caught up.</strong> No reviews are due.</p>}
      {queue.due.length > 0 && <p>{queue.due.length === 1 ? '1 review is due.' : `${queue.due.length} reviews are due.`}</p>}
      {/* A language without recordings never gets sound back, so there is nothing to wait for. */}
      {queue.deferred.length > 0 && hasSound() && <p className="muted">{queue.deferred.length === 1 ? '1 listening review waits' : `${queue.deferred.length} listening reviews wait`} until you turn Quiet off.</p>}
      {next.kind !== 'detour' && offer && (offer.due.length > 0 || next.kind === 'caught-up') && (
        <>
          <button type="button" className="secondary-action" onClick={onStart} aria-disabled={starting}>{offer.due.length ? 'Review due phrases' : 'Practise learned phrases'}</button>
          <p className="muted small">{aboutRecall(offer)}</p>
        </>
      )}
      {focus && (
        <>
          <button type="button" className="secondary-action" onClick={onFocus} aria-disabled={starting}>Practise Focus phrases</button>
          <p className="muted small">{aboutRecall(focus)}</p>
        </>
      )}
    </div>
  )
}
