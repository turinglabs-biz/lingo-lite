import { illustrationSiblings, illustrationSvg } from '../../catalog/illustrations.ts'
import { expressionById, type Expression } from '../catalog/index.ts'
import { koreanSurfaced, learnable, learnCatalog } from '../catalog/inventory.ts'
import type { Direction } from '../domain/types.ts'
import type { Term } from '../foundations/course.ts'
import { activePack } from '../packs/active.ts'
import type { SceneId } from './game/scenes.ts'
import { koreanEdition, koreanPath } from './korean.ts'

// A path lesson as data (R01C, R09) and how one check is presented. scripts/lesson-map.ts and scripts/path-check.ts check
// `present`, which shares its rules (`cues`, labels) with the lesson screen, so what is checked is what is shown.

export type Kind = 'recognition' | 'listening' | 'recall' | 'context'
export type Mode = 'sound' | 'silent'
/** `text`: answers written for this check, such as an amount or what to do next. */
export type OptionsAs = 'korean' | 'english' | 'purpose' | 'text'
export type Slot = {
  kind: Kind
  target: string
  options: OptionsAs
  /** Approved spare wrong options. Only the first lesson lists them. */
  pool?: string[]
  /** What the other person says first, when the answer is a Reply to it: played, or written in the silent form. */
  cue?: string
}
export type Check = {
  slot: string
  scene: string
  ask: string
  /** Expression ids. For `text`, the target's id stands for `right` and the others are the wrong answers themselves. */
  options: string[]
  right?: string
}
export type LessonMap = {
  id: string
  title: string
  /** Where it happens, for its drawing. Only a downloaded language sets it: Korean's are in game/scenes.ts. */
  scene?: SceneId
  publishedCommit: string
  equalDifficulty: string
  teach: { expressionId: string; publishedLabel?: string; why: string }[]
  /** Asked here for the first time, made only of parts taught before. Not a new phrase. */
  builds?: string[]
  /** Why an answer taught in an earlier lesson, or built, is right. */
  reasons?: Record<string, string>
  purposes: Record<string, string>
  labels: Record<'play' | 'playSlow' | 'korean' | 'english' | 'purpose', string>
  slots: Record<string, Slot>
  forms: { id: string; checks: Check[] }[]
}

export const firstLesson = koreanPath[0]

/** This language's path in order. */
export const PATH: readonly LessonMap[] = activePack()?.content.path ?? koreanPath

const pack = activePack()?.content
/** Which whole published path this is. Missing while it isn't whole, whatever has been passed. */
export const EDITION: string | undefined = pack ? pack.edition : koreanEdition

/** The map a run was planned from. A lesson that is no longer published has none. */
export const lessonMap = (id: string): LessonMap | undefined => PATH.find((l) => l.id === id)

// Illustrations follow the Korean Catalog by id, so in another language a shared id has none (Illustration.tsx).
const korean = !activePack()
export const drawn = (id: string) => korean && !!illustrationSvg(id)
/** Phrases with the same Illustration. They mean the same, so one is never a wrong option for another. */
export const siblings = (id: string): readonly string[] => (korean ? illustrationSiblings(id) : [])

declare const __FOUNDATION_TERMS__: Term[]
/** Start Here's own numbers, weekdays, months and dates. They are Korean, and not in the Catalog. */
const startHere = new Map<string, Expression>(
  (korean && typeof __FOUNDATION_TERMS__ !== 'undefined' ? __FOUNDATION_TERMS__ : []).map((t) => [t.id, { ...t, topic: /^(sino|native|twenty)-/.test(t.id) ? 'numbers' : 'time', tier: 3 }]),
)

/**
 * Everything a lesson may show: published content in any role, with withheld phrases excluded.
 */
export const showable: ReadonlySet<string> = korean ? new Set([...koreanSurfaced, ...startHere.keys()]) : learnable

export function expression(id: string): Expression {
  const e = expressionById.get(id) ?? startHere.get(id)
  if (!e) throw new Error(`Unknown Expression ${id}`)
  return e
}

