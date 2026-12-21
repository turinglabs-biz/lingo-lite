import { expressions as koreanExpressions, topics as koreanTopics } from '../../catalog/catalog.ts'
import { activePack } from '../packs/active.ts'
import { catalogOrder } from './order.ts'

export type { Expression, Topic, TopicId } from '../../catalog/catalog.ts'

// The active pack's Catalog (src/packs/active.ts): Korean unless the app started in a downloaded pack.
const pack = activePack()

export const topics = pack ? pack.topics : koreanTopics

/** All Expressions in Catalog order. */
export const catalog = pack ? catalogOrder(pack.topics, pack.expressions) : catalogOrder(koreanTopics, koreanExpressions)

export const expressionById = new Map(catalog.map((e) => [e.id, e]))
export const topicById = new Map(topics.map((t) => [t.id, t]))
