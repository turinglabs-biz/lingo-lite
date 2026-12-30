import { useEffect, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { hasSound } from '../packs/active.ts'
import { useNow } from '../progress/useProgress.ts'
import { useQuiet } from '../quiet.ts'
import { awardDetail, awardTitle, type Award } from './awards.ts'
import { EDITION, lessonMap } from './lesson.ts'
import { localDate, neededToPass } from './plan.ts'
import type { Recommendation } from './queue.ts'
import { outlook, type Cleared, type Finish, type Outlook } from './store.ts'

/** Everything a result says, all of it read back from what was saved. */
export interface Result {
  finish: Finish
  celebrate: boolean
  firstEver: boolean
  /** The device's clock went backward: the finish is saved, and its date waits to be counted. */
  waiting: boolean
  /** What this finish earned for good. `fresh`: said here for the first time. */
  awards: readonly Award[]
  fresh: boolean
  passedBefore: boolean
  cleared: Cleared
  view: Outlook
}

const reviews = (n: number) => `${n} ${n === 1 ? 'review' : 'reviews'}`

/** What a set of reviews came to. The learner's own ratings are never mixed into what the app checked. */
function Recalled({ checked, correct, rated, recalled, due, cleared, extra }: Cleared) {
  return (
    <>
      {checked > 0 && <p className="path-score">{correct} of {checked} correct</p>}
      {rated > 0 && <p>You rated {rated} yourself: {recalled} recalled. Your ratings only set when you see a phrase again.</p>}
      {due > 0 && <p>Due reviews done: {cleared} of {due}.</p>}
      {extra > 0 && <p>Extra practice: {extra}. It doesn’t count as due work.</p>}
    </>
  )
}

/** After the last lesson. Only a whole published path is spoken of as one: otherwise more lessons may still come. */
export const ALL_PASSED = EDITION ? 'You’ve passed every lesson in this path.' : 'You’ve passed every lesson available so far.'
export const allPassed = ({ states }: Outlook) => states.length > 0 && states.every((s) => s === 'passed')

const LABEL: Partial<Record<Recommendation['kind'], string>> = { lesson: 'Next lesson', detour: 'Continue', retest: 'Retry lesson', recall: 'Review due phrases' }

export function ContinueDescription({ view: { next, offer } }: { view: Outlook }) {
  if (next.kind === 'detour') return <p className="muted small">Review {offer?.due.length} due phrases before the next lesson.</p>
  if (next.kind === 'lesson') return <p className="muted small">Next up: {lessonMap(next.lessonId)?.title}.</p>
  return null
}

export function ResultScreen({ finish, celebrate, firstEver, waiting, awards, fresh, passedBefore, cleared, view: initial, onDone, onNext, onRecall }: Result & { onDone: () => void; onNext: () => void; onRecall: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => heading.current?.focus(), [])
  const now = useNow()
  const quiet = useQuiet()
  const view = useLiveQuery(() => outlook(Math.max(now, Date.now())), [now, quiet], initial)
  const { next, queue, offer, blocked } = view
  const today = finish.date === localDate(new Date())
  const path = !finish.kind
  const retry = path && !finish.passed && !passedBefore
  // The first practice day has its own words in the daily credit.
  const earned = awards.filter((a) => a.id !== 'first-day')
  const achieved = earned.map((a) => <span key={a.id} className="path-award"><strong>{awardTitle(a)}.</strong> {awardDetail(a)}</span>)
  // New on the same finish, the date and the achievement are one celebration. Later that date, only the achievement is.
  const together = celebrate && fresh
  const main = next.kind === 'resume' ? (view.open?.run.plan.kind ? 'Resume review' : 'Resume lesson')
    : next.kind === 'retest' && next.lessonId === finish.lessonId ? 'Review and retry' : LABEL[next.kind]
  // One set of reviews is never the only way on, but it stays one tap away beside a lesson, and by choice when caught up.
  const more = (next.kind === 'lesson' || next.kind === 'retest') && offer?.due.length ? 'Review due phrases' : next.kind === 'caught-up' && next.optional ? 'Practise learned phrases' : ''
  return (
    <section className="session">
      <div className="session-body path-result">
        <h1 tabIndex={-1} ref={heading}>{finish.kind ? 'Review complete' : finish.passed ? 'Lesson passed' : 'Lesson complete'}</h1>
        {path ? <p className="path-score">{finish.correct} of {finish.total} correct</p> : <Recalled {...cleared} />}
        {path && finish.passed && !main && blocked && <p>The next lesson isn’t available right now. It keeps its place.</p>}
        {path && allPassed(view) && !earned.some((a) => a.edition) && <p>{ALL_PASSED}</p>}
        {retry && <p>Next lesson unlocks at 80%. {neededToPass(finish.total)} of {finish.total} needed to pass this lesson.</p>}
        {path && !finish.passed && passedBefore && <p>Your earlier pass still counts.</p>}
        {finish.kind === 'short' ? (
          <p>A short review doesn’t complete the daily goal. Your answers are saved.</p>
        ) : waiting ? (
          <p className="notice" role="status">Check your device date. It moved backward, so this practice day waits to be counted. Your result is saved.</p>
        ) : (
          <p className={`path-credit ${celebrate ? 'celebrate' : ''}`}>
            <span aria-hidden="true">✓ </span>
            {celebrate && firstEver ? 'Your first practice day' : 'Daily goal complete'}
            {!today && ` for ${finish.date}`}
            {together && achieved}
          </p>
        )}
        {!together && achieved.length > 0 && <p className={`path-credit ${fresh ? 'celebrate' : ''}`}>{achieved}</p>}
        {queue.due.length > 0 ? <p>{reviews(queue.due.length)} still due.</p> : next.kind === 'caught-up' && <p><strong>Caught up.</strong> No reviews are due.</p>}
        {queue.deferred.length > 0 && hasSound() && <p className="muted">{queue.deferred.length} listening {queue.deferred.length === 1 ? 'review waits' : 'reviews wait'} until you turn Quiet off.</p>}
        {path && lessonMap(finish.lessonId) === undefined && <p className="muted">This lesson is no longer published.</p>}
        {main && <button type="button" className="primary-action" onClick={onNext}>{main}</button>}
        <ContinueDescription view={view} />
        {more && <button type="button" className="secondary-action" onClick={onRecall}>{more}</button>}
        <button type="button" className={main ? 'secondary-action' : 'primary-action'} onClick={onDone}>Done for now</button>
      </div>
    </section>
  )
}
