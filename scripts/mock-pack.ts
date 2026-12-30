// The Mock pack: a second controlled, private language pack, for proving that two packs' lessons stay apart (R06). Like
// Lab it is not a language and never ships. It has no sound at all, and it deliberately reuses Korean and Lab local ids
// with its own text, while its lessons have their own ids and order.
//
//   node scripts/mock-pack.ts <outDir>   writes <outDir>/packs/mock/manifest.json and <outDir>/packs/mock/<version>/…
import type { PackContent, PackDescriptor, PackExpression } from '../src/packs/types.ts'
import { syntheticLesson, writePack } from './lab-pack.ts'

/** How a private build lists the Mock pack (LINGO_PRIVATE_PACKS=lab,mock). */
export const mockDescriptor: PackDescriptor = { id: 'mock', name: 'Mock test pack', flag: '🎲', manifest: 'packs/mock/manifest.json' }

const said = (id: string, topic: PackExpression['topic'], english: string, extra: Partial<PackExpression> = {}): PackExpression => ({
  id,
  topic,
  tier: 1,
  text: `MOCK·${id.replace(/-/g, '').toUpperCase()}`,
  pronunciation: `mock ${id}`,
  english,
  ...extra,
})

const expressions: PackExpression[] = [
  said('hello', 'greetings', 'Hello'),
  said('thank-you', 'greetings', 'Thank you'),
  said('sorry', 'greetings', 'Sorry'),
  said('goodbye-leaving', 'greetings', 'Goodbye (when you leave)'),
  said('yes', 'basics', 'Yes'),
  said('no', 'basics', 'No'),
  said('pardon', 'basics', 'Sorry? (say it again)'),
  said('slowly-please', 'basics', 'Slowly, please'),
  said('speak-english', 'basics', 'Do you speak English?'),
  said('once-more', 'basics', 'Once more, please'),
  said('how-much', 'shopping', 'How much is it?'),
  said('card-ok', 'shopping', 'Can I pay by card?'),
  said('here-you-are', 'basics', 'Here you are'),
  said('certainly-heard', 'shopping', 'Certainly.', { heard: true }),
]

export const mockContent: PackContent = {
  id: 'mock',
  version: '1',
  name: 'Mock test pack',
  // A private-use tag: there is no Mock language.
  lang: 'x-mock',
  clipExtension: 'wav',
  sound: false,
  greeting: 'hello',
  searchPlaceholder: 'Search English or Mock text',
  topics: [
    { id: 'greetings', name: 'Mock greetings' },
    { id: 'basics', name: 'Mock basics' },
    { id: 'shopping', name: 'Mock shopping' },
  ],
  expressions,
  situations: [
    { id: 'courtesy', label: 'Mock courtesy', items: ['hello', 'thank-you', 'sorry', 'goodbye-leaving'], heard: [] },
    { id: 'unstuck', label: 'Mock unstuck', items: ['once-more', 'pardon', 'slowly-please', 'speak-english', 'yes', 'no'], heard: [] },
    { id: 'pay', label: 'Mock pay', items: ['how-much', 'card-ok', 'here-you-are'], heard: ['certainly-heard'] },
  ],
  quickPhrases: ['once-more', 'slowly-please', 'card-ok', 'thank-you'],
  help: [{ title: 'Mock help', ids: ['once-more', 'slowly-please', 'speak-english'] }],
  conversations: [],
  edition: '1',
  path: [
    syntheticLesson(expressions, {
      id: 'mock-paying',
      title: 'Mock paying lesson',
      teach: ['how-much', 'card-ok'],
      slots: {
        'recognise-price': ['recognition', 'how-much', 'purpose', ['card-ok', 'here-you-are', 'yes']],
        'listen-card': ['listening', 'card-ok', 'english', ['how-much', 'here-you-are', 'no']],
        'recall-price': ['recall', 'how-much', 'korean', ['card-ok', 'once-more', 'no']],
        'use-card': ['context', 'card-ok', 'korean', ['how-much', 'here-you-are', 'sorry']],
        'listen-price': ['listening', 'how-much', 'english', ['card-ok', 'once-more', 'yes']],
        'recall-card': ['recall', 'card-ok', 'korean', ['how-much', 'slowly-please', 'yes']],
      },
    }),
    syntheticLesson(expressions, {
      id: 'mock-greeting',
      title: 'Mock greeting lesson',
      teach: ['thank-you', 'hello'],
      slots: {
        'recognise-thanks': ['recognition', 'thank-you', 'purpose', ['sorry', 'goodbye-leaving', 'yes']],
        'listen-hello': ['listening', 'hello', 'english', ['goodbye-leaving', 'sorry', 'no']],
        'recall-thanks': ['recall', 'thank-you', 'korean', ['sorry', 'yes', 'no']],
        'use-hello': ['context', 'hello', 'korean', ['goodbye-leaving', 'sorry', 'pardon']],
        'listen-thanks': ['listening', 'thank-you', 'english', ['sorry', 'once-more', 'yes']],
        'recall-hello': ['recall', 'hello', 'korean', ['goodbye-leaving', 'pardon', 'no']],
      },
    }),
  ],
}

if (import.meta.main) {
  const outDir = process.argv[2]
  if (!outDir) throw new Error('Usage: node scripts/mock-pack.ts <outDir>')
  const { root, files } = writePack(outDir, mockContent)
  console.log(`Mock pack: ${files} files in ${root}`)
}
