import { shuffle } from '../domain/choices.ts'
import type { Lesson, Term } from './course.ts'

export const recommend = (lessons: Lesson[], completed: Set<string>) => lessons.find(l => !completed.has(l.id))

export type Step = 'listen' | 'meaning' | 'say' | 'korean' | 'passed' | 'practised'

// Only a final "passed" is saved. Leaving during either question discards the attempt.
export function advance(lesson: Lesson, step: Step, action: string): Step {
  if (step === 'listen' && action === 'played') return 'meaning'
  if (step === 'meaning' && action === lesson.listen.id) return 'say'
  if (step === 'say' && action === 'spoken') return 'korean'
  if (step === 'korean' && action === lesson.say.id) return lesson.gap ? 'practised' : 'passed'
  return step
}

// All speaking options must be sayable. Four such options also suffice for a meaning check.
export function canCheck(lesson: Lesson, ignored: Set<string>) {
  return !ignored.has(lesson.listen.id) && !ignored.has(lesson.say.id)
    && lesson.examples.filter(({ term }) => !term.heard && !ignored.has(term.id)).length >= 4
}

export type Choice = { id: string; label: string; term?: Term }

export function choices(lesson: Lesson, kind: 'meaning' | 'korean', ignored: Set<string>): Choice[] {
  const meaning = kind === 'meaning'
  const target = meaning ? lesson.listen : lesson.say
  if (ignored.has(target.id)) return []
  // Distinguish the day and time or date and event, even if the learner recognises a single word.
  if (meaning && !lesson.gap && (lesson.id === 'days' || lesson.id === 'dates')) {
    const alternatives = lesson.id === 'days'
      ? ['We open at 10 a.m. on Sunday.', 'We open at 9 a.m. on Saturday.', 'We open at 9 a.m. on Sunday.']
      : ['I’m checking in on July 15.', 'I’m checking out on July 15.', 'I’m checking in on July 18.']
    return shuffle([{ id: target.id, label: target.english }, ...alternatives.map(label => ({ id: label, label }))], Math.random)
  }
  const other = lesson.examples.map(e => e.term)
    .filter(t => t.id !== target.id && !ignored.has(t.id) && (meaning || !t.heard))
  return shuffle([target, ...shuffle(other, Math.random).slice(0, 3)], Math.random).map(term => ({
    id: term.id, label: meaning ? term.english : term.romanization, term,
  }))
}
