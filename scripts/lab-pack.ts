// The Lab pack: a controlled, private second language pack for proving the pack boundary (Ticket 11). It is not a
// language. Its text is obviously synthetic ("LAB·HELLO"), its Clips are generated tones (no speech, no TTS, no
// network), and it deliberately reuses Korean local ids (hello, thank-you, …) and the id of a Korean Conversation, so a
// leak between packs would show. It never ships: the production build lists no pack but Korean, and these files are
// written only into the private test build (npm run test:packs:browser).
//
//   node scripts/lab-pack.ts <outDir>   writes <outDir>/packs/lab/manifest.json and <outDir>/packs/lab/<version>/…
//
// The second private pack (scripts/mock-pack.ts) builds its lessons and files with the helpers here.
import { createHash } from 'node:crypto'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { VOICES } from '../src/audio/voices.ts'
import type { PackContent, PackDescriptor, PackExpression, PackManifest } from '../src/packs/types.ts'
import type { Kind, LessonMap, OptionsAs } from '../src/path/lesson.ts'
import { clipPaths } from '../src/packs/validate.ts'

export const LAB_VERSION = '1'

/** How a private build lists the Lab pack (LINGO_PRIVATE_PACKS=lab). */
export const labDescriptor: PackDescriptor = { id: 'lab', name: 'Lab test pack', flag: '🧪', manifest: 'packs/lab/manifest.json' }

const said = (id: string, topic: PackExpression['topic'], word: string, english: string, extra: Partial<PackExpression> = {}): PackExpression => ({
  id,
  topic,
  tier: 1,
  text: `LAB·${word.replace(/-/g, '').toUpperCase()}`,
  pronunciation: `lab ${word}`,
  english,
  ...extra,
})

const expressions: PackExpression[] = [
  said('hello', 'greetings', 'hel-lo', 'Hello', { aliases: ['hi'] }),
  said('thank-you', 'greetings', 'thanks', 'Thank you'),
  said('sorry', 'greetings', 'sor-ry', 'Sorry'),
  said('goodbye-leaving', 'greetings', 'bye', 'Goodbye (when you leave)'),
  said('yes', 'basics', 'yes', 'Yes'),
  said('no', 'basics', 'no', 'No'),
  said('pardon', 'basics', 'par-don', 'Sorry? (say it again)'),
  said('slowly-please', 'basics', 'slow-ly', 'Slowly, please', { aliases: ['slow down'] }),
  said('speak-english', 'basics', 'eng-lish', 'Do you speak English?'),
  said('once-more', 'basics', 'once-more', 'Once more, please', { aliases: ['repeat'] }),
  said('here-you-are', 'basics', 'here', 'Here you are'),
  said('how-much', 'shopping', 'how-much', 'How much is it?'),
  said('card-ok', 'shopping', 'card', 'Can I pay by card?', { aliases: ['credit card'] }),
  said('bathroom-where', 'basics', 'rest-room', 'Where is the restroom?', { aliases: ['toilet'] }),
  said('to-this-address', 'transport', 'ad-dress', 'To this address, please'),
  said('stop-here', 'transport', 'stop', 'Stop here, please'),
  said('how-long', 'transport', 'how-long', 'How long does it take?'),
  said('where-to-heard', 'transport', 'where-to', 'Where to?', { heard: true, tier: 1 }),
  said('certainly-heard', 'transport', 'cer-tain-ly', 'Certainly.', { heard: true }),
]

const ASKS: Record<Kind, string> = {
  recognition: 'Which one fits?',
  listening: 'What did they say?',
  recall: 'How do you say it?',
  context: 'What do you say?',
}

/** A slot in short: its kind, its target, what the options show, and the three wrong options. */
export type SlotSpec = [Kind, string, OptionsAs, [string, string, string]]

/**
 * A synthetic lesson with three forms from compact data. Every scene is different, because tests find a question by its
 * scene. Where the options are the pack's text, the scene says what to pick, so a person can try the lesson too.
 */
export function syntheticLesson(
  expressions: PackExpression[],
  { id, title, teach, slots }: { id: string; title: string; teach: string[]; slots: Record<string, SlotSpec> },
): LessonMap {
  const english = (e: string) => expressions.find((x) => x.id === e)!.english
  const specs = Object.entries(slots)
  const purposeIds = specs.filter(([, s]) => s[2] === 'purpose').flatMap(([, s]) => [s[1], ...s[3]])
  return {
    id,
    title,
    publishedCommit: 'synthetic',
    equalDifficulty: 'unproven',
    teach: teach.map((e) => ({ expressionId: e, publishedLabel: english(e), why: `Synthetic note about “${english(e)}”.` })),
    purposes: Object.fromEntries(purposeIds.map((e) => [e, `To mean “${english(e)}”`])),
    labels: { play: 'Play', playSlow: 'Play slowly', korean: '{romanization}, {hangul}', english: '{english}', purpose: '{purpose}' },
    slots: Object.fromEntries(specs.map(([name, [kind, target, options, pool]]) => [name, { kind, target, options, pool }])),
    forms: ['primary', 'retest-1', 'retest-2'].map((form, f) => ({
      id: form,
      checks: specs.map(([slot, [kind, target, options, pool]], i) => {
        // The right answer moves between checks and forms.
        const shown: string[] = [...pool]
        shown.splice((i + f) % 4, 0, target)
        const hint = options === 'korean' ? ` You mean “${english(target)}”.` : ''
        return { slot, scene: `Synthetic scene ${i + 1} of ${id}, ${form}.${hint}`, ask: ASKS[kind], options: shown }
      }),
    })),
  }
}

