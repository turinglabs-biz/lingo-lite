// Validates the Catalog and the Conversations, and prints the course's Batch layout. Exits non-zero on problems.
import { topics } from '../catalog/catalog.ts'
import { catalog } from '../src/catalog/index.ts'
import { allConversations, essentials } from '../catalog/conversations.ts'
import { expressionById } from '../src/catalog/index.ts'
import { validateCatalog } from '../src/catalog/validate.ts'
import { validateConversation } from '../src/domain/conversation.ts'
import { nextBatch } from '../src/domain/progress.ts'
import { withheld } from '../src/catalog/withheld.ts'
import { koreanConversationOnly, koreanReference, koreanSurfaced, learnCatalog } from '../src/catalog/inventory.ts'
import { publicConversations, retiredConversations, withheldConversations } from '../src/catalog/publicConversations.ts'

const problems = [...validateCatalog(topics, catalog), ...allConversations.flatMap((c) => validateConversation(c, expressionById))]

// The Batches a fresh learner gets from Learn: the course (src/catalog/inventory.ts), never the whole Catalog.
const introduced = new Set<string>()
let batches = 0
for (let batch = nextBatch(learnCatalog, introduced, new Set(), () => 0); batch.length; batch = nextBatch(learnCatalog, introduced, new Set(), () => 0)) {
  console.log(`Batch ${++batches}: ${batch.map((e) => e.id).join(', ')}`)
  for (const e of batch) introduced.add(e.id)
}
const omitted = catalog.filter((e) => !koreanSurfaced.has(e.id) && !withheld.has(e.id))
console.log(
  `\n${catalog.length} Expressions in ${topics.length} Topics in the source. Course: ${learnCatalog.length} Expressions in ` +
    `${batches} Batches. Start Here reference: ${koreanReference.length}. Conversation only: ${koreanConversationOnly.length}. ` +
    `Omitted (kept in the source, never shown): ${omitted.length}.`,
)
console.log(
  `${allConversations.length} Conversations in the source: ${essentials.length} Essentials, ${retiredConversations.size} retired ` +
    `original scripts (never listed or opened). ${publicConversations.length} are listed: ${publicConversations.map((c) => c.id).join(', ')}.`,
)
// Kept in the source, but not reachable in the app or on the landing page until a native review is recorded.
console.log(
  `Withheld pending native review: ${withheld.size} Expressions (${[...withheld].join(', ')}); ` +
    `${withheldConversations.size} Conversation(s) (${[...withheldConversations].join(', ')}).`,
)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${problems.join('\n')}`)
  process.exit(1)
}
