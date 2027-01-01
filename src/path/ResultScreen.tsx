import { useEffect, useRef } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { hasSound } from '../packs/active.ts'
import { useNow } from '../progress/useProgress.ts'
import { useQuiet } from '../quiet.ts'
import { awardDetail, awardTitle, type Award } from './awards.ts'
import { Flap } from './game/Flap.tsx'
import './game/game.css'
import { Reward } from './game/Reward.tsx'
import { EDITION, lessonMap } from './lesson.ts'
import { localDate, neededToPass } from './plan.ts'
import type { Recommendation } from './queue.ts'
import { outlook, type Cleared, type DayReward, type Finish, type Outlook } from './store.ts'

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
  /** The day, once it is counted. */
  reward?: DayReward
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

export const outcomeOf = (finish: Finish) => (finish.kind ? 'Review complete' : finish.passed ? 'Lesson passed' : 'Lesson complete')
export const dayTitle = (date: string) => `Daily goal complete${date === localDate(new Date()) ? '' : ` for ${date}`}`

/**
 * The achievements of a big finish, or undefined for a small one. Those of the day (the first one, a freeze) go with the
 * day's celebration, even if another tab's lesson earned them: two tabs finishing at once never both celebrate one day.
 * Without the day, only a completed path is worth the big one.
 */
export function celebrated({ celebrate, fresh, awards, reward }: { celebrate: boolean; fresh: boolean; awards: readonly Award[]; reward: Pick<DayReward, 'awards'> }): Award[] | undefined {
  const paths = awards.filter((a) => a.edition)
  if (celebrate) return [...reward.awards.filter((a) => !a.edition), ...paths]
  return fresh && paths.length ? paths : undefined
}

function ContinueDescription({ view: { next, offer } }: { view: Outlook }) {
  if (next.kind === 'detour') return <p className="muted small">Review {offer?.due.length} due phrases before the next lesson.</p>
  if (next.kind === 'lesson') return <p className="muted small">Next up: {lessonMap(next.lessonId)?.title}.</p>
  return null
}

export function ResultScreen({ finish, celebrate, waiting, awards, fresh, passedBefore, cleared, view: initial, reward, onDone, onNext, onRecall }: Result & { onDone: () => void; onNext: () => void; onRecall: () => void }) {
  const heading = useRef<HTMLHeadingElement>(null)
  // The big finish has its own first heading, and takes the focus itself.
  const won = reward && celebrated({ celebrate, fresh, awards, reward })
  const big = !!won
  useEffect(() => { if (!big) heading.current?.focus() }, [big])
  const now = useNow()
  const quiet = useQuiet()
  const view = useLiveQuery(() => outlook(Math.max(now, Date.now())), [now, quiet], initial)
  const { next, queue, offer, blocked } = view
  const path = !finish.kind
  const retry = path && !finish.passed && !passedBefore
  const main = next.kind === 'resume' ? (view.open?.run.plan.kind ? 'Resume review' : 'Resume lesson')
    : next.kind === 'retest' && next.lessonId === finish.lessonId ? 'Review and retry' : LABEL[next.kind]
  // One set of reviews is never the only way on, but it stays one tap away beside a lesson, and by choice when caught up.
  const more = (next.kind === 'lesson' || next.kind === 'retest') && offer?.due.length ? 'Review due phrases' : next.kind === 'caught-up' && next.optional ? 'Practise learned phrases' : ''

  const outcome = (
    <>
      {path ? <p className="path-score">{finish.correct} of {finish.total} correct</p> : <Recalled {...cleared} />}
      {path && finish.passed && !main && blocked && <p>The next lesson isn’t available right now. It keeps its place.</p>}
      {path && allPassed(view) && !awards.some((a) => a.edition) && <p>{ALL_PASSED}</p>}
      {retry && <p>Next lesson unlocks at 80%. {neededToPass(finish.total)} of {finish.total} needed to pass this lesson.</p>}
      {path && !finish.passed && passedBefore && <p>Your earlier pass still counts.</p>}
    </>
  )
  const remaining = (
    <>
      {queue.due.length > 0 ? <p className="result-note">{reviews(queue.due.length)} still due.</p> : next.kind === 'caught-up' && <p><strong>Caught up.</strong> No reviews are due.</p>}
      {queue.deferred.length > 0 && hasSound() && <p className="muted">{queue.deferred.length} listening {queue.deferred.length === 1 ? 'review waits' : 'reviews wait'} until you turn Quiet off.</p>}
      {path && lessonMap(finish.lessonId) === undefined && <p className="muted">This lesson is no longer published.</p>}
    </>
  )
  const onward = (style: string) => main && <button type="button" className={style} onClick={onNext}>{main}</button>
  const recall = more && <button type="button" className="secondary-action" onClick={onRecall}>{more}</button>

  if (won) {
    // The day is won, so stopping here is the main action. Going on is always the learner's choice.
    return (
      <Reward reward={{ ...reward, awards: won }} counted={celebrate} title={celebrate ? dayTitle(finish.date) : 'Path complete'}>
        {!celebrate && !finish.kind && <p className="path-credit"><span aria-hidden="true">✓ </span>{dayTitle(finish.date)}</p>}
        <div className="outcome"><h2>{outcomeOf(finish)}</h2>{outcome}</div>
        <button type="button" className="primary-action" onClick={onDone}>{celebrate ? 'Done for today' : 'Done for now'}</button>
        {onward('secondary-action')}
        <ContinueDescription view={view} />
        {recall}
        {remaining}
      </Reward>
    )
  }
  return (
    <section className="session">
      <div className="session-body path-result">
        <Flap mood={retry ? 'wave' : 'happy'} className="hops" />
        <h1 tabIndex={-1} ref={heading}>{outcomeOf(finish)}</h1>
        {outcome}
        {finish.kind === 'short' ? (
          <p>A short review doesn’t complete the daily goal. Your answers are saved.</p>
        ) : waiting ? (
          <p className="notice" role="status">Check your device date. It moved backward, so this practice day waits to be counted. Your result is saved.</p>
        ) : (
          <p className="path-credit"><span aria-hidden="true">✓ </span>{dayTitle(finish.date)}</p>
        )}
        {awards.length > 0 && <p className="path-credit">{awards.map((a) => <span key={a.id} className="path-award"><strong>{awardTitle(a)}.</strong> {awardDetail(a)}</span>)}</p>}
        {remaining}
        {onward('primary-action')}
        <ContinueDescription view={view} />
        {recall}
        <button type="button" className={main ? 'secondary-action' : 'primary-action'} onClick={onDone}>Done for now</button>
      </div>
    </section>
  )
}
