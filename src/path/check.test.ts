import { describe, expect, it } from 'vitest'
import { labContent, labManifest, packFiles } from '../../scripts/lab-pack.ts'
import { mockContent } from '../../scripts/mock-pack.ts'
import { validatePack } from '../packs/validate.ts'
import type { PackContent } from '../packs/types.ts'
import { checkPath } from './check.ts'

const manifestOf = (content: PackContent) => labManifest(packFiles(content), content)
const lab = labContent.path!
const mock = mockContent.path!
const scenes = (content: PackContent) => content.path!.flatMap((l) => l.forms.flatMap((f) => f.checks.map((c) => c.scene)))

describe('the two private packs', () => {
  it.each([labContent, mockContent])('$id passes the pack and lesson checks', (content) => {
    expect(validatePack(content, manifestOf(content))).toEqual([])
    expect(checkPath(content)).toEqual([])
  })

  it.each([labContent, mockContent])('$id has a different scene for every check', (content) => {
    expect(new Set(scenes(content)).size).toBe(scenes(content).length)
  })

  it('have their own lesson ids, order and first phrases', () => {
    expect(lab.map((l) => l.id)).toEqual(['lab-courtesy', 'lab-ride'])
    expect(mock.map((l) => l.id)).toEqual(['mock-paying', 'mock-greeting'])
    expect(mock[0].teach[0].expressionId).not.toBe(lab[0].teach[0].expressionId)
    expect(lab[0].forms.map((f) => f.checks.length)).toEqual([8, 8, 8])
  })

  it('collide on local ids with different text', () => {
    const shared = mockContent.expressions.flatMap((m) => {
      const l = labContent.expressions.find((e) => e.id === m.id)
      return l ? [[l, m]] : []
    })
    expect(shared.length).toBeGreaterThanOrEqual(10)
    for (const [l, m] of shared) {
      expect(m.text).not.toBe(l.text)
      expect(m.pronunciation).not.toBe(l.pronunciation)
    }
  })

  it('give Mock no audio file at all', () => {
    expect(manifestOf(mockContent).files.map((f) => f.path)).toEqual(['content.json'])
  })
})

/** The problems after breaking a copy of the Lab pack. */
function broken(change: (content: PackContent) => void) {
  const content = structuredClone(labContent)
  change(content)
  return checkPath(content)
}
const first = (c: PackContent) => c.path![0]
const check = (c: PackContent, i = 0) => first(c).forms[0].checks[i]

describe('lesson checks', () => {
  it('accept a pack without lessons', () => {
    expect(broken((c) => { delete c.path; delete c.edition })).toEqual([])
  })

  it('reject a duplicate lesson id', () => {
    expect(broken((c) => (c.path![1].id = 'lab-courtesy'))).toContain('lab-courtesy: duplicate lesson id')
  })

  it('reject the reserved lesson id', () => {
    expect(broken((c) => (first(c).id = 'recall'))).toContain('recall: this lesson id is reserved')
  })

  it.each([0, 2])('reject a lesson with %i forms', (n) => {
    expect(broken((c) => first(c).forms.splice(n))).toEqual(['lab-courtesy: needs at least 3 forms'])
  })

  it('reject a duplicate form id', () => {
    expect(broken((c) => (first(c).forms[1].id = 'primary'))).toEqual(['lab-courtesy/primary: duplicate form id'])
  })

  it('reject a form with too few or too many checks', () => {
    expect(broken((c) => first(c).forms[0].checks.splice(5))).toContain('lab-courtesy/primary: 5 checks, not 6 to 10')
    expect(broken((c) => first(c).forms[0].checks.push(check(c), check(c), check(c)))).toEqual(['lab-courtesy/primary: 11 checks, not 6 to 10'])
  })

  it('reject forms with different slots', () => {
    expect(broken((c) => first(c).forms[1].checks.pop())).toEqual(['lab-courtesy/retest-1: does not use the same slots as primary'])
  })

  it('reject an unknown slot', () => {
    expect(broken((c) => (check(c, 2).slot = 'toString'))).toContain('lab-courtesy/primary/3: unknown slot toString')
  })

  it('reject options that are not four different known Expressions with the target', () => {
    const at = 'lab-courtesy/primary/1'
    expect(broken((c) => check(c).options.pop())).toContain(`${at}: needs 4 different options`)
    expect(broken((c) => (check(c).options[1] = check(c).options[2]))).toEqual([`${at}: needs 4 different options`])
    expect(broken((c) => (check(c).options[0] = 'no'))).toContain(`${at}: the options leave out hello`)
    expect(broken((c) => (check(c).options[1] = 'missing'))).toContain(`${at}: unknown Expression missing`)
  })

  it('reject a target taught only later, and allow one taught earlier', () => {
    expect(broken((c) => (first(c).slots['use-hello'].target = 'stop-here'))).toContain('lab-courtesy/slot use-hello: stop-here is a target before it is taught')
    expect(broken((c) => (c.path![1].slots['use-stop'].target = 'hello'))).not.toContain('lab-ride/slot use-stop: hello is a target before it is taught')
  })

  it('reject more than three taught in a lesson', () => {
    expect(broken((c) => first(c).teach.push({ expressionId: 'yes', publishedLabel: 'Yes', why: 'Yes.' }))).toEqual(['lab-courtesy: teaches more than 3 Expressions'])
  })

  it('reject an Expression taught twice', () => {
    expect(broken((c) => (c.path![1].teach[2].expressionId = 'hello'))).toContain('lab-ride: hello is taught twice')
  })

  it('reject a Heard Expression as anything but listened for', () => {
    expect(broken((c) => (first(c).slots['listen-where'].kind = 'recall'))).toEqual(['lab-courtesy/slot listen-where: where-to-heard is a Heard Expression, which is only listened for'])
    expect(broken((c) => (first(c).slots['listen-where'].options = 'korean'))).toContain('lab-courtesy/primary/2: where-to-heard is a Heard Expression, which the learner never says')
  })

  it('reject a purpose option without a purpose', () => {
    expect(broken((c) => delete first(c).purposes.sorry)).toContain('lab-courtesy/primary/1: sorry has no purpose')
  })

  it('hold written answers to one right and three others (R09)', () => {
    const written = (right: string | undefined) => broken((c) => {
      const slot = first(c).slots['listen-where']
      slot.options = 'text'
      for (const form of first(c).forms) {
        for (const item of form.checks.filter((x) => x.slot === 'listen-where')) Object.assign(item, { options: [slot.target, 'One', 'Two', 'Three'], right })
      }
    })
    expect(written('Four')).toEqual([])
    for (const right of [undefined, ' ', 'Two']) expect(written(right)).toContain('lab-courtesy/primary/2: needs one written right answer and three others')
  })

  it('reject a line to answer that is not taught yet, or outside a situation (R09)', () => {
    expect(broken((c) => (first(c).slots['use-hello'].cue = 'stop-here'))).toContain('lab-courtesy/slot use-hello: stop-here is a cue before it is taught')
    expect(broken((c) => (first(c).slots['listen-where'].cue = 'hello'))).toContain('lab-courtesy/slot listen-where: only a Reply in a situation has a cue')
  })

  it('reject an empty scene, ask or title', () => {
    expect(broken((c) => (check(c).scene = ' '))).toEqual(['lab-courtesy/primary/1: missing scene'])
    expect(broken((c) => (check(c).ask = ''))).toEqual(['lab-courtesy/primary/1: missing ask'])
    expect(broken((c) => (first(c).title = ''))).toEqual(['lab-courtesy: missing title'])
  })
})
