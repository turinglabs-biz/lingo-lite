import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Coverage } from '../../scripts/lesson-map.ts'
import { expressionsOf } from '../domain/conversation.ts'
import { lessons } from '../foundations/Foundations.tsx'
import { helpSections, quickPhrases } from './essentials.ts'
import { expressionById, topics } from './index.ts'
import { publicConversations } from './publicConversations.ts'
import { findPhrases, shownIds } from './search.ts'
import { withheld } from './withheld.ts'

// R11, M12 and M15: the trip lookups, and a way to every required phrase that needs no path progress. essentials.test.ts
// and withheld.test.ts cover the core, its Quick Phrases and the plain safety searches.

const helpIds = helpSections.flatMap((s) => s.ids)

describe('the four trip tasks', () => {
  it.each([
    ['restroom', 'bathroom-where'],
    ['card payment', 'card-ok'],
    ['station', 'station-where'],
    ['repeat', 'once-more'],
  ])('“%s” puts %s first, ready to show', (query, id) => {
    // The first row on screen: not a grouped result, and not a listen-only line.
    const top = findPhrases(query).groups[0]?.items[0]
    expect(top?.kind === 'phrase' && top.expression.id).toBe(id)
    const e = expressionById.get(id)!
    expect(e.heard).toBeFalsy()
    expect(withheld.has(id)).toBe(false)
    expect(e.hangul).toMatch(/\p{Script=Hangul}/u)
    expect(e.romanization.trim()).not.toBe('')
    expect(e.english.trim()).not.toBe('')
  })

  it('needs no search: all four are Quick phrases, and all but the card question are in Help', () => {
    const tasks = ['bathroom-where', 'card-ok', 'station-where', 'once-more']
    expect(tasks.filter((id) => quickPhrases.includes(id))).toEqual(tasks)
    expect(tasks.filter((id) => helpIds.includes(id))).toEqual(['bathroom-where', 'station-where', 'once-more'])
  })
})

it('never answers a safety search, or a withheld phrase’s own words, with a withheld phrase', () => {
  expect(withheld.size).toBeGreaterThan(0)
  const own = [...withheld].flatMap((id) => {
    const e = expressionById.get(id)!
    return [e.english, e.romanization, e.hangul]
  })
  for (const q of ['allergy', 'allergic', 'peanut', 'emergency', 'ambulance', 'medicine', 'dosage', ...own]) {
    expect(shownIds(findPhrases(q)).filter((id) => withheld.has(id)), q).toEqual([])
  }
})

describe('every required phrase without the path', () => {
  const coverage = JSON.parse(readFileSync('catalog/path/coverage.json', 'utf8')) as Coverage
  const required = [...new Set(coverage.outcomes.flatMap((o) => o.required))]
  // What each screen lists: the Phrasebook (all of it, or one Topic of it), Help, and the Start Here lessons.
  const phrasebook = shownIds(findPhrases(''))
  const byTopic = topics.flatMap((t) => shownIds(findPhrases('', { topic: t.id })))
  const startHere = lessons.flatMap((l) => [...l.examples.map((x) => x.term.id), ...l.groups.flatMap((g) => g.items.map((t) => t.id))])
  const direct = new Set([...phrasebook, ...byTopic, ...quickPhrases, ...helpIds, ...startHere])
  // Conversations are opened from Home and never locked either.
  const played = new Set(publicConversations.flatMap((c) => expressionsOf(c)))

  it('has a route through lookup, a Topic, Help, Start Here or a Conversation', () => {
    expect(required.length).toBeGreaterThan(100)
    // Start Here's own recordings are published, so its numbers and months are really on screen.
    expect(startHere).toEqual(expect.arrayContaining(['sino-11', 'month-6']))
    expect(required.filter((id) => !direct.has(id) && !played.has(id))).toEqual([])
    // The one line that is only in a Conversation, as catalog/path/coverage.md says. Another would be worth a look.
    expect(required.filter((id) => !direct.has(id))).toEqual(['price-12000-heard'])
  })
})
