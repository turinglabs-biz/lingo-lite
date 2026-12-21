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

// A tracked copy of the review handoff (.scratch/lingo-lite-travel-essentials/foundation-recordings.csv), kept here
// because .scratch is not in the Docker build context. Regenerate both with handoff() if the drafts change.
const HANDOFF_FIXTURE = 'src/foundations/fixtures/foundation-recordings.csv'

it('keeps the review handoff aligned with the missing spoken lines and clip paths', () => {
  const csv = readFileSync(HANDOFF_FIXTURE, 'utf8')
  expect(csv).toBe(handoff())
  expect(handoff()).toBe(handoff())
  const lines = csv.trim().split('\n')
  expect(lines).toHaveLength(49)
  // Parsed on its own, not through handoff(): every cell is quoted, with "" for a literal quote.
  const rows = lines.map(line => {
    expect(line).toMatch(/^"(?:[^"]|"")*"(?:,"(?:[^"]|"")*")*$/)
    return [...line.matchAll(/"((?:[^"]|"")*)"/g)].map(m => m[1].replaceAll('""', '"'))
  })
  expect(rows[0]).toEqual(['Status', 'Lesson', 'Context', 'ID', 'Role', 'English', 'Hangul', 'Spoken', 'Romanization',
    'Female normal', 'Female slow', 'Male normal', 'Male slow', 'Text source', 'Audio source', 'Native review'])
  expect(rows.slice(1).map(r => r[3])).toEqual(drafts.map(d => d.id))
  drafts.forEach((draft, i) => {
    const row = rows[i + 1]
    expect(row, draft.id).toHaveLength(16)
    expect(row[0]).toBe('AI draft · owner-accepted')
    expect(row[1].length * row[2].length, draft.id).toBeGreaterThan(0)
    expect(row[4]).toBe(draft.heard ? 'Listen only' : 'Say / show')
    expect(row.slice(5, 9)).toEqual([draft.english, draft.hangul, draft.hangul, draft.romanization])
    expect(row.slice(9, 13)).toEqual(clipPaths(draft.id).map(path => 'public/' + path))
    expect(row.slice(13)).toEqual(['AI-drafted', 'AI TTS', 'None (owner decision 2026-12-20)'])
    for (const path of row.slice(9, 13)) expect(readFileSync(path).length, path).toBeGreaterThan(1000)
  })
})
