import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { VOICES } from '../src/audio/voices.ts'
import { course } from '../src/foundations/course.ts'
import { drafts } from '../catalog/foundation-drafts.ts'

// The owner's decision is not a review. It names who accepted the risk and what the content is made of.
export type Decision = {
  owner: string; date: string; nativeReview: 'none'; text: 'AI-drafted'; audio: 'AI TTS'; scope: string
}
// Publication is separate: it pins the exact course text and Clips that were checked, so nothing changes unseen.
export type Publication = { revision: string }
type Recording = { path: string; hash: string }

// Ticket 04, December 20, 2026 (ADR 0006). No native speaker is available. Nobody has reviewed this Korean.
export const decision: Decision = {
  owner: 'Jakub (project owner)', date: '2026-12-20', nativeReview: 'none', text: 'AI-drafted', audio: 'AI TTS',
  scope: 'The 48 Start Here lines in catalog/foundation-drafts.ts, both Voices, Normal and Slow',
}
// Set only after `node scripts/foundation-audio.ts --verify` passes on all 192 staged Clips.
const publication: Publication | undefined = { revision: "0e642667b76e783d8817575d1fe415e57d6787ff48788548e99e201df7954f34" }

export function clipPaths(id: string) {
  return VOICES.flatMap(voice => [`audio/${voice}/${id}.mp3`, `audio/${voice}/${id}.slow.mp3`])
}

const expected = drafts.flatMap(t => clipPaths(t.id))
const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex')

export function recordings(): Recording[] {
  return expected.filter(path => existsSync('public/' + path)).map(path => {
    const bytes = readFileSync('public/' + path)
    if (bytes.length <= 1000) throw new Error('Empty or truncated Clip ' + path)
    return { path, hash: digest(bytes) }
  })
}

export function revision(files: Recording[]) {
  return digest(JSON.stringify([course(drafts), files]))
}

// public/ is copied wholesale by Vite. Fail closed even if someone stages just one unpublished MP3.
export function publishedTerms(files: Recording[], owner: Decision | undefined, published: Publication | undefined) {
  if (!published && files.length === 0) return []
  if (!owner?.owner.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(owner.date) || owner.nativeReview !== 'none'
    || owner.text !== 'AI-drafted' || owner.audio !== 'AI TTS'
    || files.length !== expected.length || files.some((f, i) => f.path !== expected[i])
    || published?.revision !== revision(files)) {
    throw new Error('Incomplete or unpublished Korean foundations. Check the Ticket 04 packet and ADR 0006.')
  }
  return drafts
}

export function publishedFoundations() {
  return publishedTerms(recordings(), decision, publication)
}

export function handoff() {
  const rows = [['Status', 'Lesson', 'Context', 'ID', 'Role', 'English', 'Hangul', 'Spoken', 'Romanization',
    'Female normal', 'Female slow', 'Male normal', 'Male slow', 'Text source', 'Audio source', 'Native review']]
  const lessons = course(drafts)
  for (const t of drafts) {
    const lesson = lessons.find(l => l.examples.some(e => e.term === t) || l.groups.some(g => g.items.includes(t)))!
    const context = lesson.examples.find(e => e.term === t)?.label ?? lesson.groups.find(g => g.items.includes(t))!.title
    rows.push(['AI draft · owner-accepted', lesson.title, context, t.id, t.heard ? 'Listen only' : 'Say / show',
      t.english, t.hangul, t.hangul, t.romanization, ...clipPaths(t.id).map(path => 'public/' + path),
      decision.text, decision.audio, 'None (owner decision ' + decision.date + ')'])
  }
  return rows.map(row => row.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(',')).join('\n') + '\n'
}
