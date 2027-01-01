import { Scene } from './game/Scene.tsx'
import { PLACE, sceneOf } from './game/scenes.ts'
import type { LessonState } from './plan.ts'

const LABEL: Record<Exclude<LessonState, 'locked'>, string> = { passed: 'Passed', available: 'Next', retry: 'Retry available' }
const ICON: Record<LessonState, string> = { passed: 'M5 12.5l4.5 4.5L19 7.5', available: 'M9 6l7 6-7 6z', retry: 'M18 12a6 6 0 1 1-2-4.500M18 4v4h-4', locked: 'M7 11h10v8H7zM9 11V8a3 3 0 0 1 6 0v3' }

/**
 * The path as a route with its stops: each lesson's state in words and shape, what a locked one waits for, and a way back
 * into a passed one. Lessons in one place share its picture. `open` is the lesson of a paused attempt: nothing else
 * starts until that is finished or discarded.
 */
export function PathList({ lessons, states, open, onRevisit }: { lessons: readonly { id: string; title: string }[]; states: readonly LessonState[]; open?: string; onRevisit: (lessonId: string) => void }) {
  return (
    <ol className="path-list" aria-label="Your path">
      {lessons.map(({ id, title }, i) => {
        const state = states[i]
        const label = state === 'locked' ? `Locked. Pass “${lessons[i - 1].title}” first.` : LABEL[state]
        const scene = sceneOf(id)
        return (
          <li key={id} className={`is-${state} ${id === open ? 'is-open' : ''}`}>
            {(i === 0 || sceneOf(lessons[i - 1].id) !== scene) && <span className="path-place" aria-hidden="true"><Scene id={scene} /><span>{PLACE[scene]}</span></span>}
            <span className="path-stop" aria-hidden="true"><svg viewBox="0 0 24 24"><path d={ICON[state]} /></svg></span>
            <span className="path-lesson">
              <strong>{title}</strong>
              <span className="muted">{id !== open ? label : state === 'passed' ? 'Passed · in progress' : 'In progress'}</span>
            </span>
            {state === 'passed' && !open && <button type="button" className="secondary-action" onClick={() => onRevisit(id)}>Revisit</button>}
          </li>
        )
      })}
    </ol>
  )
}