/** Korean path teaching extends the review inventory without changing the course on other surfaces. */
export const reviewCatalog: readonly Expression[] = korean ? [
  ...learnCatalog,
  ...[...new Set(koreanPath.flatMap((map) => map.teach.map((t) => t.expressionId)))]
    .filter((id) => !learnable.has(id) && showable.has(id))
    .map(expression),
] : learnCatalog

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, k: string) => values[k] ?? '')

/** Reviews belong to no lesson, so they have no map: only purposes and reasons need one. */
export const optionLabel = (map: LessonMap | undefined, q: Pick<Question, 'optionsAs' | 'target' | 'right'>, id: string) =>
  q.optionsAs === 'text' ? (id === q.target ? (q.right ?? '') : id)
  : fill((map ?? firstLesson).labels[q.optionsAs], { ...expression(id), purpose: map?.purposes[id] ?? '' } as unknown as Record<string, string>)

export const whyOf = (map: LessonMap | undefined, id: string) => map?.teach.find((t) => t.expressionId === id)?.why ?? map?.reasons?.[id] ?? ''

/** What a question needs to be shown. A saved challenge has this shape (plan.ts). */
export interface Question {
  kind: Kind | 'review'
  target: string
  scene: string
  ask: string
  optionsAs: OptionsAs
  /** Expression ids, in the order shown. For `text`, see Check. */
  options: string[]
  right?: string
  cue?: string
  /** The skill a scored check is for, so another form's check can stand in for it. A review has none. */
  slot?: string
  /** What a review asks for. Reviews saved before R07 have none and are Speak. */
  direction?: Direction
  /** The learner says how it went, after the answer is shown. It only schedules (plan.ts). */
  selfRated?: true
}

export const asQuestion = (map: LessonMap, check: Check): Question => {
  const { kind, target, options, cue } = map.slots[check.slot]
  return {
    kind, target, scene: check.scene, ask: check.ask, optionsAs: options, options: check.options, slot: check.slot,
    ...(check.right ? { right: check.right } : {}), ...(cue ? { cue } : {}),
  }
}

/** The phrases a question shows or plays. All of them must be allowed. */
export const phrasesIn = (q: Pick<Question, 'target' | 'options' | 'optionsAs' | 'cue'>) =>
  [q.target, ...(q.optionsAs === 'text' ? [] : q.options), ...(q.cue ? [q.cue] : [])]

/** Whether a question is asked with a recording, so without sound it has to be written instead. */
export const isListening = (q: Pick<Question, 'kind' | 'direction' | 'cue'>) => q.kind === 'listening' || q.direction === 'listen' || !!q.cue

/** How a question is asked in one mode. The lesson screen follows this. */
export function cues(q: Question, mode: Mode) {
  const played = isListening(q) && mode === 'sound'
  return {
    played,
    // A line to answer, and options in English, need the Korean as their cue: played, or written in the silent form.
    written: (!!q.cue || q.optionsAs !== 'korean') && !played,
    /** The phrase that is played or written. */
    given: q.cue ?? q.target,
    thinkFirst: q.kind === 'recall' || (q.kind === 'review' && (q.direction ?? 'speak') === 'speak'),
    pictured: q.direction === 'see',
  }
}

/** One check as a learner meets it in one mode: what is shown and announced before and after answering. */
export function present(map: LessonMap, check: Check, mode: Mode) {
  const slot = map.slots[check.slot]
  const target = expression(slot.target)
  const q = asQuestion(map, check)
  const { played, written, given, thinkFirst } = cues(q, mode)
  return {
    ...slot,
    prompt: [check.scene, check.ask].join(' '),
    written: written ? optionLabel(map, { ...q, optionsAs: 'korean' }, given) : '',
    controls: played ? [map.labels.play, map.labels.playSlow] : [],
    options: check.options.map((id) => optionLabel(map, q, id)),
    thinkFirst,
    /** Feedback shows the target only. Translating a wrong pick could give away a later answer. */
    feedback: [target.english, target.romanization, target.hangul, whyOf(map, target.id)].join(' '),
    /** Scheduling evidence the check could supply once its Direction is eligible (spec evidence table). */
    evidence: thinkFirst ? 'Speak' : played && slot.kind === 'listening' ? 'Listen' : 'none',
  }
}
