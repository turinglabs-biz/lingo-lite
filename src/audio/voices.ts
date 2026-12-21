import { activePack } from '../packs/active.ts'

/** The two Voices used for every Clip. Ids match the folders under public/audio/ (and under each pack's audio/). */
export const VOICES = ['female', 'male'] as const
export type Voice = (typeof VOICES)[number]

export type Speed = 'normal' | 'slow'

/** Normal playback picks a random Voice; Slow replays the Voice just heard (or picks one if none yet). */
export function pickVoice(speed: Speed, lastHeard: Voice | undefined, random = Math.random): Voice {
  if (speed === 'slow' && lastHeard) return lastHeard
  return VOICES[Math.floor(random() * VOICES.length)]
}

/**
 * Where a Clip is. Korean's are installed with the app. A downloaded pack's are in its own versioned folder, served
 * from its cache offline (public/pack-sw.js).
 */
export function clipUrl(expressionId: string, voice: Voice, speed: Speed): string {
  const base = import.meta.env.BASE_URL
  const slow = speed === 'slow' ? '.slow' : ''
  const pack = activePack()?.content
  if (pack) return `${base}packs/${pack.id}/${pack.version}/audio/${voice}/${expressionId}${slow}.${pack.clipExtension}`
  return `${base}audio/${voice}/${expressionId}${slow}.mp3`
}
