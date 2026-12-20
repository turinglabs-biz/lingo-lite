// Pack-owned lookup data for Korean: extra English search words and the show cards that carry a destination. Neither
// changes an Expression or its Progress; an alias only helps a search find the Expression it names.

/** Words a traveller may search with that the English gloss doesn't contain, per Expression id. */
export const aliases: Record<string, string[]> = {
  'to-this-address': ['taxi', 'destination', 'take me to', 'driver'],
  'stop-here': ['taxi', 'drop me off', 'pull over', 'let me out'],
  'how-long': ['taxi', 'eta', 'how many minutes'],
}

export const aliasesOf = (id: string) => aliases[id] ?? []

/** Show cards that show the traveller's own address under the phrase, for handing the phone to a driver. */
export const addressCards = new Set(['to-this-address'])
