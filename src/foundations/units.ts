import { activePack } from '../packs/active.ts'
import { expressionById } from '../catalog/index.ts'
import { clusterForm, clusters } from '../catalog/clusters.ts'
import type { Lesson, Term } from './course.ts'

// Travel units come after the five foundations. Each reuses foundation Expressions by the same id, so recalling one
// here is reinforcement, never a second card or a higher Learned count, introduces a few new ones and leads into its
// Essentials Conversation. Like the foundations, passing a unit's checks schedules nothing.

function term(id: string): Term {
  const item = expressionById.get(id)
  if (!item) throw new Error('Missing unit term ' + id)
  return item
}

// Start Here is Korean content: a downloaded pack brings no units today (its own course is a later, reviewed addition).
export const units: Lesson[] = activePack() ? [] : koreanUnits()

function koreanUnits(): Lesson[] {
const hereOrToGo = clusters.find((c) => c.id === 'for-here-to-go')!

return [
  {
    id: 'meal',
    title: 'Order food or drinks',
    conversation: 'ko-order-food',
    goal: 'Greet the server, say how many of you there are, order politely, pay and say thanks. You already know most of it.',
    examples: [
      { label: 'Greet the server · from Say these first', term: term('hello') },
      { label: 'Say how many · from Numbers', term: term('two-people') },
      { label: 'Point and order one · from Numbers', term: term('one-of-this') },
      { label: 'Pay by card · new', term: term('card-ok') },
      { label: 'Thank them · from Say these first', term: term('thank-you') },
      { label: 'You may hear', term: term('how-many-heard') },
    ],
    groups: [
      {
        title: hereOrToGo.title,
        hint: 'At a counter you may hear 드시고 가세요? Any of these answers it; each note says where it fits.',
        items: [...hereOrToGo.heard.map(term), ...hereOrToGo.forms.map(clusterForm)],
      },
      {
        title: 'More polite requests',
        hint: 'Each is the “X, please” pattern from Build a useful sentence.',
        items: ['menu-please', 'water-please', 'not-spicy', 'english-menu'].map(term),
      },
      {
        title: 'Paying',
        hint: 'At a table, ask for the bill when you’re done; at a counter you pay when you order.',
        items: ['bill-please', 'pay-cash', 'receipt'].map(term),
      },
      {
        title: 'You may hear',
        hint: 'Staff lines: listen for them, you never say them.',
        items: ['welcome-heard', 'order-heard', 'enjoy-heard'].map(term),
      },
    ],
    listen: term('how-many-heard'),
    say: term('two-people'),
    prompt: 'Tell the server there are two of you.',
  },
  {
    id: 'taxi',
    title: 'Take a taxi',
    conversation: 'ko-take-taxi',
    goal: 'Greet the driver, show the address, ask how long it takes and ask to stop. Open the address card and add your destination to show it with the phrase.',
    examples: [
      { label: 'Greet the driver · from Say these first', term: term('hello') },
      { label: 'Show the address · new', term: term('to-this-address') },
      { label: 'Ask how long · new', term: term('how-long') },
      { label: 'Ask to stop · new', term: term('stop-here') },
      { label: 'Thank them · from Say these first', term: term('thank-you') },
      { label: 'You may hear · how long it takes', term: term('twenty-minutes-heard') },
    ],
    groups: [
      {
        title: 'Name the place instead',
        hint: 'Put any place before 까지 (kka-ji), as in 서울역까지. Or show a place word with the address card.',
        items: ['to-seoul-station', 'airport', 'train-station'].map(term),
      },
      {
        title: 'If you don’t catch it',
        hint: 'The repair phrases from Say these first. Ask the driver to write a time or place down if you need to.',
        items: ['once-more', 'slowly-please', 'write-it-please'].map(term),
      },
      {
        title: 'Paying',
        hint: 'Most taxis take cards: tap the reader when the driver asks.',
        items: ['card-ok', 'pay-cash'].map(term),
      },
      {
        title: 'You may hear',
        hint: 'Driver lines: listen for them, you never say them.',
        items: ['where-to-heard', 'certainly-heard', 'drop-off-heard', 'tap-card-heard'].map(term),
      },
    ],
    listen: term('twenty-minutes-heard'),
    say: term('to-this-address'),
    prompt: 'Show the driver the address and ask them to take you there.',
  },
  {
    id: 'hotel',
    title: 'Check in at a hotel',
    conversation: 'ko-hotel-check-in',
    goal: 'Greet the desk, say you have a reservation, hand over your passport and catch your room number and the check-out time.',
    examples: [
      { label: 'Greet the receptionist · from Say these first', term: term('hello') },
      { label: 'Say you have a reservation · new', term: term('have-reservation') },
      { label: 'Hand over your passport · new', term: term('here-you-are') },
      { label: 'Ask the check-out time · new', term: term('checkout-time') },
      { label: 'Thank them · from Say these first', term: term('thank-you') },
      { label: 'You may hear · your room', term: term('room-heard') },
    ],
    groups: [
      {
        title: 'Checking in',
        hint: 'Say either at the desk. If you arrive early, ask them to keep your bags until check-in.',
        items: ['check-in', 'yes', 'keep-luggage'].map(term),
      },
      {
        title: 'Rooms and hours',
        hint: 'Rooms and floors use Sino-Korean, as in 칠 층 (chil cheung), the 7th floor. Hours use native Korean, as in 세 시 and 열한 시 (11 o’clock).',
        items: ['sino-7', 'three-oclock'].map(term),
      },
      {
        title: 'If you don’t catch it',
        hint: 'The repair phrases from Say these first. Ask them to write a room number or time down if you need to.',
        items: ['once-more', 'slowly-please', 'write-it-please'].map(term),
      },
      {
        title: 'You may hear',
        hint: 'Receptionist lines: listen for them, you never say them.',
        items: ['hello-formal-heard', 'reservation-heard', 'passport-heard', 'checkin-from-three-heard', 'luggage-tag-heard', 'checkout-heard']
          .map(term),
      },
    ],
    listen: term('room-heard'),
    say: term('have-reservation'),
    prompt: 'Tell the receptionist you have a reservation.',
  },
  // Communication only: find a pharmacy, ask for help, say one simple symptom and since when, and ask the pharmacist
  // to repeat. No allergy, emergency, medicine or dosage line: those wait for native review (see safety.ts).
  {
    id: 'pharmacy',
    title: 'Ask for help at a pharmacy',
    conversation: 'ko-pharmacy-help',
    goal: 'Find a pharmacy, ask for help, say one symptom and since when, and ask the pharmacist to repeat. These phrases help you explain; they are not medical advice.',
    examples: [
      { label: 'Find a pharmacy · new, the Where is X? pattern', term: term('pharmacy-where') },
      { label: 'Ask for help · from Say these first', term: term('help-me-please') },
      { label: 'Say a symptom · new', term: term('headache') },
      { label: 'Say since when · new', term: term('since-yesterday') },
      { label: 'Ask them to repeat · from Say these first', term: term('once-more') },
      { label: 'You may hear · since when', term: term('since-when-heard') },
    ],
    groups: [
      {
        title: 'Other simple symptoms',
        hint: 'Say the one you have. 아파요 on its own is vague, so expect “Where does it hurt?”',
        items: ['stomach-ache', 'fever', 'it-hurts'].map(term),
      },
      {
        title: 'Getting there',
        hint: 'Get someone’s attention first, then ask where the pharmacy (약국) is. Listen for left, right and straight on.',
        items: ['excuse-me-attention', 'left', 'right', 'go-straight'].map(term),
      },
      {
        title: 'If you don’t catch it',
        hint: 'The repair phrases from Say these first. Ask the pharmacist to write it down if you need to.',
        items: ['slowly-please', 'write-it-please', 'speak-english'].map(term),
      },
      {
        title: 'You may hear',
        hint: 'Pharmacist lines: listen for them, you never say them.',
        items: ['welcome-heard', 'problem-heard', 'where-hurts-heard', 'certainly-heard'].map(term),
      },
    ],
    listen: term('since-when-heard'),
    say: term('headache'),
    prompt: 'Tell the pharmacist you have a headache.',
  },
]
}
