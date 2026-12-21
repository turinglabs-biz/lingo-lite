import { allConversations as koreanAll, conversations as koreanOriginals, essentials as koreanEssentials } from '../../catalog/conversations.ts'
import { expressionsOf, type Conversation } from '../domain/conversation.ts'
import { activePack } from '../packs/active.ts'
import { withheld } from './withheld.ts'

// Which Conversations the product offers. It is an allowlist: only the Essentials Conversations can be listed, opened,
// played, scheduled, counted or come due. The 14 original Korean scripts are retired from the product (spec: no
// original script made playable, no More conversations). They stay in the source as editorial material, with their
// Clips and any stored run or schedule left untouched. A downloaded pack ships only its own Essentials Conversations.
//
// Within the Essentials, a Conversation that plays, offers or shows a withheld Expression (src/catalog/withheld.ts) is
// also held back until a native approval is recorded.

const pack = activePack()
const essentials = pack ? pack.content.conversations : koreanEssentials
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

/** The original Korean scripts, retired from the product: never listed, opened, due or counted. */
export const retiredConversations: ReadonlySet<string> = new Set(pack ? [] : koreanOriginals.map(c => c.id))

/** The Essentials Conversations, in Start Here order. */
export const publicEssentials = essentials.filter(c => !withheldConversations.has(c.id) && !retiredConversations.has(c.id))

/** Every Conversation that can be listed or opened directly: the Essentials, and nothing else. */
export const publicConversations: Conversation[] = publicEssentials

/** Ids of the Conversations the product offers. Any other stored schedule is kept but never listed, counted or due. */
export const offeredConversations: ReadonlySet<string> = new Set(publicConversations.map(c => c.id))
