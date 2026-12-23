// Where the board's language takes you: the place, its name as it is written there, its flag and its time. The board is
// language-neutral; everything specific to Korean on it comes from here and from the Catalog. Only languages the app
// teaches have an entry.

export interface Destination {
  place: string
  native: string
  /** Language of `native`. */
  lang: string
  /** Picks the flag's drawing in welcome.css. */
  flag: string
  flagName: string
  timeZone: string
}

export const SEOUL: Destination = {
  place: 'Seoul',
  native: '서울',
  lang: 'ko',
  flag: 'kr',
  flagName: 'Flag of South Korea',
  timeZone: 'Asia/Seoul',
}

/** The time there now, as HH:MM on a 24-hour clock (00:00 at midnight). */
export function localTime(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone }).format(now)
}
