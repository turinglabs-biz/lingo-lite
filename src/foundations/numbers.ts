import type { Lesson } from './course.ts'

export const sections = [
  { title: '0–10', values: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  { title: '11–20', values: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20] },
  { title: '30–100', values: [30, 40, 50, 60, 70, 80, 90, 100] },
  { title: '21, 34, 58', values: [21, 34, 58] },
]

export function numberGuide(lesson: Lesson) {
  const terms = new Map(lesson.groups.flatMap(g => g.items).map(t => [t.id, t]))
  return sections.flatMap(section => section.values.map(value => {
    const tens = Math.floor(value / 10)
    const ones = value % 10
    const components = value <= 10 || value === 100 ? [] :
      [...(tens > 1 ? [tens] : []), 10, ...(ones ? [ones] : [])]
    return {
      value, section: section.title, recording: terms.get('sino-' + value),
      parts: components.map(n => terms.get('sino-' + n)!),
      explanation: components.length ? [tens > 1 ? tens + ' × 10' : '10', ...(ones ? [ones] : [])].join(' + ') : '',
    }
  }))
}
