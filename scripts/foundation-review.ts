import { createHash } from 'node:crypto'
import { existsSync, readFileSync } from 'node:fs'
import { VOICES } from '../src/audio/voices.ts'
import { course } from '../src/foundations/course.ts'
import { drafts } from '../catalog/foundation-drafts.ts'

type Review = { reviewer: string; date: string; revision: string }
type Recording = { path: string; hash: string }

// One native sign-off covers this packet's wording, context, romanization and both speeds in both voices.
const review: Review | undefined = undefined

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

// public/ is copied wholesale by Vite. Fail closed even if someone stages just one unreviewed MP3.
export function approvedTerms(files: Recording[], approval: Review | undefined) {
  if (!approval && files.length === 0) return []
  if (!approval?.reviewer.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(approval.date)
    || files.length !== expected.length || files.some((f, i) => f.path !== expected[i])
    || approval.revision !== revision(files)) {
    throw new Error('Incomplete or unreviewed Korean foundations. Check the Ticket 04 review packet.')
  }
  return drafts
}

export function publishedFoundations() {
  return approvedTerms(recordings(), review)
}

export function handoff() {
  const rows = [['Status', 'Lesson', 'Context', 'ID', 'Role', 'English', 'Hangul', 'Spoken', 'Romanization',
    'Female normal', 'Female slow', 'Male normal', 'Male slow', 'Native reviewer', 'Date', 'Corrections', 'Audio review']]
  const lessons = course(drafts)
  for (const t of drafts) {
    const lesson = lessons.find(l => l.examples.some(e => e.term === t) || l.groups.some(g => g.items.includes(t)))!
    const context = lesson.examples.find(e => e.term === t)?.label ?? lesson.groups.find(g => g.items.includes(t))!.title
    rows.push(['Draft / missing audio', lesson.title, context, t.id, t.heard ? 'Listen only' : 'Say / show',
      t.english, t.hangul, t.hangul, t.romanization, ...clipPaths(t.id).map(path => 'public/' + path), '', '', '', ''])
  }
  return rows.map(row => row.map(cell => '"' + cell.replaceAll('"', '""') + '"').join(',')).join('\n') + '\n'
}
