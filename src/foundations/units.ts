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

const hereOrToGo = clusters.find((c) => c.id === 'for-here-to-go')!

export const units: Lesson[] = [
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
]
