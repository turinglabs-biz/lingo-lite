// Ticket 12: the French pilot's text. A small provisional AI draft for standard France French in the polite vous
// register. Nobody has reviewed it, it is not a settled public region decision, and it has no real audio yet.
// It is not part of any app build: scripts/french-pack.ts turns it into a downloadable pack, and the real pack is
// written only once the owner approval in ./approval.ts and real approved Clips exist.
//
// Scope, strictly: core polite repair, payment and navigation, one foundation mini-lesson ("Say these first") and one
// short Conversation (buy and pay at a shop). Local ids reuse the Korean ids of the equivalent Expressions on purpose
// (hello, once-more, card-ok, bathroom-where, …): each pack's Progress is its own, so the same id in two packs is two
// Expressions (ADR 0007).
import type { PackContent, PackExpression } from '../../src/packs/types.ts'

/** What this text is and is not. Shown in the review packet; nothing here is an approval. */
export const draftStatus = {
  region: 'fr-FR (proposed baseline: standard France French; not a settled public region decision)',
  register: 'vous: polite, to staff and strangers',
  text: 'AI-drafted, provisional',
  nativeReview: 'none',
  audio: 'none yet (no Clip exists; the test fixture plays tones, never French audio)',
} as const

/** No-break space before ? and ! as French typography wants; a plain space in what the voice is given. */
const NB = ' '

const say = (id: string, topic: PackExpression['topic'], text: string, english: string, extra: Partial<PackExpression> = {}): PackExpression => ({
  id,
  topic,
  tier: 1,
  text,
  english,
  ...extra,
})
const heard = (id: string, topic: PackExpression['topic'], text: string, english: string): PackExpression => ({
  id,
  topic,
  tier: 1,
  text,
  english,
  heard: true,
})

export const expressions: PackExpression[] = [
  // Courtesy
  say('hello', 'greetings', 'Bonjour.', 'Hello', { usageNote: 'Say it first, before any request: staff in France expect it.', aliases: ['hi', 'good morning'] }),
  say('thank-you', 'greetings', 'Merci.', 'Thank you', { aliases: ['thanks'] }),
  say('excuse-me-attention', 'greetings', 'Excusez-moi.', 'Excuse me (to get attention)', { usageNote: 'To stop someone or call staff over.' }),
  say('goodbye', 'greetings', 'Au revoir.', 'Goodbye', { usageNote: 'When you leave a shop, a café or a taxi. Staff say it too.', aliases: ['bye'] }),
  say('help-me-please', 'basics', `Vous pouvez m'aider, s'il vous plaît${NB}?`, 'Could you help me, please?', { usageNote: 'Everyday request, not an emergency.', aliases: ['assistance'] }),
  // Repair
  say('pardon', 'basics', `Pardon${NB}?`, 'Sorry? / Pardon?', { usageNote: 'Rising tone, when you did not catch something.' }),
  say('once-more', 'basics', `Vous pouvez répéter, s'il vous plaît${NB}?`, 'Could you say that again?', { aliases: ['repeat', 'say again', 'one more time'] }),
  say('slowly-please', 'basics', "Plus lentement, s'il vous plaît.", 'More slowly, please', { aliases: ['slow down', 'speak slowly'] }),
  say('i-dont-understand', 'basics', 'Je ne comprends pas.', "I don't understand"),
  say('speak-english', 'basics', `Vous parlez anglais${NB}?`, 'Do you speak English?'),
  say('write-it-please', 'basics', `Vous pouvez l'écrire, s'il vous plaît${NB}?`, 'Could you write it down, please?', { aliases: ['write'] }),
  say('yes-please', 'basics', "Oui, s'il vous plaît.", 'Yes, please'),
  say('no-thanks', 'basics', 'Non, merci.', 'No, thank you'),
  // Pay and buy
  say('how-much', 'shopping', `C'est combien${NB}?`, 'How much is it?', { aliases: ['price', 'cost'] }),
  say('this-one-please', 'shopping', "Ça, s'il vous plaît.", 'This one, please', { usageNote: 'Point at it as you say it.' }),
  say('card-ok', 'shopping', `Je peux payer par carte${NB}?`, 'Can I pay by card?', { aliases: ['credit card', 'pay by card', 'contactless'] }),
  say('pay-cash', 'shopping', 'Je vais payer en espèces.', "I'll pay in cash", { aliases: ['cash'] }),
  say('receipt', 'shopping', `Je peux avoir le ticket, s'il vous plaît${NB}?`, 'Can I have the receipt, please?', { aliases: ['receipt'] }),
  say('here-you-are', 'shopping', 'Voilà.', 'Here you are', { usageNote: 'Handing over your card or cash. Staff say it too.' }),
  heard('total-heard', 'shopping', 'Ça fait huit euros.', "That's eight euros."),
  heard('of-course-heard', 'shopping', 'Oui, bien sûr.', 'Yes, of course.'),
  heard('receipt-heard', 'shopping', `Vous voulez le ticket${NB}?`, 'Would you like the receipt?'),
  // Find your way
  say('bathroom-where', 'directions', `Où sont les toilettes, s'il vous plaît${NB}?`, 'Where is the restroom?', { aliases: ['toilet', 'bathroom', 'wc', 'loo'] }),
  say('station-where', 'directions', `Où est la station de métro, s'il vous plaît${NB}?`, 'Where is the metro station?', { aliases: ['subway', 'metro', 'underground', 'station'] }),
  say('where-is-it', 'directions', `C'est où${NB}?`, 'Where is it?', { usageNote: 'Show the place on your phone and ask.' }),
  say('left', 'directions', 'À gauche.', 'On the left / to the left'),
  say('right', 'directions', 'À droite.', 'On the right / to the right'),
  say('go-straight', 'directions', 'Tout droit.', 'Straight on'),
  heard('straight-then-left-heard', 'directions', "C'est tout droit, puis à gauche.", "It's straight on, then left."),
]

