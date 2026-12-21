import { VOICES } from '../audio/voices.ts'
import { validateConversation } from '../domain/conversation.ts'
import type { PackContent, PackManifest } from './types.ts'

/** What a Conversation offers under every Line (src/session/ConversationSession.tsx): each pack says them its own way. */
export const REPAIR_IDS = ['pardon', 'slowly-please', 'speak-english'] as const

/** The Clips an Expression needs: both Voices, both speeds. */
export const clipPaths = (id: string, ext: string) =>
  VOICES.flatMap((voice) => [`audio/${voice}/${id}.${ext}`, `audio/${voice}/${id}.slow.${ext}`])

/**
 * The checks a downloaded pack must pass before it is reported ready: its content matches its manifest, every id it
 * refers to exists, its Conversations are sound, and every Expression has both Voices at both speeds. Empty means valid.
 */
export function validatePack(content: PackContent, manifest: PackManifest): string[] {
  const problems: string[] = []
  if (content.id !== manifest.id) problems.push(`content is for pack ${content.id}, not ${manifest.id}`)
  if (content.version !== manifest.version) problems.push(`content is version ${content.version}, not ${manifest.version}`)
  const files = new Set(manifest.files.map((f) => f.path))
  if (!files.has('content.json')) problems.push('the manifest lists no content.json')
  const topics = new Set(content.topics.map((t) => t.id))
  const expressions = new Map<string, { heard?: boolean }>()
  for (const e of content.expressions) {
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.id)) problems.push(`${e.id}: id must be kebab-case`)
    if (expressions.has(e.id)) problems.push(`${e.id}: duplicate id`)
    expressions.set(e.id, e)
    if (!topics.has(e.topic)) problems.push(`${e.id}: unknown topic ${e.topic}`)
    for (const field of ['text', 'english'] as const) if (!e[field]?.trim()) problems.push(`${e.id}: missing ${field}`)
    if (e.pronunciation !== undefined && !e.pronunciation.trim()) problems.push(`${e.id}: an empty pronunciation aid (leave it out instead)`)
    for (const path of clipPaths(e.id, content.clipExtension)) if (!files.has(path)) problems.push(`${e.id}: missing Clip ${path}`)
  }
  const say = (id: string, where: string) => {
    if (!expressions.has(id)) problems.push(`${where}: unknown Expression ${id}`)
    else if (expressions.get(id)!.heard) problems.push(`${where}: ${id} is a Heard Expression, which the learner never says`)
  }
  say(content.greeting, 'greeting')
  for (const id of REPAIR_IDS) say(id, 'Repair')
  for (const id of content.quickPhrases) say(id, 'Quick Phrases')
  for (const s of content.help) for (const id of s.ids) say(id, `Help ${s.title}`)
  for (const s of content.situations) {
    for (const id of s.items) say(id, `situation ${s.id}`)
    for (const id of s.heard) if (!expressions.get(id)?.heard) problems.push(`situation ${s.id}: ${id} is not a Heard Expression`)
  }
  for (const c of content.conversations) {
    if (!c.essentials) problems.push(`${c.id}: a pack Conversation must be an Essentials Conversation`)
    problems.push(...validateConversation(c, expressions))
  }
  problems.push(...validateLessons(content, expressions))
  return problems
}

/** Lesson ids whose screens carry Korean-only material (number charts, weekday and date checks). */
const KOREAN_ONLY_LESSONS = new Set(['numbers', 'days', 'dates'])

function validateLessons(content: PackContent, expressions: Map<string, { heard?: boolean }>): string[] {
  const problems: string[] = []
  const seen = new Set<string>()
  const conversations = new Set(content.conversations.map((c) => c.id))
  for (const l of content.lessons ?? []) {
    const where = `lesson ${l.id}`
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(l.id)) problems.push(`${where}: id must be kebab-case`)
    if (seen.has(l.id)) problems.push(`${where}: duplicate id`)
    seen.add(l.id)
    if (KOREAN_ONLY_LESSONS.has(l.id)) problems.push(`${where}: that id opens Korean-only material`)
    for (const field of ['title', 'goal', 'prompt'] as const) if (!l[field]?.trim()) problems.push(`${where}: missing ${field}`)
    const ids = [...l.examples.map((e) => e.id), ...l.groups.flatMap((g) => g.ids), l.listen, l.say]
    for (const id of ids) if (!expressions.has(id)) problems.push(`${where}: unknown Expression ${id}`)
    if (expressions.get(l.say)?.heard) problems.push(`${where}: the say check ${l.say} is a Heard Expression`)
    if (!l.examples.some((e) => e.id === l.listen) || !l.examples.some((e) => e.id === l.say)) {
      problems.push(`${where}: both checks must be among its examples`)
    }
    // The say check offers four sayable examples (src/foundations/checks.ts).
    if (l.examples.filter((e) => expressions.has(e.id) && !expressions.get(e.id)!.heard).length < 4) {
      problems.push(`${where}: needs at least four examples the learner says`)
    }
    if (l.conversation && !conversations.has(l.conversation)) problems.push(`${where}: unknown Conversation ${l.conversation}`)
  }
  return problems
}
