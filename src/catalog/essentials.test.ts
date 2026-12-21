import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import { HelpDialog } from '../help/Help.tsx'
import { Phrasebook } from '../screens/Phrasebook.tsx'
import { clusters } from './clusters.ts'
import { core, helpSections, quickPhrases, situations } from './essentials.ts'
import { catalog, expressionById } from './index.ts'
import { aliases } from './lookup.ts'
import { clusterIds, findPhrases, phraseIds, shownIds } from './search.ts'
import { withheld } from './withheld.ts'

// The 96-ID Korean core of the spec (Korean core shortlist), by travel task. Six Health and safety IDs are withheld.
const spec96 = {
  courtesy: ['hello', 'thank-you', 'sorry', 'excuse-me-attention', 'excuse-me-passing', 'goodbye-staying', 'goodbye-leaving'],
  unstuck: ['yes', 'no', 'its-okay', 'give-me-please', 'dont-speak-korean', 'speak-english', 'pardon', 'i-dont-understand',
    'slowly-please', 'once-more', 'write-it-please', 'there-is', 'there-isnt', 'this-one', 'help-me-please', 'here-you-are'],
  pay: ['how-much', 'this-one-please', 'card-ok', 'receipt', 'bag-please', 'no-bag', 'pay-cash', 'cash-only-heard'],
  food: ['water-please', 'bill-please', 'one-person', 'two-people', 'menu-please', 'one-of-this', 'not-spicy', 'is-it-spicy',
    'english-menu', 'to-go', 'eat-here', 'no-meat', 'vegetarian-menu', 'wifi-password', 'hot-or-iced-heard', 'for-here-heard'],
  places: ['bathroom-where', 'where-is-it', 'left', 'right', 'go-straight', 'station-where', 'how-do-i-get-here', 'which-exit',
    'im-lost', 'exit', 'atm-where', 'go-straight-right-heard'],
  around: ['to-this-address', 'stop-here', 'subway', 'taxi', 'bus', 'airport', 'how-long', 'which-line', 'where-transfer', 'ticket',
    'train-station', 'getting-off', 'where-to-heard'],
  stay: ['have-reservation', 'check-in', 'check-out', 'checkout-time', 'keep-luggage', 'passport-heard', 'luggage-tag-heard',
    'room-heard', 'checkout-heard'],
  time: ['today', 'tomorrow', 'now', 'what-time-open', 'what-time-close'],
  health: ['help', 'pharmacy-where', 'hospital', 'allergy', 'peanut-allergy', 'call-ambulance', 'call-police', 'lost-phone',
    'lost-wallet', 'allergy-heard'],
}
const specIds = Object.values(spec96).flat()
const deferred = ['help', 'allergy', 'peanut-allergy', 'call-ambulance', 'call-police', 'allergy-heard']
// Reuse candidates from the essentials-first proposal, the owner-accepted basic pharmacy symptoms (Ticket 08), and the
// two non-core For here / To go variants that live only inside their cluster.
const added = ['just-a-moment', 'what-is-this', 'headache', 'stomach-ache', 'fever', 'it-hurts', 'for-here', 'take-away']
const heard = (id: string) => expressionById.get(id)?.heard === true
const english = (id: string) => expressionById.get(id)!.english

it('resolves the Korean core to the approved inventory, with say/show and Heard roles in their places', () => {
  expect(specIds).toHaveLength(96)
  expect(specIds.filter(heard)).toHaveLength(10)
  for (const id of deferred) expect(withheld.has(id), id).toBe(true)
  expect([...core].sort()).toEqual([...specIds.filter(id => !deferred.includes(id)), ...added].sort())
  for (const id of core) expect(expressionById.has(id), id).toBe(true)
  // Situations: say/show items are never Heard, and every Heard line sits in "You may hear" (or inside a cluster).
  for (const s of situations) {
    for (const id of s.items) if (expressionById.has(id)) expect(heard(id), `${s.id}: ${id}`).toBe(false)
    for (const id of s.heard) expect(heard(id), `${s.id}: ${id}`).toBe(true)
  }
  for (const c of clusters) {
    for (const f of c.forms) expect(heard(f.id), f.id).toBe(false)
    for (const id of c.heard) expect(heard(id), id).toBe(true)
  }
  // Basics come first: courtesy, then repair, then the travel situations.
  expect(situations.slice(0, 2).map(s => s.label)).toEqual(['Courtesy', 'Get unstuck'])
  expect(situations[1].items.slice(0, 3)).toEqual(['once-more', 'pardon', 'slowly-please'])
})

