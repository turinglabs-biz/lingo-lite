import { expressions as koreanExpressions } from '../../catalog/catalog.ts'
import { activePack } from '../packs/active.ts'
import { expressionById, type Expression } from './index.ts'
import { koreanWithheld, publicCatalog } from './withheld.ts'

// The Korean relaunch inventory: an explicit role for every Catalog Expression the product shows, and nothing else.
//
// - Course: what Learn introduces, reviews and practises, in order. Batches, Topic Batches, reviews, Focus, answer
//   options, Topic counts and Stars, the Batches tile and Stats are all built from it. It is the lookup core
//   (src/catalog/essentials.ts) plus the Numbers and time words Start Here teaches.
// - Reference: Catalog Expressions Start Here shows for study (a price, a place word, a time of day). They can be
//   played and shown in their lesson, but are never introduced, scheduled or counted.
// - Conversation only: lines, alternative Replies and approved distractors that the six Essentials Conversations need,
//   and that are not in the course. They are heard or offered inside their Conversation and unit only.
//
// Every other Catalog Expression is omitted (for example `keep-up-good-work`, `ticket-to-busan`, `gift-wrap-heard`, the
// duplicate thanks and most price lines). Its source and Clips stay in the repository, and any stored Progress for it is
// kept untouched, but no list, session, option, count or the landing page shows it. Withheld safety content
// (src/catalog/withheld.ts) is outside all three roles until a native approval is recorded.
//
// Source: the owner-approved Korean content cut (Ticket 01, .scratch/lingo-lite-travel-essentials/korean-content-review.md),
// the Quick Phrases core of Ticket 09 and the six Essentials units. The tests in inventory.test.ts check that these
// lists match what lookup, Start Here and the Essentials Conversations actually use, so a content change has to be
// classified here first.

/**
 * The course without Numbers, in the order Learn introduces it: courtesy and repair first (Start Here lesson 1, then
 * the rest of Get unstuck), then sentence patterns and time, then each travel unit in Start Here order.
 */
const koreanCourseWords = [
  // Say these first: greet, thank, get attention, ask for help, repeat, slow down; then the first polite requests.
  'hello', 'thank-you', 'excuse-me-attention', 'help-me-please', 'once-more', 'slowly-please', 'sorry', 'give-me-please',
  'this-one-please', 'yes', 'no', 'i-dont-understand', 'speak-english', 'its-okay', 'here-you-are',
  // The rest of courtesy and repair.
  'pardon', 'write-it-please', 'dont-speak-korean', 'just-a-moment', 'this-one', 'what-is-this', 'goodbye-staying',
  'goodbye-leaving', 'excuse-me-passing', 'there-is', 'there-isnt',
  // Build a useful sentence, then days and relative time.
  'bathroom-where', 'where-is-it', 'water-please', 'two-people', 'english-menu', 'today', 'tomorrow', 'now', 'yesterday',
  'what-time-open', 'what-time-close', 'three-oclock', 'thirty-minutes',
  // Order food or drinks.
  'one-person', 'menu-please', 'one-of-this', 'bill-please', 'is-it-spicy', 'not-spicy', 'to-go', 'eat-here',
  'for-here-heard', 'hot-or-iced-heard', 'no-meat', 'vegetarian-menu', 'wifi-password', 'for-here', 'take-away',
  // Buy and pay at a shop.
  'how-much', 'card-ok', 'pay-cash', 'cash-only-heard', 'receipt', 'bag-please', 'no-bag',
  // Find the right train or exit.
  'station-where', 'go-straight-right-heard', 'which-line', 'which-exit', 'where-transfer', 'left', 'right', 'go-straight',
  'exit', 'subway', 'train-station', 'ticket', 'getting-off', 'how-do-i-get-here', 'im-lost', 'atm-where',
  // Take a taxi.
  'to-this-address', 'where-to-heard', 'how-long', 'stop-here', 'taxi', 'airport', 'bus',
  // Check in at a hotel.
  'have-reservation', 'check-in', 'passport-heard', 'room-heard', 'checkout-time', 'checkout-heard', 'keep-luggage',
  'luggage-tag-heard', 'check-out',
  // Ask for help at a pharmacy, and everyday help.
  'pharmacy-where', 'headache', 'stomach-ache', 'fever', 'it-hurts', 'hospital', 'lost-phone', 'lost-wallet',
]

