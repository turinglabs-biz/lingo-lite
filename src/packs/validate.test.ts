import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { essentials } from '../../catalog/conversations.ts'
import { labClip, labContent, labFiles, labManifest } from '../../scripts/lab-pack.ts'
import { expressionById } from '../catalog/index.ts'
import { REPAIR_IDS, validatePack } from './validate.ts'
import type { PackContent } from './types.ts'

const copy = (): PackContent => structuredClone(labContent)

describe('the Lab test pack', () => {
  it('passes the pack checks', () => {
    expect(validatePack(labContent, labManifest())).toEqual([])
  })

  it('reuses Korean local ids and a Korean Conversation id, with its own text and its own Clips', () => {
    const shared = labContent.expressions.filter((e) => expressionById.has(e.id))
    expect(shared.length).toBeGreaterThanOrEqual(15)
    for (const e of shared) {
      const korean = expressionById.get(e.id)!
      expect(e.text).not.toBe(korean.hangul)
      expect(e.pronunciation).not.toBe(korean.romanization)
    }
    expect(essentials.map((c) => c.id)).toContain(labContent.conversations[0].id)
    // The Korean hello Clip and the Lab one are different recordings.
    const koreanHello = readFileSync('public/audio/female/hello.mp3')
    expect(labFiles().get('audio/female/hello.wav')!.equals(koreanHello)).toBe(false)
  })

  it('has a distinct deterministic Clip per Expression and Voice, and a longer Slow Clip at the same pitch', () => {
    expect(labClip('hello', 'female', false).equals(labClip('hello', 'female', false))).toBe(true)
    expect(labClip('hello', 'female', false).equals(labClip('hello', 'male', false))).toBe(false)
    expect(labClip('hello', 'female', false).equals(labClip('thank-you', 'female', false))).toBe(false)
    const normal = labClip('hello', 'female', false)
    const slow = labClip('hello', 'female', true)
    expect(slow.length - 44).toBe(Math.round(((normal.length - 44) / 2) / 0.75) * 2)
  })

  it('says the three Repairs its own way', () => {
    for (const id of REPAIR_IDS) expect(labContent.expressions.find((e) => e.id === id)?.heard).toBeUndefined()
  })
})

describe('pack checks', () => {
  it('reject a pack missing a Slow Clip', () => {
    const manifest = labManifest()
    manifest.files = manifest.files.filter((f) => f.path !== 'audio/male/hello.slow.wav')
    expect(validatePack(labContent, manifest)).toEqual(['hello: missing Clip audio/male/hello.slow.wav'])
  })

  it('reject content for another version or pack', () => {
    const manifest = { ...labManifest(), version: '2' }
    expect(validatePack(labContent, manifest)).toContain('content is version 1, not 2')
  })

  it('reject a pack without its own Repair phrases', () => {
    const content = copy()
    content.expressions = content.expressions.filter((e) => e.id !== 'slowly-please')
    const problems = validatePack(content, labManifest(labFiles(content), content))
    expect(problems).toContain('Repair: unknown Expression slowly-please')
  })

  it('reject a pack lesson that opens Korean-only material, says a Heard line or names a missing Expression', () => {
    const content = copy()
    content.lessons = [{
      id: 'numbers', title: 'Count', goal: 'Count.', prompt: 'Say it.',
      examples: ['hello', 'thank-you', 'sorry', 'yes', 'where-to-heard'].map((id) => ({ label: id, id })),
      groups: [{ title: 'More', hint: 'More.', ids: ['missing-one'] }],
      listen: 'where-to-heard', say: 'where-to-heard',
    }]
    const problems = validatePack(content, labManifest(labFiles(content), content))
    expect(problems).toContain('lesson numbers: that id opens Korean-only material')
    expect(problems).toContain('lesson numbers: unknown Expression missing-one')
    expect(problems).toContain('lesson numbers: the say check where-to-heard is a Heard Expression')
  })

  it('accept a pack Expression without a pronunciation aid, but not an empty one', () => {
    const content = copy()
    delete content.expressions[0].pronunciation
    content.expressions[1].pronunciation = ' '
    const problems = validatePack(content, labManifest(labFiles(content), content))
    expect(problems).toEqual(['thank-you: an empty pronunciation aid (leave it out instead)'])
  })

  it('reject a Heard Expression as something to say, and a dangling Conversation reference', () => {
    const content = copy()
    content.quickPhrases.push('where-to-heard')
    const turn = content.conversations[0].turns['where-to']
    if (turn.kind === 'line') turn.expressionId = 'missing-heard'
    const problems = validatePack(content, labManifest(labFiles(content), content))
    expect(problems).toContain('Quick Phrases: where-to-heard is a Heard Expression, which the learner never says')
    expect(problems).toContain('ko-take-taxi/where-to: unknown Expression missing-heard')
  })
})