it('searches the core only: omitted and withheld Expressions are never hits, browsed or grouped', () => {
  const omitted = catalog.filter(e => !core.has(e.id))
  expect(omitted.length).toBeGreaterThan(200)
  // Browsing everything, each situation and each Topic shows only core Expressions.
  expect(shownIds(findPhrases('')).every(id => core.has(id))).toBe(true)
  for (const s of situations) for (const id of shownIds(findPhrases('', { situation: s.id }))) expect(core.has(id), id).toBe(true)
  // Searching an omitted Expression's own English, romanization or Hangul never returns it.
  for (const e of omitted) {
    for (const q of [e.english, e.romanization, e.hangul]) {
      expect(shownIds(findPhrases(q)), `${e.id}: ${q}`).not.toContain(e.id)
    }
  }
  for (const q of ['thank you', 'su-go-ha-se-yo', '1,000 won', 'busan', 'a month', 'gift', 'points card', 'instalment']) {
    for (const id of shownIds(findPhrases(q))) expect(core.has(id), `${q}: ${id}`).toBe(true)
  }
  // Duplicate thank-you variants are gone: one Thank you.
  expect(phraseIds(findPhrases('thank you')).filter(id => english(id).startsWith('Thank you'))).toEqual(['thank-you'])
  // Aliases only name core say/show Expressions (an alias never finds an omitted or withheld line on its own).
  for (const id of Object.keys(aliases)) expect(core.has(id) && !heard(id), id).toBe(true)
})

it('finds each core phrase once, with "This one, please" and "For here / To go" as single grouped results', () => {
  for (const q of ['this one', 'point', 'give me', '이거', 'i-geo', 'ju-se-yo']) {
    expect(clusterIds(findPhrases(q)), q).toContain('pay:this-one-please-group')
    for (const id of ['this-one', 'this-one-please', 'give-me-please']) expect(phraseIds(findPhrases(q)), q).not.toContain(id)
  }
  // No query shows a phrase twice, even one browsed under two situations.
  for (const q of ['today', 'help', 'please', 'where', 'card', 'o', 'a']) {
    const ids = shownIds(findPhrases(q))
    expect(new Set(ids).size, q).toBe(ids.length)
  }
  // Browse lists a phrase under each situation where it helps: today is both Time and Stay somewhere.
  const browse = findPhrases('')
  const under = (id: string) => browse.groups.filter(g => g.items.some(i => i.kind === 'phrase' && i.expression.id === id)).map(g => g.situation.id)
  expect(under('today')).toEqual(['stay', 'time'])
  expect(under('help-me-please')).toEqual(['unstuck', 'health'])
})

it('matches English, aliases, accents, Hangul and romanization, with a looser pronunciation pass', () => {
  const first = (q: string) => phraseIds(findPhrases(q))[0]
  for (const [q, id] of [
    ['restroom', 'bathroom-where'], ['toilet', 'bathroom-where'], ['THANKS', 'thank-you'], ['thänk you', 'thank-you'],
    ['credit card', 'card-ok'], ['slow down', 'slowly-please'], ['say again', 'once-more'], ['way out', 'which-exit'],
    ['화장실', 'bathroom-where'], ['감사 합니다', 'thank-you'], ['gam-sa-ham-ni-da', 'thank-you'], ['gamsahamnida', 'thank-you'],
    ['annyeong', 'hello'], ['no thanks', 'its-okay'], ['hold on', 'just-a-moment'], ['what is this', 'what-is-this'],
  ]) expect(first(q), q).toBe(id)
  // Spellings a traveller may hear or guess: only when nothing matches exactly.
  for (const [q, id] of [['kamsahamnida', 'thank-you'], ['annyonghaseyo', 'hello'], ['hwajangsil', 'bathroom-where']]) {
    expect(shownIds(findPhrases(q)), q).toContain(id)
  }
  expect(findPhrases('zzqx').groups).toEqual([])
})