/** One short Conversation: greet, ask the price, catch it, pay by card, maybe a receipt, thank them. */
const payAtAShop: PackContent['conversations'][number] = {
  id: 'fr-pay-at-a-shop',
  essentials: true,
  topic: 'shopping',
  title: 'Buy and pay at a shop',
  setting: 'A small shop in France. You want one item and would like to pay by card.',
  role: 'the shopkeeper',
  start: 'greet',
  turns: {
    greet: {
      kind: 'reply',
      intent: 'Greet the shopkeeper first.',
      accepted: [{ expressionId: 'hello', next: 'staff-hello' }],
      distractors: ['goodbye', 'thank-you', 'excuse-me-attention'],
    },
    'staff-hello': { kind: 'line', expressionId: 'hello', next: 'ask' },
    ask: {
      kind: 'reply',
      intent: 'Point at the item and ask how much it is.',
      accepted: [{ expressionId: 'how-much', next: 'total' }],
      distractors: ['card-ok', 'where-is-it', 'this-one-please'],
    },
    total: { kind: 'line', expressionId: 'total-heard', next: 'total-catch' },
    'total-catch': {
      kind: 'catch',
      expressionId: 'total-heard',
      question: 'How much is it?',
      answer: '€8',
      // Huit and dix-huit are the real confusion.
      wrong: ['€18', '€80', '€10'],
      next: 'pay',
    },
    pay: {
      kind: 'reply',
      intent: 'Ask if you can pay by card.',
      // Free play also accepts paying cash; Guided play accepts only what the intent asks.
      accepted: [
        { expressionId: 'card-ok', next: 'of-course' },
        { expressionId: 'pay-cash', next: 'hand-over' },
      ],
      distractors: ['how-much', 'receipt'],
    },
    'of-course': { kind: 'line', expressionId: 'of-course-heard', next: 'maybe-receipt' },
    'hand-over': {
      kind: 'reply',
      intent: 'Hand over the cash.',
      accepted: [{ expressionId: 'here-you-are', next: 'maybe-receipt' }],
      distractors: ['thank-you', 'this-one-please', 'pardon'],
    },
    // The one meaningful variation: whether you are offered the receipt.
    'maybe-receipt': {
      kind: 'variant',
      options: [
        { weight: 1, next: 'receipt-question' },
        { weight: 1, next: 'thanks' },
      ],
    },
    'receipt-question': { kind: 'line', expressionId: 'receipt-heard', next: 'receipt-reply' },
    'receipt-reply': {
      kind: 'reply',
      intent: 'Say yes, please.',
      accepted: [
        { expressionId: 'yes-please', next: 'thanks' },
        { expressionId: 'no-thanks', next: 'thanks' },
      ],
      distractors: ['how-much', 'here-you-are'],
    },
    thanks: {
      kind: 'reply',
      intent: 'Thank them.',
      accepted: [{ expressionId: 'thank-you', next: 'bye' }],
      distractors: ['hello', 'pardon', 'excuse-me-attention'],
    },
    bye: { kind: 'line', expressionId: 'goodbye', next: 'end' },
    end: { kind: 'end' },
  },
}

