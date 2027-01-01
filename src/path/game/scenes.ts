import { activePack } from '../../packs/active.ts'
import { PATH } from '../lesson.ts'

// Where each lesson happens. The drawings are in Scene.tsx and bundled with the app, so they are there offline.

/** `hanok` is a Korean street. Every other place has nothing in it that belongs to one country. */
export type SceneId = 'hanok' | 'market' | 'clock' | 'cafe' | 'shop' | 'subway' | 'taxi' | 'hotel' | 'pharmacy' | 'journey'

export const PLACE: Record<SceneId, string> = {
  hanok: 'Old town', market: 'Market', clock: 'Clock square', cafe: 'Café', shop: 'Shop', subway: 'Subway',
  taxi: 'Taxi', hotel: 'Hotel', pharmacy: 'Pharmacy', journey: 'On the way',
}

const KOREAN: Record<string, SceneId> = {
  'greet-and-ask': 'hanok', 'ask-again': 'hanok', 'sorry-and-goodbye': 'hanok',
  'numbers-1-to-3': 'market', 'numbers-4-to-6': 'market', 'numbers-7-to-9': 'market', 'bigger-numbers': 'market',
  'count-money': 'market', 'people-and-hours': 'market', 'numbers-checkpoint': 'market',
  'relative-days': 'clock', weekends: 'clock', 'opening-times': 'clock', months: 'clock', 'booking-dates': 'clock',
  'useful-sentences': 'hanok',
  'order-one': 'cafe', 'here-or-to-go': 'cafe',
  'shop-price': 'shop', 'cash-only': 'shop',
  directions: 'subway', 'find-the-station': 'subway',
  'taxi-destination': 'taxi', 'taxi-time-and-stop': 'taxi',
  'hotel-reservation': 'hotel', 'hotel-room': 'hotel', 'hotel-checkout': 'hotel',
  'pharmacy-symptom': 'pharmacy', 'pharmacy-since-when': 'pharmacy',
}

/** Another language names its own places. What it doesn't name is a neutral trip, never Korea. */
export function sceneOf(lessonId: string): SceneId {
  if (!activePack()) return KOREAN[lessonId] ?? 'journey'
  const scene = PATH.find((l) => l.id === lessonId)?.scene
  return scene && scene in PLACE && scene !== 'hanok' ? scene : 'journey'
}

/** What the board turns to at a finish, and how it is read. A language without its own praise gets it in English. */
export function praise(): { text: string; lang?: string; meaning?: string } {
  const pack = activePack()
  if (!pack) return { text: '잘했어요!', lang: 'ko', meaning: 'jal-hae-sseo-yo, well done' }
  const own = pack.content.praise
  return own ? { text: own.text, lang: pack.content.lang, meaning: own.meaning } : { text: 'Well done' }
}
