// Pack-owned lookup data for Korean: extra English search words and the show cards that carry a destination. Neither
// changes an Expression or its Progress; an alias only helps a search find the Expression it names.

/** Words a traveller may search with that the English gloss doesn't contain, per Expression id. */
export const aliases: Record<string, string[]> = {
  'to-this-address': ['taxi', 'destination', 'take me to', 'driver'],
  'stop-here': ['taxi', 'drop me off', 'pull over', 'let me out'],
  'how-long': ['taxi', 'eta', 'how many minutes'],
  // Hotel: search drops hyphens, so "check in" and "check out" need saying as two words too.
  'have-reservation': ['hotel', 'booking', 'booked', 'front desk', 'check in'],
  'check-in': ['hotel', 'check in', 'front desk', 'arrive'],
  'checkout-time': ['hotel', 'check out', 'checkout time', 'leave'],
  'check-out': ['hotel', 'check out'],
  'keep-luggage': ['hotel', 'bags', 'baggage', 'suitcase', 'left luggage', 'luggage storage'],
  // Pharmacy: communication only. No alias names an allergy, emergency or medicine Expression (src/foundations/safety.ts).
  'pharmacy-where': ['chemist', 'drugstore', 'drug store'],
  'help-me-please': ['pharmacy', 'assistance', 'assist'],
  headache: ['pharmacy', 'symptom', 'head hurts', 'my head'],
  'stomach-ache': ['pharmacy', 'symptom', 'stomachache', 'tummy', 'stomach hurts'],
  fever: ['pharmacy', 'symptom', 'temperature'],
  'it-hurts': ['pharmacy', 'symptom', 'pain', 'unwell'],
  'once-more': ['repeat', 'say again', 'again please'],
}

export const aliasesOf = (id: string) => aliases[id] ?? []

/** Show cards that show the traveller's own address under the phrase, for handing the phone to a driver. */
export const addressCards = new Set(['to-this-address'])
