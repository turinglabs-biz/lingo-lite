import first from '../../catalog/path/first-lesson.json' with { type: 'json' }
import askAgain from '../../catalog/path/lessons/ask-again.json' with { type: 'json' }
import bookingDates from '../../catalog/path/lessons/booking-dates.json' with { type: 'json' }
import biggerNumbers from '../../catalog/path/lessons/bigger-numbers.json' with { type: 'json' }
import cashOnly from '../../catalog/path/lessons/cash-only.json' with { type: 'json' }
import countMoney from '../../catalog/path/lessons/count-money.json' with { type: 'json' }
import directions from '../../catalog/path/lessons/directions.json' with { type: 'json' }
import findTheStation from '../../catalog/path/lessons/find-the-station.json' with { type: 'json' }
import hereOrToGo from '../../catalog/path/lessons/here-or-to-go.json' with { type: 'json' }
import hotelCheckout from '../../catalog/path/lessons/hotel-checkout.json' with { type: 'json' }
import hotelReservation from '../../catalog/path/lessons/hotel-reservation.json' with { type: 'json' }
import hotelRoom from '../../catalog/path/lessons/hotel-room.json' with { type: 'json' }
import months from '../../catalog/path/lessons/months.json' with { type: 'json' }
import numbers1to3 from '../../catalog/path/lessons/numbers-1-to-3.json' with { type: 'json' }
import numbers4to6 from '../../catalog/path/lessons/numbers-4-to-6.json' with { type: 'json' }
import numbers7to9 from '../../catalog/path/lessons/numbers-7-to-9.json' with { type: 'json' }
import numbersCheckpoint from '../../catalog/path/lessons/numbers-checkpoint.json' with { type: 'json' }
import openingTimes from '../../catalog/path/lessons/opening-times.json' with { type: 'json' }
import orderOne from '../../catalog/path/lessons/order-one.json' with { type: 'json' }
import peopleAndHours from '../../catalog/path/lessons/people-and-hours.json' with { type: 'json' }
import pharmacySinceWhen from '../../catalog/path/lessons/pharmacy-since-when.json' with { type: 'json' }
import pharmacySymptom from '../../catalog/path/lessons/pharmacy-symptom.json' with { type: 'json' }
import relativeDays from '../../catalog/path/lessons/relative-days.json' with { type: 'json' }
import shopPrice from '../../catalog/path/lessons/shop-price.json' with { type: 'json' }
import sorryAndGoodbye from '../../catalog/path/lessons/sorry-and-goodbye.json' with { type: 'json' }
import taxiDestination from '../../catalog/path/lessons/taxi-destination.json' with { type: 'json' }
import taxiTimeAndStop from '../../catalog/path/lessons/taxi-time-and-stop.json' with { type: 'json' }
import usefulSentences from '../../catalog/path/lessons/useful-sentences.json' with { type: 'json' }
import weekends from '../../catalog/path/lessons/weekends.json' with { type: 'json' }
import type { LessonMap } from './lesson.ts'

// Korean's path in syllabus order. A pass stays with its lesson id.

/** What every lesson after the first leaves out of its file, because it is the same for all of them. */
type Written = Omit<LessonMap, 'publishedCommit' | 'equalDifficulty' | 'purposes' | 'labels'>

export const complete = (lesson: unknown): LessonMap => ({
  publishedCommit: first.publishedCommit, equalDifficulty: 'unproven', purposes: {}, labels: first.labels, ...(lesson as Written),
})

export const koreanEdition = '1'


export const koreanPath: readonly LessonMap[] = [first as unknown as LessonMap, ...[
  askAgain, sorryAndGoodbye, // A
  numbers1to3, numbers4to6, numbers7to9, biggerNumbers, countMoney, peopleAndHours, numbersCheckpoint, // B
  relativeDays, weekends, openingTimes, // C
  months, bookingDates, // D
  usefulSentences, // E
  orderOne, hereOrToGo, // F
  shopPrice, cashOnly, // G
  directions, findTheStation, // H
  taxiDestination, taxiTimeAndStop, // I
  hotelReservation, hotelRoom, hotelCheckout, // J
  pharmacySymptom, pharmacySinceWhen, // K
].map(complete)]
