import type { LessonState } from './plan.ts'

const LABEL: Record<Exclude<LessonState, 'locked'>, string> = { passed: 'Passed', available: 'Next', retry: 'Retry available' }

/**
 * The path in text: each lesson's state, what a locked one waits for, and a way back into a passed one. `open` is the
 * lesson of a paused attempt: nothing else starts until that is finished or discarded.
 */
export function PathList({ lessons, states, open, onRevisit }: { lessons: readonly { id: string; title: string }[]; states: readonly LessonState[]; open?: string; onRevisit: (lessonId: string) => void }) {
  return (
    <ol className="path-list" aria-label="Your path">
      {lessons.map(({ id, title }, i) => {
        const state = states[i]
        const label = state === 'locked' ? `Locked. Pass “${lessons[i - 1].title}” first.` : LABEL[state]
        return (
          <li key={id}>
            <strong>{title}</strong>
            <span className="muted">{id !== open ? label : state === 'passed' ? 'Passed · in progress' : 'In progress'}</span>
            {state === 'passed' && !open && <button type="button" className="secondary-action" onClick={() => onRevisit(id)}>Revisit</button>}
          </li>
        )
      })}
    </ol>
  )
}