/** The Numbers in the course, small and common first. Learn brings them in gradually, a few per Batch. */
const koreanCourseNumbers = [
  'sino-1', 'sino-2', 'sino-3', 'native-1', 'native-2', 'native-3', 'sino-4', 'sino-5', 'counter-one', 'counter-two',
  'sino-6', 'sino-7', 'sino-8', 'sino-9', 'sino-10', 'native-4', 'native-5', 'won', 'sino-100', 'sino-1000',
  'sino-10000', 'native-6', 'native-7', 'native-8', 'native-9', 'native-10', 'counter-three', 'counter-four',
]

/** The first Batch is courtesy and repair only; after it, one Number follows every four other Expressions. */
const FIRST_NUMBER_AT = 15
const NUMBER_EVERY = 5

function interleave(words: string[], numbers: string[]): string[] {
  const out = words.slice(0, FIRST_NUMBER_AT)
  let w = FIRST_NUMBER_AT
  let n = 0
  while (w < words.length || n < numbers.length) {
    if (n < numbers.length && (out.length - FIRST_NUMBER_AT) % NUMBER_EVERY === 0) out.push(numbers[n++])
    else if (w < words.length) out.push(words[w++])
    else out.push(numbers[n++])
  }
  return out
}

/** The Korean course: every Expression Learn may introduce, in order. */
export const koreanCourse: readonly string[] = interleave(koreanCourseWords, koreanCourseNumbers)

/** Catalog Expressions Start Here shows for study but never schedules. */
export const koreanReference: readonly string[] = [
  // Numbers: prices to compare, and a numbered exit to listen for.
  'price-1000', 'price-10000', 'price-50000', 'exit-six-heard',
  // Days and relative time: parts of the day.
  'morning', 'afternoon', 'evening',
  // Build a useful sentence: place words to put before "Where is…?".
  'entrance', 'subway-station',
  // Take a taxi: what the driver may say about paying.
  'tap-card-heard',
]

/** What the six Essentials Conversations need beyond the course: staff lines, alternative Replies and distractors. */
export const koreanConversationOnly: readonly string[] = [
  // Order food or drinks.
  'welcome-heard', 'how-many-heard', 'order-heard', 'price-12000-heard', 'insert-card-heard', 'enjoy-heard', 'two-of-them',
  'one-more', 'after-meal',
  // Buy and pay at a shop.
  'price-4500-heard',
  // Take a taxi.
  'certainly-heard', 'twenty-minutes-heard', 'drop-off-heard', 'to-seoul-station', 'over-there', 'is-it-far',
  // Check in at a hotel.
  'hello-formal-heard', 'reservation-heard', 'checkin-from-three-heard',
  // Ask for help at a pharmacy.
  'problem-heard', 'where-hurts-heard', 'since-when-heard', 'since-yesterday',
]

const koreanIds = new Set(koreanExpressions.map((e) => e.id))
for (const id of [...koreanCourse, ...koreanReference, ...koreanConversationOnly]) {
  if (!koreanIds.has(id)) throw new Error(`Unknown inventory id ${id}`)
}

/** Korean Expressions that may be introduced, scheduled and counted, whichever pack is in use (Stats reads it). */
export const koreanLearnable: ReadonlySet<string> = new Set(koreanCourse.filter((id) => !koreanWithheld.has(id)))

/** Every Korean Expression the product shows anywhere, in any role. Everything else is omitted. */
export const koreanSurfaced: ReadonlySet<string> = new Set(
  [...koreanCourse, ...koreanReference, ...koreanConversationOnly].filter((id) => !koreanWithheld.has(id)),
)

const pack = activePack()

/**
 * What Learn, reviews, Focus, options and counts are built from, in course order. A downloaded pack's whole Catalog
 * is its course (it ships only reviewed, essential content); Korean uses the explicit course above.
 */
export const learnCatalog: Expression[] = pack
  ? publicCatalog
  : koreanCourse.filter((id) => koreanLearnable.has(id)).map((id) => expressionById.get(id)!)

/** Ids in learnCatalog, for quick checks. */
export const learnable: ReadonlySet<string> = new Set(learnCatalog.map((e) => e.id))
