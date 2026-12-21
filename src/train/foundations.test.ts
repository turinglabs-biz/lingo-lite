import { expect, it } from 'vitest'
import { phrase } from './content.ts'
import { lessons, recommend } from './foundations.ts'

it('recommends the earliest unfinished foundation including gaps, even after jumping ahead', () => {
  expect(lessons.map(l => l.title)).toEqual([
    'Say these first', 'Numbers', 'Days and relative time', 'Months and dates', 'Build a useful sentence',
  ])
  expect(recommend({})?.id).toBe('greetings')
  expect(recommend({ patterns: true })?.id).toBe('greetings')
  expect(recommend({ greetings: true, days: true })?.id).toBe('numbers')
  expect(recommend({ greetings: true, numbers: true })?.id).toBe('days')
  expect(recommend({ greetings: true, numbers: true, days: true })?.id).toBe('dates')
  expect(recommend({ greetings: true, numbers: true, days: true, dates: true })?.id).toBe('patterns')
  expect(recommend({ greetings: true, numbers: true, days: true, dates: true, patterns: true })).toBeUndefined()
})

it('uses only recorded sayable examples for each preview check and marks incomplete coverage', () => {
  expect(lessons.map(l => l.status)).toEqual(['ready', 'sample', 'ready', 'reference', 'ready'])
  for (const lesson of lessons) {
    if (lesson.status === 'reference') {
      expect(lesson.checks).toBeUndefined()
      continue
    }
    const ids = lesson.examples.map(example => example.id)
    expect(ids.length).toBeGreaterThanOrEqual(4)
    expect(ids.length).toBeLessThanOrEqual(6)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain(lesson.checks.listen)
    expect(ids).toContain(lesson.checks.say)
    expect(lesson.checks.listen).not.toBe(lesson.checks.say)
    for (const id of ids) expect(phrase(id).heard).toBeFalsy()
  }
})
