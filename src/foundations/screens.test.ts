import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { course } from './course.ts'
import { Foundations, LessonList, lessons } from './Foundations.tsx'
import { Home } from '../screens/Home.tsx'
import { Topics } from '../screens/Topics.tsx'
import type { Progress } from '../progress/useProgress.ts'
import { catalog } from '../catalog/index.ts'

const completed = new Set<string>()
function render(lesson: typeof lessons[number]) {
  return renderToStaticMarkup(createElement(Foundations, { lesson, completed, open() {}, close() {} }))
}

it('opens each foundation independently with playback, leaving incomplete lessons visibly marked', () => {
  const html = renderToStaticMarkup(createElement(LessonList, { completed, open() {} }))
  expect(html).toContain('Start Here')
  expect(lessons.map(l => l.title)).toEqual([
    'Say these first', 'Numbers', 'Days and relative time', 'Months and dates', 'Build a useful sentence',
    'Order food or drinks', 'Buy and pay at a shop', 'Find the right train or exit', 'Take a taxi', 'Check in at a hotel',
    'Ask for help at a pharmacy',
  ])
  expect(html).toContain('Travel situations')
  for (const lesson of lessons) {
    expect(html).toContain(lesson.title)
    const page = render(lesson)
    expect(page).toContain('aria-label="Play"')
    expect(page).toContain('aria-label="Play slowly"')
    expect(page.includes('Practice only.')).toBe(!!lesson.gap)
    expect(page).not.toContain('Train preview')
    if (lesson.gap) for (const draft of drafts) expect(page).not.toContain('>' + draft.hangul + '<')
  }
  expect(render(lessons[0])).toContain('Show Hello full screen')
  expect(render(lessons[1])).toContain('육 번 출구로 나가세요')
  expect(render(lessons[1])).not.toContain('Show Take exit 6.')
})

it('renders every recorded number and date once available, with opt-in month practice', () => {
  const [, numbers, days, dates] = course(drafts)
  const html = render(numbers)
  expect(html).toContain('십육')
  expect(html).toContain('오십팔')
  expect(html).toContain('스무 명')
  expect(render(days)).not.toContain('Show We open')
  expect(render(dates)).toContain('2027. 7. 18.')
  expect(render(dates)).toContain('Practise months')
})

it('recommends courtesy then counting on Home, preserving reviews, manual batches and Topics', () => {
  const progress = {
    practiceCatalog: catalog, introduced: new Set(), learned: new Set(), ignored: new Set(), focus: new Set(),
    nextBatchSize: 15, dueCount: 0, stars: new Map(), foundations: new Set<string>(),
  } as Progress
  const actions = { progress, phrasesLearned: 0, onReview() {}, onLearn() {}, onFocus() {}, onConversations() {}, openLesson() {}, onOpen() {} }
  const home = () => renderToStaticMarkup(createElement(Home, actions))
  expect(home()).toContain('Start Here · Say these first')
  expect(home()).toContain('Continue · learn 15 new')
  expect(home()).toContain('Conversations')
  progress.foundations.add('greetings')
  progress.dueCount = 2
  expect(home()).toContain('Start Here · Numbers')
  expect(home()).toContain('Continue · review 2')
  const topics = renderToStaticMarkup(createElement(Topics, actions))
  expect(topics).toContain('2. Numbers')
  expect(topics).toContain('Food &amp; ordering')
})

it("shows the shared Phrases learned on Home's Learned tile, beside the active pack's own reviews due", () => {
  // Ticket 11: the pack in use has one Expression Learned right now; every language together has ever Learned 5.
  const progress = {
    practiceCatalog: catalog, introduced: new Set(['hello']), learned: new Set(['hello']), ignored: new Set(), focus: new Set(),
    nextBatchSize: 15, dueCount: 3, stars: new Map(), foundations: new Set<string>(),
  } as Progress
  const home = renderToStaticMarkup(createElement(Home, { progress, phrasesLearned: 5, onReview() {}, onLearn() {}, onFocus() {}, onConversations() {}, openLesson() {} }))
  expect(home).toContain('<b>5</b><span>Learned</span>')
  expect(home).toContain('<b>3</b><span>reviews due</span>')
})

it('lets learners step through the full number range without treating fragments as a recording', () => {
  const page = render(lessons[1])
  expect(page).toContain('Count to 100')
  expect(page).toContain('11–20')
  expect(page).toContain('30–100')
  expect(page).toContain('21, 34, 58')
  expect(page).toContain('Next number')
})
