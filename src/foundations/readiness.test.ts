import { expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { drafts } from '../../catalog/foundation-drafts.ts'
import { clipPaths, decision, handoff, publishedTerms, revision } from '../../scripts/foundation-review.ts'
import { course } from './course.ts'

it('records the owner decision as AI content with no native review, never as a reviewer', () => {
  expect(decision).toMatchObject({ nativeReview: 'none', text: 'AI-drafted', audio: 'AI TTS', date: '2026-12-20' })
  expect(Object.keys(decision)).not.toContain('reviewer')
  expect(JSON.stringify(decision)).not.toMatch(/approv|native speaker/i)
})

it('publishes only the exact text and all four Clips per line pinned by a separate revision', () => {
  expect(publishedTerms([], decision, undefined)).toEqual([])
  expect(clipPaths('sino-11')).toEqual([
    'audio/female/sino-11.mp3', 'audio/female/sino-11.slow.mp3',
    'audio/male/sino-11.mp3', 'audio/male/sino-11.slow.mp3',
  ])
  // Test metadata only. No audio files are created.
  const recordings = drafts.flatMap(t => clipPaths(t.id)).map(path => ({ path, hash: 'test digest' }))
  const published = { revision: revision(recordings) }
  expect(publishedTerms(recordings, decision, published)).toEqual(drafts)
  expect(() => publishedTerms(recordings, decision, undefined)).toThrow()
  expect(() => publishedTerms(recordings, undefined, published)).toThrow()
  expect(() => publishedTerms(recordings, { ...decision, owner: '' }, published)).toThrow()
  expect(() => publishedTerms(recordings, { ...decision, nativeReview: 'approved' as 'none' }, published)).toThrow()
  expect(() => publishedTerms(recordings.slice(1), decision, published)).toThrow()
  expect(() => publishedTerms(recordings, decision, { revision: 'previous version' })).toThrow()
  recordings[1].hash = 'different slow clip'
  expect(() => publishedTerms(recordings, decision, published)).toThrow()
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
