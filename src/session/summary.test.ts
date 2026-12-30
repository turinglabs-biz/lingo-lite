import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { SessionSummary } from './SessionSummary.tsx'

const data = { answers: 4, correct: 3, xp: 9, newlyLearned: ['hello'], streak: 2 }
const summary = (rewards: boolean) => renderToStaticMarkup(createElement(SessionSummary, { data, rewards, onDone: () => {} }))
const tiles = (html: string) => [...html.matchAll(/<b>([^<]*)<\/b><span>([^<]*)<\/span>/g)].map(([, value, label]) => `${value} ${label}`)

describe('the summary of a manual activity', () => {
  it('shows XP and the day streak where the activity earns them, as the live app does', () => {
    expect(tiles(summary(true))).toEqual(['75% accuracy', '+9 XP', '2 day streak'])
  })

  it('shows only what was done where it earns neither', () => {
    const html = summary(false)
    expect(tiles(html)).toEqual(['75% accuracy'])
    expect(html).not.toMatch(/XP|streak/)
    expect(html).toContain('Newly Learned')
  })
})