export const labContent: PackContent = {
  id: 'lab',
  version: LAB_VERSION,
  name: 'Lab test pack',
  // A private-use tag: there is no Lab language.
  lang: 'x-lab',
  clipExtension: 'wav',
  greeting: 'hello',
  searchPlaceholder: 'Search English or Lab text',
  topics: [
    { id: 'greetings', name: 'Lab greetings' },
    { id: 'basics', name: 'Lab basics' },
    { id: 'shopping', name: 'Lab shopping' },
    { id: 'transport', name: 'Lab transport' },
  ],
  expressions,
  situations: [
    { id: 'courtesy', label: 'Lab courtesy', items: ['hello', 'thank-you', 'sorry', 'goodbye-leaving'], heard: [] },
    { id: 'unstuck', label: 'Lab unstuck', items: ['once-more', 'pardon', 'slowly-please', 'speak-english', 'yes', 'no', 'here-you-are'], heard: [] },
    { id: 'pay', label: 'Lab pay', items: ['how-much', 'card-ok'], heard: [] },
    { id: 'around', label: 'Lab around', items: ['bathroom-where', 'to-this-address', 'stop-here', 'how-long'], heard: ['where-to-heard'] },
  ],
  quickPhrases: ['once-more', 'slowly-please', 'bathroom-where', 'card-ok', 'thank-you'],
  help: [{ title: 'Lab help', ids: ['once-more', 'slowly-please', 'speak-english', 'bathroom-where'] }],
  conversations: [
    {
      // Deliberately the id of the Korean taxi Conversation: their schedules must never mix.
      id: 'ko-take-taxi',
      essentials: true,
      topic: 'transport',
      title: 'Lab taxi',
      setting: 'A synthetic ride for testing the pack boundary.',
      role: 'the lab driver',
      start: 'greet',
      turns: {
        greet: { kind: 'reply', intent: 'Greet the driver.', accepted: [{ expressionId: 'hello', next: 'where-to' }], distractors: ['goodbye-leaving', 'sorry', 'thank-you'] },
        'where-to': { kind: 'line', expressionId: 'where-to-heard', next: 'destination' },
        destination: {
          kind: 'reply',
          intent: 'Show the address and ask to go there.',
          accepted: [{ expressionId: 'to-this-address', next: 'certainly' }],
          distractors: ['stop-here', 'how-much', 'bathroom-where'],
        },
        certainly: { kind: 'line', expressionId: 'certainly-heard', next: 'confirm' },
        confirm: {
          kind: 'catch',
          expressionId: 'certainly-heard',
          question: 'What did the driver say?',
          answer: 'Certainly.',
          wrong: ['Where to?', 'Stop here.', 'How long?'],
          next: 'stop',
        },
        stop: { kind: 'reply', intent: 'Ask them to stop here.', accepted: [{ expressionId: 'stop-here', next: 'thanks' }], distractors: ['to-this-address', 'how-long', 'here-you-are'] },
        thanks: { kind: 'reply', intent: 'Thank the driver.', accepted: [{ expressionId: 'thank-you', next: 'end' }], distractors: ['sorry', 'hello', 'yes'] },
        end: { kind: 'end' },
      },
    },
  ],
  edition: '1',
  path: [
    syntheticLesson(expressions, {
      id: 'lab-courtesy',
      title: 'Lab courtesy lesson',
      teach: ['hello', 'thank-you', 'where-to-heard'],
      slots: {
        'recognise-hello': ['recognition', 'hello', 'purpose', ['sorry', 'goodbye-leaving', 'yes']],
        'listen-where': ['listening', 'where-to-heard', 'english', ['certainly-heard', 'how-long', 'stop-here']],
        'recall-thanks': ['recall', 'thank-you', 'korean', ['sorry', 'yes', 'no']],
        'use-hello': ['context', 'hello', 'korean', ['goodbye-leaving', 'sorry', 'no']],
        'listen-thanks': ['listening', 'thank-you', 'english', ['sorry', 'once-more', 'here-you-are']],
        'recall-hello': ['recall', 'hello', 'korean', ['goodbye-leaving', 'pardon', 'yes']],
        'recognise-thanks': ['recognition', 'thank-you', 'korean', ['sorry', 'here-you-are', 'once-more']],
        'listen-hello': ['listening', 'hello', 'english', ['goodbye-leaving', 'pardon', 'sorry']],
      },
    }),
    syntheticLesson(expressions, {
      id: 'lab-ride',
      title: 'Lab ride lesson',
      teach: ['to-this-address', 'stop-here', 'how-much'],
      slots: {
        'recognise-address': ['recognition', 'to-this-address', 'purpose', ['bathroom-where', 'how-long', 'card-ok']],
        'listen-stop': ['listening', 'stop-here', 'english', ['how-long', 'bathroom-where', 'once-more']],
        'recall-price': ['recall', 'how-much', 'korean', ['card-ok', 'how-long', 'bathroom-where']],
        'use-stop': ['context', 'stop-here', 'korean', ['here-you-are', 'slowly-please', 'once-more']],
        'listen-price': ['listening', 'how-much', 'english', ['card-ok', 'how-long', 'here-you-are']],
        'recall-address': ['recall', 'to-this-address', 'korean', ['bathroom-where', 'card-ok', 'here-you-are']],
      },
    }),
  ],
}

