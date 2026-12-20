// Validates the Catalog and prints the Batch layout. Exits non-zero on problems.
import { topics } from '../catalog/catalog.ts'
import { catalog } from '../src/catalog/index.ts'
import { BATCH_SIZE } from '../src/catalog/order.ts'
import { allConversations, essentials } from '../catalog/conversations.ts'
import { expressionById } from '../src/catalog/index.ts'
import { validateCatalog } from '../src/catalog/validate.ts'
import { validateConversation } from '../src/domain/conversation.ts'
import { withheld } from '../src/catalog/withheld.ts'
import { publicConversations, withheldConversations } from '../src/catalog/publicConversations.ts'

const problems = [...validateCatalog(topics, catalog), ...allConversations.flatMap((c) => validateConversation(c, expressionById))]
for (let i = 0; i < catalog.length; i += BATCH_SIZE) {
  const batch = catalog.slice(i, i + BATCH_SIZE)
  console.log(`Batch ${i / BATCH_SIZE + 1}: ${batch.map((e) => e.id).join(', ')}`)
}
console.log(
  `\n${catalog.length} Expressions in ${topics.length} Topics, ${Math.ceil(catalog.length / BATCH_SIZE)} Batches, ` +
    `${allConversations.length} Conversations (${essentials.length} Essentials).`,
)
// Kept in the source, but not reachable in the app or on the landing page until a native review is recorded.
console.log(
  `Withheld pending native review: ${withheld.size} Expressions (${[...withheld].join(', ')}); ` +
    `${withheldConversations.size} Conversation(s) (${[...withheldConversations].join(', ')}). ` +
    `${publicConversations.length} Conversations are listed.`,
)
if (problems.length) {
  console.error(`\n${problems.length} problem(s):\n${problems.join('\n')}`)
  process.exit(1)
}
