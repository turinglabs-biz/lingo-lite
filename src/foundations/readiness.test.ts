import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { approvedTerms, clipPaths, handoff, revision } from '../../scripts/foundation-review.ts'
import { course } from './course.ts'

it('requires a named review of the exact text and all four recordings before publishing new content', () => {
  expect(approvedTerms([], undefined)).toEqual([])
  expect(clipPaths('sino-11')).toEqual([
    'audio/female/sino-11.mp3', 'audio/female/sino-11.slow.mp3',
    'audio/male/sino-11.mp3', 'audio/male/sino-11.slow.mp3',
  ])
  // Test metadata only. No audio files are created.
  const recordings = drafts.flatMap(t => clipPaths(t.id)).map(path => ({ path, hash: 'test digest' }))
  const review = { reviewer: 'fixture', date: '2026-12-19', revision: revision(recordings) }
  expect(approvedTerms(recordings, review)).toEqual(drafts)
  expect(() => approvedTerms(recordings, undefined)).toThrow()
  expect(() => approvedTerms(recordings, { ...review, reviewer: '' })).toThrow()
  expect(() => approvedTerms(recordings.slice(1), review)).toThrow()
  expect(() => approvedTerms(recordings, { ...review, revision: 'previous version' })).toThrow()
  recordings[1].hash = 'different slow clip'
  expect(() => approvedTerms(recordings, review)).toThrow()
})

it('ships the actual four Catalog files for every currently accessible example and reference', () => {
  for (const lesson of course([])) {
    const terms = [...lesson.examples.map(e => e.term), ...lesson.groups.flatMap(g => g.items)]
    for (const term of terms) {
      for (const path of clipPaths(term.id)) expect(readFileSync('public/' + path).length, path).toBeGreaterThan(1000)
    }
  }
})

it('keeps the review handoff aligned with the missing spoken lines and clip paths', () => {
  const csv = readFileSync('.scratch/lingo-lite-travel-essentials/foundation-recordings.csv', 'utf8')
  expect(csv).toBe(handoff())
  expect(csv.trim().split('\n')).toHaveLength(49)
  for (const draft of drafts) {
    expect(csv).toContain(draft.hangul)
    for (const path of clipPaths(draft.id)) expect(csv).toContain('public/' + path)
  }
})