/** FNV-1a: a stable number per Clip, so every Clip has its own tone. */
function hash(s: string) {
  let h = 0x811c9dc5
  for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193) >>> 0
  return h
}

const RATE = 8000
/** The Normal Clip's length. The Slow Clip is the same tone at 0.75× speed: longer, same pitch. */
export const NORMAL_SECONDS = 0.36

/** A deterministic mono 16-bit WAV tone, distinct per Expression and Voice. */
export function labClip(id: string, voice: string, slow: boolean): Buffer {
  const hz = 300 + (hash(`lab:${id}:${voice}`) % 500)
  const samples = Math.round(RATE * NORMAL_SECONDS / (slow ? 0.75 : 1))
  const out = Buffer.alloc(44 + samples * 2)
  out.write('RIFF', 0)
  out.writeUInt32LE(36 + samples * 2, 4)
  out.write('WAVEfmt ', 8)
  out.writeUInt32LE(16, 16)
  out.writeUInt16LE(1, 20)
  out.writeUInt16LE(1, 22)
  out.writeUInt32LE(RATE, 24)
  out.writeUInt32LE(RATE * 2, 28)
  out.writeUInt16LE(2, 32)
  out.writeUInt16LE(16, 34)
  out.write('data', 36)
  out.writeUInt32LE(samples * 2, 40)
  for (let i = 0; i < samples; i++) {
    const fade = Math.min(1, i / 200, (samples - i) / 200)
    out.writeInt16LE(Math.round(Math.sin((2 * Math.PI * hz * i) / RATE) * 9000 * fade), 44 + i * 2)
  }
  return out
}

/** Every file of one pack version, by path under packs/<id>/<version>/. A pack without sound has no Clips. */
export function packFiles(content: PackContent): Map<string, Buffer> {
  const files = new Map<string, Buffer>([['content.json', Buffer.from(JSON.stringify(content))]])
  if (content.sound === false) return files
  for (const e of content.expressions) {
    for (const voice of VOICES) {
      files.set(`audio/${voice}/${e.id}.${content.clipExtension}`, labClip(e.id, voice, false))
      files.set(`audio/${voice}/${e.id}.slow.${content.clipExtension}`, labClip(e.id, voice, true))
    }
  }
  for (const e of content.expressions) for (const p of clipPaths(e.id, content.clipExtension)) if (!files.has(p)) throw new Error(p)
  return files
}

export const labFiles = (content: PackContent = labContent) => packFiles(content)

export const sha256 = (b: Uint8Array) => createHash('sha256').update(b).digest('hex')

export function labManifest(files = labFiles(), content: PackContent = labContent): PackManifest {
  return { id: content.id, version: content.version, files: [...files].map(([path, b]) => ({ path, bytes: b.length, sha256: sha256(b) })) }
}

/** Writes a pack where a local test server serves it. */
export function writePack(outDir: string, content: PackContent) {
  const files = packFiles(content)
  const root = join(outDir, 'packs', content.id)
  for (const [path, b] of files) {
    const target = join(root, content.version, path)
    mkdirSync(dirname(target), { recursive: true })
    writeFileSync(target, b)
  }
  writeFileSync(join(root, 'manifest.json'), JSON.stringify(labManifest(files, content)))
  return { root, files: files.size }
}

if (import.meta.main) {
  const outDir = process.argv[2]
  if (!outDir) throw new Error('Usage: node scripts/lab-pack.ts <outDir>')
  const { root, files } = writePack(outDir, labContent)
  console.log(`Lab pack: ${files} files in ${root}`)
}
