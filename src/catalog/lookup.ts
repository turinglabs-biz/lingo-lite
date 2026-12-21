import { activePack } from '../packs/active.ts'

// Pack-owned lookup data for Korean: extra English search words and the show cards that carry a destination. Neither
// changes an Expression or its Progress; an alias only helps a search find the Expression it names.

/** Words a traveller may search with that the English gloss doesn't contain, per Expression id. */
export const aliases: Record<string, string[]> = {
  // Quick Phrases (Ticket 09): how a traveller may describe the core phrases. Situation words such as hotel, taxi and
  // pharmacy are kept for that situation's own phrases, so a search for one doesn't pull in the rest.
  hello: ['hi', 'good morning', 'good afternoon', 'good evening', 'greeting'],
  'thank-you': ['thanks', 'grateful'],
  sorry: ['apologise', 'apologize', 'my fault', 'my mistake'],
  'excuse-me-attention': ['waiter', 'server', 'staff', 'get attention', 'call someone over'],
  'excuse-me-passing': ['coming through', 'squeeze past', 'get past'],
  'goodbye-staying': ['bye', 'see you'],
  'goodbye-leaving': ['bye', 'see you'],
  pardon: ['what did you say', 'huh', 'didn’t catch'],
  'slowly-please': ['slow down', 'slower', 'too fast'],
  'i-dont-understand': ['confused', 'not understand', 'don’t get it'],
  'write-it-please': ['write down', 'write it down', 'note it down'],
  'dont-speak-korean': ['don’t speak korean', 'no korean'],
  'just-a-moment': ['wait', 'one moment', 'hold on', 'one second'],
  yes: ['yeah', 'agree'],
  no: ['nope'],
  'its-okay': ['no thanks', 'no thank you', 'i’m fine', 'decline', 'not needed'],
  'here-you-are': ['here it is', 'take this', 'hand over'],
  'what-is-this': ['what is that'],
  'how-much': ['price', 'cost', 'how much is it'],
  'card-ok': ['credit card', 'debit card', 'pay by card', 'card payment', 'contactless'],
  'pay-cash': ['cash', 'pay in cash'],
  'bag-please': ['shopping bag', 'carrier bag', 'plastic bag'],
  'no-bag': ['don’t need a bag'],
  'bill-please': ['check please', 'pay the bill'],
  'one-person': ['table for one', 'just me', 'alone'],
  'two-people': ['table for two', 'two of us'],
  'not-spicy': ['mild'],
  'no-meat': ['vegetarian', 'meat free'],
  'wifi-password': ['wifi', 'internet'],
  'bathroom-where': ['restroom', 'toilet', 'washroom', 'loo', 'wc', 'lavatory'],
  'how-do-i-get-here': ['directions', 'map', 'how to get', 'way to'],
  'station-where': ['metro station', 'subway station', 'nearest station'],
  'which-exit': ['way out', 'exit number'],
  'atm-where': ['cash machine', 'cashpoint', 'withdraw'],
  'im-lost': ['lost my way', 'directions', 'where am i'],
  left: ['turn left'],
  right: ['turn right'],
  'go-straight': ['straight ahead'],
  subway: ['metro', 'underground', 'tube'],
  'which-line': ['train line', 'metro line', 'subway line'],
  'train-station': ['railway', 'rail station'],
  'where-transfer': ['change trains', 'change lines'],
  'getting-off': ['get off', 'my stop'],
  airport: ['flight', 'plane'],
  'what-time-open': ['opening hours', 'opening time'],
  'what-time-close': ['closing time'],
  hospital: ['clinic'],
  'lost-phone': ['mobile', 'cell phone'],
  'lost-wallet': ['purse'],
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
  'once-more': ['repeat', 'say again', 'again please', 'one more time'],
}

// A downloaded pack owns its aliases (src/packs/types.ts); Korean's never apply to it.
const pack = activePack()?.content
const packAliases = new Map(pack?.expressions.map((e) => [e.id, e.aliases ?? []]))

export const aliasesOf = (id: string) => (pack ? (packAliases.get(id) ?? []) : (aliases[id] ?? []))

/** Show cards that show the traveller's own address under the phrase, for handing the phone to a driver. */
export const addressCards = new Set(pack ? [] : ['to-this-address'])
