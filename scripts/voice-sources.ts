import type { Voice } from '../src/audio/voices.ts'

/** The two Voices picked in the voice test (ticket 01). Shared by the Catalog and Start Here generators. */
export const VOICE_SOURCES: Record<Voice, { model: string; voice: string }> = {
  female: { model: 'minimax/speech-2.8-turbo', voice: 'Korean_CalmLady' },
  male: { model: 'minimax/speech-2.8-turbo', voice: 'Korean_CalmGentleman' },
}
export const SLOW_TEMPO = 0.75
export const SPEECH_ENDPOINT = 'https://openrouter.ai/api/v1/audio/speech'
