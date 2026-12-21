import { expressionById, type Expression } from '../catalog/index.ts'

export type Term = Pick<Expression, 'id' | 'hangul' | 'romanization' | 'english' | 'heard' | 'usageNote'>
export type LessonId = 'greetings' | 'numbers' | 'days' | 'dates' | 'patterns' | 'meal' | 'taxi' | 'hotel' | 'pharmacy'
export type Lesson = {
  /** Korean's lesson ids, or a downloaded pack's own (src/packs/types.ts, PackLesson). */
  id: LessonId | (string & {})
  /** A travel unit: it reuses the foundations and leads into this Conversation. Foundations have none. */
  conversation?: string
  title: string
  goal: string
  gap?: string
  examples: { label: string; term: Term }[]
  groups: { title: string; hint: string; items: Term[] }[]
  listen: Term
  say: Term
  prompt: string
}

function range(prefix: string, first: number, last: number, step = 1) {
  return Array.from({ length: (last - first) / step + 1 }, (_, i) => prefix + '-' + (first + i * step))
}

// Keep the new terms out of Catalog order, Phrasebook, Stats and spaced repetition.
export function course(additions: Term[]): Lesson[] {
  const available = new Map<string, Term>(expressionById)
  for (const term of additions) available.set(term.id, term)
  function term(id: string) {
    const item = available.get(id)
    if (!item) throw new Error('Missing foundation term ' + id)
    return item
  }
  const example = (label: string, id: string) => ({ label, term: term(id) })
  const group = (title: string, hint: string, ids: string[]) => ({ title, hint, items: ids.map(term) })
  const numbers = [...range('sino', 0, 20), ...range('sino', 30, 100, 10), 'sino-21', 'sino-34', 'sino-58',
    'native-11', 'native-20', 'twenty-people'].every(id => available.has(id))
  const weekdays = range('weekday', 1, 7)
  const days = [...weekdays, 'saturday-open-heard'].every(id => available.has(id))
  const months = range('month', 1, 12)
  const dates = [...months, 'july-arrival', 'july-departure', 'confirm-arrival', 'confirm-departure']
    .every(id => available.has(id))
  return [
    {
      id: 'greetings', title: 'Say these first',
      goal: 'Ask for help politely. Tap a phrase to show it full screen.',
      examples: [
        example('Greet someone', 'hello'), example('Thank them', 'thank-you'),
        example('Get their attention', 'excuse-me-attention'), example('Ask for help', 'help-me-please'),
        example('Ask them to repeat', 'once-more'), example('Ask them to slow down', 'slowly-please'),
      ],
      groups: [group('Apologies and requests', 'Listen for the polite ending in the full request.',
        ['sorry', 'give-me-please', 'this-one-please'])],
      listen: term('slowly-please'), say: term('help-me-please'), prompt: 'Ask someone for help politely.',
    },
    {
      id: 'numbers', title: 'Numbers',
      goal: 'Use Sino-Korean for numbered exits, prices and minutes. Switch to native Korean for people, things and hours.',
      gap: numbers ? undefined : 'Practise 1–10 now. Zero, the teens and higher tens still need recordings.',
      examples: (numbers ? [1, 2, 3, 11, 20, 21] : [1, 2, 3, 4, 5]).map(n => example(String(n), 'sino-' + n)),
      groups: [
        group(numbers ? '0–10' : '1–10', 'Count in order, then try without looking.', range('sino', numbers ? 0 : 1, 10)),
        ...(numbers ? [
          group('11–20', 'For 11, say ten followed by one. For 20, say two followed by ten.', range('sino', 11, 20)),
          group('Tens to 100', 'For whole tens, leave off the ones. Learn 100 as a new word.', range('sino', 30, 100, 10)),
          group('Build a number', 'Say the tens first, then the ones. Try 20 + 1, 30 + 4 and 50 + 8.', ['sino-21', 'sino-34', 'sino-58']),
        ] : []),
        group('Exits, prices and minutes', 'Listen for 6 in the directions and three tens in thirty minutes.',
          ['which-exit', 'exit-six-heard', 'how-much', 'price-1000', 'thirty-minutes']),
        group('Larger amounts', 'Count won in thousands and ten thousands.',
          ['sino-100', 'sino-1000', 'sino-10000', 'won', 'price-10000', 'price-50000']),
        group('Count things', 'Use native Korean when ordering one item.',
          [...range('native', 1, 10), ...(numbers ? ['native-11', 'native-20'] : []), 'one-of-this']),
        group('People and hours', 'The first four numbers change before a counter. Compare two people with three o’clock.' +
          (numbers ? ' Twenty also shortens before a counter.' : ''),
          ['counter-one', 'counter-two', 'counter-three', 'counter-four', 'one-person', 'two-people',
            ...(numbers ? ['twenty-people'] : []), 'three-oclock']),
      ],
      listen: term(numbers ? 'sino-11' : 'sino-3'), say: term(numbers ? 'sino-21' : 'sino-4'),
      prompt: numbers ? 'Say 21 in Sino-Korean.' : 'Say four in Sino-Korean.',
    },
    {
      id: 'days', title: 'Days and relative time',
      goal: 'Plan a visit. Ask what time the doors open, then listen for the time.',
      gap: days ? undefined : 'Practise relative time now. Weekdays and the opening time reply still need recordings.',
      examples: [
        example('The day before', 'yesterday'), example('This day', 'today'), example('The day after', 'tomorrow'),
        example('Ask about closing', 'what-time-close'), example('Ask about opening', 'what-time-open'),
        days ? example('You may hear', 'saturday-open-heard') : example('Recognise a time', 'three-oclock'),
      ],
      groups: [
        ...(days ? [group('Weekdays', 'Listen for Saturday in the opening time reply.', weekdays)] : []),
        group('Parts of the day', 'Compare morning and afternoon.', ['now', 'morning', 'afternoon', 'evening']),
      ],
      listen: term(days ? 'saturday-open-heard' : 'three-oclock'), say: term('what-time-open'),
      prompt: 'Ask what time the shop opens.',
    },
    {
      id: 'dates', title: 'Months and dates',
      goal: 'Read a booking in year, month, day order. In 2027. 7. 15. the month is July and the day is the 15th.',
      gap: dates ? undefined : 'Practise the hotel basics now. Months and spoken dates still need recordings.',
      examples: dates ? [
        example('2027. 7. 15. · Arrival', 'july-arrival'), example('2027. 7. 18. · Departure', 'july-departure'),
        example('Confirm arrival', 'confirm-arrival'), example('Confirm departure', 'confirm-departure'),
      ] : [
        example('Booking', 'have-reservation'), example('Arrival', 'check-in'), example('Departure', 'check-out'),
        example('You may hear', 'checkin-from-three-heard'), example('A time', 'three-oclock'),
      ],
      groups: dates ? [group('Months', 'Listen closely to June and October. Practise any month without adding reviews.', months)] : [],
      listen: term(dates ? 'july-departure' : 'checkin-from-three-heard'), say: term(dates ? 'confirm-arrival' : 'check-in'),
      prompt: dates ? 'Ask whether check-in is on July 15.' : 'Tell the desk you’d like to check in.',
    },
    {
      id: 'patterns', title: 'Build a useful sentence',
      goal: 'Choose a pattern for the job. Listen for what comes after the person, place or thing.',
      examples: [
        example('It’s X · Give your party size', 'two-people'), example('Is there X? · Check availability', 'english-menu'),
        example('Where is X? · Find a place', 'bathroom-where'), example('X, please · Request an item', 'water-please'),
      ],
      groups: [group('Places', 'Try asking where each place is.', ['entrance', 'exit', 'subway-station', 'hospital'])],
      listen: term('english-menu'), say: term('bathroom-where'), prompt: 'Ask where the bathroom is.',
    },
  ]
}
