import { expect, it } from 'vitest'
import { expressionById } from '../catalog/index.ts'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { course } from './course.ts'
import { advance, canCheck, choices, recommend, type Step } from './checks.ts'
import { numberGuide } from './numbers.ts'

it('teaches the full sequence in order, then composition and counters without adding lookup cards', () => {
  const [, numbers] = course(drafts)
  const words = (index: number) => numbers.groups[index].items.map(item => item.hangul)
  expect([...words(0), ...words(1), ...words(2)]).toEqual(
    '영 일 이 삼 사 오 육 칠 팔 구 십 십일 십이 십삼 십사 십오 십육 십칠 십팔 십구 이십 삼십 사십 오십 육십 칠십 팔십 구십 백'.split(' '))
  expect(words(3)).toEqual(['이십일', '삼십사', '오십팔'])
  expect(numbers.groups.flatMap(group => group.items.map(item => item.hangul))).toEqual(
    expect.arrayContaining(['열하나', '스물', '스무 명', '세 시', '삼십 분', '천 원', '육 번 출구로 나가세요']))
  expect(new Set(drafts.map(item => item.id)).size).toBe(drafts.length)
  for (const item of drafts) expect(expressionById.has(item.id)).toBe(false)
})

it('teaches weekdays, a heard opening time, a dated stay and four distinct sentence jobs', () => {
  const [, , days, dates, patterns] = course(drafts)
  expect(days.groups[0].items.map(t => t.english)).toEqual(['Monday','Tuesday','Wednesday','Thursday','Friday','Saturday','Sunday'])
  expect(days.listen).toMatchObject({ heard: true, english: 'We open at 10 a.m. on Saturday.' })
  expect(days.say.id).toBe('what-time-open')
  expect(dates.groups[0].items.map(t => t.hangul)).toEqual('일월 이월 삼월 사월 오월 유월 칠월 팔월 구월 시월 십일월 십이월'.split(' '))
  expect(dates.listen.english).toBe('I’m checking out on July 18.')
  expect(dates.say.english).toBe('Is July 15 the check-in date?')
  expect(patterns.examples.map(e => e.term.id)).toEqual(['two-people','english-menu','bathroom-where','water-please'])
  expect(course([]).filter(l => l.gap).map(l => l.id)).toEqual(['numbers','days','dates'])
  for (const removed of drafts) {
    const incomplete = course(drafts.filter(t => t !== removed))
    expect(incomplete.filter(l => l.gap)).toHaveLength(1)
  }
})

it('requires playback, the right meaning and the right Korean before advancing, including on retry', () => {
  const lessons = course(drafts)
  const done = new Set<string>()
  for (const index of [4, 0, 1, 2, 3]) {
    const lesson = lessons[index]
    const before = recommend(lessons, done)
    expect(before?.id).toBe(['greetings','numbers','days','dates','greetings'][index])
    let step: Step = 'listen'
    const answer = (id: string) => step = advance(lesson, step, id)
    expect(answer(lesson.listen.id)).toBe('listen')
    expect(answer('played')).toBe('meaning')
    expect(answer(lesson.say.id)).toBe('meaning')
    expect(answer(lesson.listen.id)).toBe('say')
    expect(answer(lesson.say.id)).toBe('say')
    expect(answer('spoken')).toBe('korean')
    expect(answer(lesson.listen.id)).toBe('korean')
    expect(recommend(lessons, done)).toBe(before)
    expect(answer(lesson.say.id)).toBe('passed')
    done.add(lesson.id)
  }
  expect(recommend(lessons, done)).toBeUndefined()
})

it('allows practice on partial material but never awards completion', () => {
  for (const lesson of course([]).filter(l => l.gap)) {
    const result = ['played', lesson.listen.id, 'spoken', lesson.say.id]
      .reduce<Step>((step, pick) => advance(lesson, step, pick), 'listen')
    expect(result).toBe('practised')
  }
})

it('offers four distinct choices and keeps staff lines out of speaking practice', () => {
  for (const lesson of [...course([]), ...course(drafts)]) {
    for (const kind of ['meaning','korean'] as const) {
      const options = choices(lesson, kind)
      expect(new Set(options.map(o => o.label)).size).toBe(4)
      expect(options.map(o => o.id)).toContain(kind === 'meaning' ? lesson.listen.id : lesson.say.id)
      if (kind === 'korean') expect(options.some(o => o.term?.heard)).toBe(false)
    }
  }
  const [, , days, dates] = course(drafts)
  expect(choices(days, 'meaning').every(o => /open at/.test(o.label))).toBe(true)
  expect(choices(dates, 'meaning').every(o => /July/.test(o.label))).toBe(true)
})

it('explains every missing value with separate parts, never a composite or phone zero recording', () => {
  const partial = numberGuide(course([])[1])
  expect(partial.map(n => n.value)).toEqual([...Array.from({ length: 21 }, (_, i) => i), 30,40,50,60,70,80,90,100,21,34,58])
  expect(partial[0].recording).toBeUndefined()
  expect(partial[16].parts.map(t => t.id)).toEqual(['sino-10','sino-6'])
  expect(partial[20].parts.map(t => t.id)).toEqual(['sino-2','sino-10'])
  expect(partial.at(-1)?.parts.map(t => t.id)).toEqual(['sino-5','sino-10','sino-8'])
  expect(partial.filter(n => n.recording).map(n => n.value)).toEqual([1,2,3,4,5,6,7,8,9,10,100])
  for (const n of numberGuide(course(drafts)[1])) expect(n.recording?.id).toBe('sino-' + n.value)
})

it('withholds a check from a lesson with fewer than four sayable options', () => {
  const [first] = course([])
  const sayable = first.examples.filter(({ term }) => !term.heard)
  const heard = { ...sayable[3], term: { ...sayable[3].term, heard: true as const } }
  expect(canCheck(first)).toBe(true)
  expect(canCheck({ ...first, examples: sayable.slice(0, 4) })).toBe(true)
  expect(canCheck({ ...first, examples: sayable.slice(0, 3) })).toBe(false)
  expect(canCheck({ ...first, examples: [...sayable.slice(0, 3), heard] })).toBe(false)
})
