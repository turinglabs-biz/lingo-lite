import { allConversations as koreanAll, conversations as koreanMore, essentials as koreanEssentials } from '../../catalog/conversations.ts'
import { expressionsOf, type Conversation } from '../domain/conversation.ts'
import { activePack } from '../packs/active.ts'
import { withheld } from './withheld.ts'

// A Conversation that plays, offers or shows a withheld Expression (src/catalog/withheld.ts) is kept in the source for
// future review but is not listed and cannot be opened. Today that is only the original `pharmacy` script, with its
// allergy reply and unmarked dosage line. A downloaded pack ships only its own Essentials Conversations.

const pack = activePack()
const essentials = pack ? pack.content.conversations : koreanEssentials
const conversations = pack ? [] : koreanMore
const allConversations = pack ? essentials : koreanAll

const usesWithheld = (c: Conversation) =>
  expressionsOf(c).some(id => withheld.has(id)) ||
  Object.values(c.turns).some(t => t.kind === 'reply' && (t.distractors ?? []).some(id => withheld.has(id)))

/**
 * Held by owner decision (Ticket 08, December 20: keep basic pharmacy only), even once its lines are approved: the
 * original `pharmacy` script's dosage Catch is not marked as a fictional example. Only an owner decision lifts this.
 */
const heldByOwner = new Set(pack ? [] : ['pharmacy'])

/** Conversations held back with their withheld content, or by owner decision, by id. */
export const withheldConversations: ReadonlySet<string> = new Set(
  allConversations.filter(c => heldByOwner.has(c.id) || usesWithheld(c)).map(c => c.id),
)

const reachable = (c: Conversation) => !withheldConversations.has(c.id)

export const publicEssentials = essentials.filter(reachable)
/** The original scripts still offered under More conversations. */
export const publicMoreConversations = conversations.filter(reachable)
/** Every Conversation that can be listed or opened directly. */
export const publicConversations = allConversations.filter(reachable)
