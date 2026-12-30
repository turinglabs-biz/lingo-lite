import { describe, expect, it } from 'vitest'
import { KNOWN_LEGACY, MANUAL_SCHEMA, protectedDestination } from './manifest.ts'
import { resetTables } from './reset.ts'

describe('fixture reset inventory', () => {
  it('clears manual learning and Focus in every protected destination, including the archived copy', () => {
    const learning = Object.keys(MANUAL_SCHEMA).filter((table) => table !== 'settings')
    for (const source of [...KNOWN_LEGACY, 'lingo-lite.pack.no-longer-listed']) {
      expect(resetTables(protectedDestination(source))).toEqual(learning)
    }
    expect(learning).toContain('focus')
  })

  it('covers saved Path work and all shared practice projections', () => {
    expect(resetTables('lingo-lite-loop.no-longer-listed')).toEqual(['runs', 'responses', 'finishes', 'introductions', 'cards'])
    expect(resetTables('lingo-lite-loop')).toEqual(['days', 'counted', 'state', 'journal', 'awards'])
  })

  it('excludes the launch journal, legacy fences and ordinary preview databases', () => {
    for (const name of [
      ...KNOWN_LEGACY,
      'lingo-lite.pack.no-longer-listed',
      'lingo-lite-r12-transition',
      'lingo-lite-preview-loop',
      'lingo-lite-preview-loop.ko',
      'lingo-lite-preview.pack.lab',
    ]) expect(resetTables(name)).toBeUndefined()
  })
})
