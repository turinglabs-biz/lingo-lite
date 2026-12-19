import { readFileSync, statSync } from 'node:fs'
import { expect, it } from 'vitest'
import { expressionById } from '../catalog/index.ts'
import { checkReply, expressionsOf, replyOptions, validateConversation, walkIntended } from '../domain/conversation.ts'
import { audioFiles, board, repairs, search, shopSearch, train } from './content.ts'

const payment = ['how-much', 'card-ok', 'pay-cash', 'this-one-please', 'receipt', 'bag-please', 'no-bag', 'cash-only-heard']

it('keeps Shop lookup to the eight retained rows and groups both parts of the polite request', () => {
  const ids = (q: string) => shopSearch(q).map((e) => e.id)
  expect(ids('')).toEqual(payment)
  expect(ids('price')).toEqual(['how-much'])
  expect(ids('credit card')).toEqual(['card-ok'])
  expect(ids('cash')).toEqual(['pay-cash', 'cash-only-heard'])
  for (const q of ['give me', '이거', 'i-geo', 'This one']) expect(ids(q)).toEqual(['this-one-please'])
  expect(ids('receipt?')).toEqual(['receipt'])
  for (const q of ['insert', '4,500', 'points', 'heat it', 'gift wrap']) expect(ids(q)).toEqual([])
})

it('offers direct station and exit lookup before any practice, without historical or foundation results', () => {
  const ids = (q: string) => search(q).map((e) => e.id)
  expect(ids('train')).toContain('train-station')
  expect(ids('exit')).toEqual(['which-exit', 'exit'])
  for (const q of ['way out', 'MYEOT ppeon', '출구예요', 'Which exit?']) expect(ids(q)[0]).toBe('which-exit')
  for (const q of ['Busan', 'Sino-Korean', 'Take exit 6']) expect(ids(q)).toEqual([])
  expect(search('').every((e) => !e.heard)).toBe(true)
})

it('guides a single station exchange with explicit speakable choices and one intended Reply per prompt', () => {
  expect(validateConversation(train, expressionById)).toEqual([])
  const turns = walkIntended(train).map((id) => train.turns[id])
  expect(turns.map((t) => t.kind)).toEqual(['reply', 'line', 'catch', 'reply'])
  expect(turns[1]).toMatchObject({ expressionId: 'go-straight-right-heard' })
  expect(turns[2]).toMatchObject({ answer: 'Straight, then right at the intersection' })
  for (const [index, answer] of [
    [0, 'station-where'],
    [3, 'thank-you'],
  ] as const) {
    const turn = turns[index]
    if (turn.kind !== 'reply') throw new Error('Expected Reply')
    const choices = replyOptions(turn, train.topic, search(''), new Set())
    expect(new Set(choices).size).toBe(4)
    expect(choices.every((id) => search('').some((e) => e.id === id))).toBe(true)
    expect(choices.filter((id) => checkReply(turn, id).correct)).toEqual([answer])
    expect(checkReply(turn, 'which-exit')).toMatchObject({ correct: false, expected: answer })
  }
})

it('includes every playable Clip in the private build at both speeds for both Voices and nothing else', () => {
  expect(board).toEqual(['which-line', 'which-exit', 'thank-you'])
  expect(Object.values(repairs)).toEqual(['pardon', 'slowly-please', 'speak-english'])
  const ids = new Set([
    ...search('').map((e) => e.id), ...expressionsOf(train),
    ...Array.from({ length: 10 }, (_, i) => 'sino-' + (i + 1)),
    ...Array.from({ length: 10 }, (_, i) => 'native-' + (i + 1)),
    'zero', 'won', 'sino-100', 'sino-1000', 'sino-10000', 'price-1000', 'price-10000', 'price-50000',
    'counter-one', 'counter-two', 'counter-three', 'counter-four', 'one-person', 'two-people', 'one-of-this',
    'hello', 'excuse-me-attention', 'help-me-please', 'once-more', 'sorry',
    'yesterday', 'today', 'tomorrow', 'now', 'morning', 'afternoon', 'evening', 'three-oclock', 'thirty-minutes',
    'what-time-open', 'what-time-close', 'have-reservation', 'check-in', 'check-out',
    'english-menu', 'bathroom-where', 'water-please',
    ...payment, 'give-me-please', 'this-one', 'price-4500-heard', 'insert-card-heard',
  ])
  const expected = [...ids].flatMap((id) =>
    ['male', 'female'].flatMap((v) => ['.mp3', '.slow.mp3'].map((s) => 'audio/' + v + '/' + id + s)),
  )
  expect(audioFiles.toSorted()).toEqual(expected.toSorted())
  const manifest = JSON.parse(readFileSync('catalog/audio-manifest.json', 'utf8'))
  for (const file of expected) {
    expect(statSync('public/' + file).size).toBeGreaterThan(1000)
    expect(manifest[file.slice(6).split('.')[0]]).toBeTruthy()
  }
})