/** Everything the French pack owns except its id, version and name (scripts/french-pack.ts sets those). */
export const frenchDraft: Omit<PackContent, 'id' | 'version' | 'name'> = {
  lang: 'fr-FR',
  clipExtension: 'mp3',
  greeting: 'hello',
  searchPlaceholder: 'Search English or French',
  topics: [
    { id: 'greetings', name: 'Courtesy' },
    { id: 'basics', name: 'Get unstuck' },
    { id: 'shopping', name: 'Pay and buy' },
    { id: 'directions', name: 'Find your way' },
  ],
  expressions,
  situations: [
    { id: 'courtesy', label: 'Courtesy', items: ['hello', 'thank-you', 'excuse-me-attention', 'goodbye'], heard: [] },
    {
      id: 'unstuck',
      label: 'Get unstuck',
      items: ['once-more', 'slowly-please', 'pardon', 'i-dont-understand', 'speak-english', 'write-it-please', 'help-me-please', 'yes-please', 'no-thanks'],
      heard: [],
    },
    {
      id: 'pay',
      label: 'Pay and buy',
      items: ['how-much', 'this-one-please', 'card-ok', 'pay-cash', 'receipt', 'here-you-are'],
      heard: ['total-heard', 'of-course-heard', 'receipt-heard'],
    },
    {
      id: 'places',
      label: 'Find your way',
      items: ['bathroom-where', 'station-where', 'where-is-it', 'left', 'right', 'go-straight'],
      heard: ['straight-then-left-heard'],
    },
  ],
  quickPhrases: ['once-more', 'slowly-please', 'bathroom-where', 'card-ok', 'help-me-please', 'station-where', 'speak-english', 'how-much', 'thank-you'],
  help: [{ title: 'Ask for help', ids: ['help-me-please', 'speak-english', 'once-more', 'slowly-please', 'write-it-please', 'bathroom-where'] }],
  conversations: [payAtAShop],
  lessons: [
    {
      // The same lesson id as Korean's first lesson: completing one never completes the other.
      id: 'greetings',
      title: 'Say these first',
      goal: 'Greet first, then ask for help, pay and find your way, all in the polite vous form. Tap a phrase to show it full screen.',
      examples: [
        { label: 'Greet first', id: 'hello' },
        { label: 'Thank them', id: 'thank-you' },
        { label: 'Get their attention', id: 'excuse-me-attention' },
        { label: 'Ask for help', id: 'help-me-please' },
        { label: 'Ask them to repeat', id: 'once-more' },
        { label: 'Ask them to slow down', id: 'slowly-please' },
      ],
      groups: [
        {
          title: 'If you don’t catch it',
          hint: 'Nobody minds. Pardon ? with a rising tone is the quickest.',
          ids: ['pardon', 'i-dont-understand', 'speak-english', 'write-it-please'],
        },
        {
          title: 'Paying',
          hint: 'Point and say Ça, s’il vous plaît, ask the price, then ask whether you can pay by card.',
          ids: ['this-one-please', 'how-much', 'card-ok', 'pay-cash', 'here-you-are', 'total-heard'],
        },
        {
          title: 'Finding your way',
          hint: 'Ask with Où est… or Où sont…, then listen for à gauche, à droite and tout droit.',
          ids: ['bathroom-where', 'station-where', 'where-is-it', 'left', 'right', 'go-straight', 'straight-then-left-heard'],
        },
      ],
      listen: 'slowly-please',
      say: 'help-me-please',
      prompt: 'Ask someone for help politely.',
    },
  ],
}

/** What the reviewer should check per line, beyond spelling and naturalness. */
export const reviewQuestions: Record<string, string> = {
  hello: 'Is Bonjour right all day in shops, or should a later lesson add Bonsoir?',
  'excuse-me-attention': 'Natural to call staff over and to stop a passer-by?',
  'help-me-please': 'Natural everyday request (not an emergency) with vous?',
  pardon: 'Rising-tone Pardon ? as repair: natural, and clearly not an apology?',
  'slowly-please': 'Or "Vous pouvez parler plus lentement, s’il vous plaît ?"',
  'this-one-please': 'Ça vs Celui-ci / Celle-ci when pointing: is the neutral Ça fine to staff?',
  'pay-cash': 'Or "En espèces." alone at the till?',
  receipt: 'France shop wording: ticket (de caisse) vs reçu.',
  'total-heard': 'Real till phrasing for a total? Is huit vs dix-huit the right Catch?',
  'receipt-heard': 'Real staff phrasing? Common alternative: "Vous voulez le ticket de caisse ?"',
  'station-where': 'Paris-centric (métro)? Keep for a France baseline or use "la gare" too?',
  left: 'Said by the learner and heard in directions: one recording for both is fine?',
  right: 'As for left.',
  'go-straight': 'As for left.',
}