it('ranks Heard Expressions below every say/show result and keeps them listen only', () => {
  const cash = findPhrases('cash')
  expect(phraseIds(cash)).toContain('pay-cash')
  expect(cash.heard.map(e => e.id)).toEqual(['cash-only-heard'])
  for (const g of cash.groups) expect(g.heard).toEqual([])
  const where = findPhrases('where')
  expect(where.heard.map(e => e.id)).toEqual(['where-to-heard'])
  expect(phraseIds(where).some(heard)).toBe(false)
  // In browse, Heard lines sit in their situation's "You may hear".
  expect(findPhrases('', { situation: 'stay' }).groups[0].heard.map(e => e.id))
    .toEqual(['passport-heard', 'luggage-tag-heard', 'room-heard', 'checkout-heard'])
  // A Heard Expression renders with no Show action and no Echo.
  const page = renderToStaticMarkup(createElement(Phrasebook, { topic: null, onTopicChange() {} }))
  for (const s of situations) for (const id of s.heard) {
    expect(page, id).toContain(expressionById.get(id)!.hangul)
    expect(page, id).not.toContain(`Show ${english(id).replace(/'/g, '&#x27;')} full screen`)
  }
  for (const row of page.match(/<li class="row heard">.*?<\/li>/g) ?? []) {
    expect(row).not.toMatch(/Echo|Show |Put in Focus|Ignore/)
    expect(row).toContain('aria-label="Play slowly"')
  }
})

it('pins 15–20 Quick Phrases with repair first and the urgent everyday tasks, above the situations', () => {
  expect(quickPhrases.length).toBeGreaterThanOrEqual(15)
  expect(quickPhrases.length).toBeLessThanOrEqual(20)
  expect(quickPhrases.slice(0, 2)).toEqual(['once-more', 'slowly-please'])
  for (const id of ['bathroom-where', 'card-ok', 'station-where', 'help-me-please']) expect(quickPhrases).toContain(id)
  for (const id of quickPhrases) expect(core.has(id) && !heard(id) && !withheld.has(id), id).toBe(true)
  const page = renderToStaticMarkup(createElement(Phrasebook, { topic: null, onTopicChange() {} }))
  const search = page.indexOf('type="search"')
  const pins = page.indexOf('Quick phrases')
  expect(search).toBeGreaterThan(-1)
  expect(pins).toBeGreaterThan(search)
  expect(page.indexOf('>Courtesy</h2>')).toBeGreaterThan(pins)
  expect(page.indexOf('>Courtesy</h2>')).toBeLessThan(page.indexOf('>Pay and buy</h2>'))
})

it('holds only everyday assistance in Help: no withheld line, no Heard line, no progress controls', () => {
  const ids = helpSections.flatMap(s => s.ids)
  for (const id of ids) expect(core.has(id) && !heard(id) && !withheld.has(id), id).toBe(true)
  expect(ids).toEqual(expect.arrayContaining(['help-me-please', 'once-more', 'slowly-please', 'i-dont-understand', 'speak-english']))
  const html = renderToStaticMarkup(createElement(HelpDialog, { onClose() {} }))
  for (const id of ids) {
    expect(html, id).toContain(expressionById.get(id)!.hangul)
    expect(html, id).toContain(`Show ${english(id).replace(/'/g, '&#x27;')} full screen`)
  }
  // Whole Hangul and English text only, so 약 (medicine) never matches 약국 (pharmacy).
  for (const id of withheld) {
    expect(html, id).not.toContain(`>${expressionById.get(id)!.hangul}<`)
    expect(html, id).not.toContain(`>${english(id).replace(/'/g, '&#x27;')}<`)
  }
  // Help shows and plays; it never puts a phrase in Focus, Ignores it or starts an Echo.
  expect(html).not.toMatch(/Put in Focus|Ignore \(|ignore-toggle|focus-pin|echo/i)
  // Named by aria-label, so it keeps its name while a show card replaces the heading.
  expect(html).toContain('aria-label="Help"')
  expect(html).toContain('>Close<')
  // No phone-number directory.
  expect(html).not.toMatch(/\b11[29]\b/)
})
