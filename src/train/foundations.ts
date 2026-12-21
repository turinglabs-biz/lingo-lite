export type LessonId = 'greetings' | 'numbers' | 'days' | 'dates' | 'patterns'
export type Completed = Partial<Record<LessonId, boolean>>

type Checks = { listen: string; say: string; prompt: string }
export type Lesson = {
  id: LessonId
  title: string
  goal: string
  examples: { id: string; label: string }[]
  reference: { title: string; hint: string; ids: string[] }[]
} & (
  | { status: 'ready'; checks: Checks }
  | { status: 'sample'; gap: string; checks: Checks }
  | { status: 'reference'; gap: string; checks?: never }
)

const count = (system: string, start: number, end: number) =>
  Array.from({ length: end - start + 1 }, (_, i) => system + '-' + (start + i))

// Readiness is for this private exercise only. No lesson or reference writes Expression Progress.
export const lessons: Lesson[] = [
  {
    id: 'greetings', title: 'Say these first', status: 'ready',
    goal: 'Get someone’s attention and ask for help politely. In search, tap a phrase to open its full-screen card.',
    examples: [
      { id: 'hello', label: 'Greet someone' },
      { id: 'excuse-me-attention', label: 'Get their attention' },
      { id: 'help-me-please', label: 'Ask for help' },
      { id: 'once-more', label: 'Ask them to repeat' },
      { id: 'slowly-please', label: 'Ask them to slow down' },
      { id: 'thank-you', label: 'Thank them' },
    ],
    reference: [{
      title: 'Apologies and polite requests', hint: 'Compare the request ending with a complete request.',
      ids: ['sorry', 'give-me-please', 'this-one-please'],
    }],
    checks: { listen: 'slowly-please', say: 'help-me-please', prompt: 'Ask someone for help politely.' },
  },
  {
    id: 'numbers', title: 'Numbers', status: 'sample',
    goal: 'Count from 1 to 5 in Sino-Korean. Use this system for numbered exits, prices and minutes.',
    gap: 'Sample only. General zero, 11–20 and the higher tens are missing. Practice won’t complete Numbers.',
    examples: count('sino', 1, 5).map((id, i) => ({ id, label: String(i + 1) })),
    reference: [
      { title: 'Zero in a string of digits', hint: 'This recording is for reading digits, as in a phone number.', ids: ['zero'] },
      { title: 'Keep counting · 6–10', hint: 'Continue the same sequence for numbered exits.', ids: count('sino', 6, 10) },
      { title: 'Prices and minutes', hint: '30 is three tens. Listen for that number in “thirty minutes”. Compare the amounts in won.',
        ids: ['thirty-minutes', 'sino-100', 'sino-1000', 'sino-10000', 'won', 'price-1000', 'price-10000', 'price-50000'] },
      { title: 'Count things · 1–10', hint: 'Count aloud in native Korean. Then listen to a request for one item.',
        ids: [...count('native', 1, 10), 'one-of-this'] },
      { title: 'People and hours', hint: 'The first four numbers change before a counter. Compare two people with three o’clock.',
        ids: ['counter-one', 'counter-two', 'counter-three', 'counter-four', 'one-person', 'two-people', 'three-oclock'] },
    ],
    checks: { listen: 'sino-3', say: 'sino-4', prompt: 'Say four in Sino-Korean' },
  },
  {
    id: 'days', title: 'Days and relative time', status: 'ready',
    goal: 'Plan a visit. Distinguish yesterday, today and tomorrow, then ask when the doors open.',
    examples: [
      { id: 'yesterday', label: 'The day before' }, { id: 'today', label: 'This day' },
      { id: 'tomorrow', label: 'The day after' }, { id: 'what-time-open', label: 'Ask about opening' },
      { id: 'three-oclock', label: 'Recognise a time' }, { id: 'what-time-close', label: 'Ask about closing' },
    ],
    reference: [{
      title: 'Parts of the day', hint: 'Weekday names are unavailable in this preview.',
      ids: ['now', 'morning', 'afternoon', 'evening'],
    }],
    checks: { listen: 'three-oclock', say: 'what-time-open', prompt: 'Ask what time the shop opens.' },
  },
  {
    id: 'dates', title: 'Months and dates', status: 'reference',
    goal: 'On a Korean booking, read the year first, then the month, then the day. Compare arrival and departure below.',
    gap: 'Booking phrases only. Month names and spoken dates are unavailable. Checks and completion are off.',
    examples: [
      { id: 'have-reservation', label: 'Booking' }, { id: 'check-in', label: 'Arrival' },
      { id: 'check-out', label: 'Departure' },
    ],
    reference: [],
  },
  {
    id: 'patterns', title: 'Build a useful sentence', status: 'ready',
    goal: 'Choose a pattern for the job. Listen for how each sentence ends after the person, place or thing.',
    examples: [
      { id: 'two-people', label: 'It’s X · State your party size' },
      { id: 'english-menu', label: 'Is there X? · Check availability' },
      { id: 'bathroom-where', label: 'Where is X? · Find a place' },
      { id: 'water-please', label: 'X, please · Request an item' },
    ],
    reference: [],
    checks: { listen: 'english-menu', say: 'bathroom-where', prompt: 'Ask where the bathroom is.' },
  },
]

export function recommend(completed: Completed) {
  return lessons.find(lesson => !completed[lesson.id])
}

export type Step = 'listen' | 'say' | 'passed'

export const lessonById = (id: unknown) => lessons.find(lesson => lesson.id === id)

// A wrong pick keeps the same question for a retry. Only a ready lesson earns completion after both checks.
export function checkLesson(lesson: Lesson, step: Exclude<Step, 'passed'>, pick: string): Step {
  if (!lesson.checks || pick !== lesson.checks[step]) return step
  return step === 'listen' ? 'say' : 'passed'
}
