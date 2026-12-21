import { recommend } from '../foundations/checks.ts'
import { lessons } from '../foundations/Foundations.tsx'
import type { Lesson } from '../foundations/course.ts'
import { BACKLOG_WARNING, BATCH_SIZE } from '../domain/progress.ts'
import type { Progress } from '../progress/useProgress.ts'
import { expressionById } from '../catalog/index.ts'
import { activePack, targetLang } from '../packs/active.ts'

/** A downloaded pack greets in its own words; Korean keeps its greeting. */
const pack = activePack()
const greeting = pack ? expressionById.get(pack.content.greeting) : undefined

/**
 * Reviews due and Batches are the active pack's own. Learned is the shared Phrases learned: every language, each
 * Expression counted once on its first Learned, so switching pack never changes it.
 */
export function Home({
  progress,
  phrasesLearned,
  openLesson,
  onReview,
  onLearn,
  onFocus,
  onConversations,
}: {
  progress: Progress
  phrasesLearned: number
  openLesson: (lesson: Lesson) => void
  onReview: () => void
  onLearn: () => void
  onFocus: () => void
  onConversations: () => void
}) {
  const { dueCount, nextBatchSize, introduced, focus, ignored, practiceCatalog } = progress
  // Ignored Expressions are left out of the Batch count.
  const introducedCount = [...introduced].filter((id) => !ignored.has(id)).length
  const next = recommend(lessons, progress.foundations)
  const allIntroduced = nextBatchSize === 0
  const continueAction = dueCount > 0 ? onReview : allIntroduced ? null : onLearn
  const batchesDone = Math.ceil(introducedCount / BATCH_SIZE)
  const totalBatches = Math.ceil(practiceCatalog.length / BATCH_SIZE)

  return (
    <section className="screen home">
      <div className="home-hero">
        {greeting ? (
          <>
            <h1 lang={targetLang()}>{greeting.hangul}</h1>
            {greeting.romanization !== greeting.hangul && <p className="muted">{greeting.romanization}</p>}
          </>
        ) : (
          <>
            <h1 lang="ko">안녕하세요!</h1>
            <p className="muted">an-nyeong-ha-se-yo</p>
          </>
        )}
      </div>

      <div className="home-stats">
        <div>
          <b>{dueCount}</b>
          <span>reviews due</span>
        </div>
        <div>
          <b>{phrasesLearned}</b>
          <span>Learned</span>
        </div>
        <div>
          <b>
            {Math.min(batchesDone, totalBatches)}/{totalBatches}
          </b>
          <span>Batches</span>
        </div>
      </div>

      {next && (
        <button type="button" className={dueCount ? 'secondary-action' : 'primary-action'} onClick={() => openLesson(next)}>
          Start Here · {next.title}
        </button>
      )}

      <button type="button" className={next && !dueCount ? 'secondary-action' : 'primary-action'} onClick={continueAction ?? undefined} disabled={!continueAction}>
        {dueCount > 0 ? `Continue · review ${Math.min(dueCount, 20)}` : allIntroduced ? 'All caught up' : `Continue · learn ${nextBatchSize} new`}
      </button>

      {dueCount > BACKLOG_WARNING && !allIntroduced && (
        <p className="notice">
          {dueCount} reviews are waiting. Reviewing first keeps what you already learned; new Expressions will still be here.
        </p>
      )}

      {!allIntroduced && dueCount > 0 && (
        <button type="button" className="secondary-action" onClick={onLearn}>
          New Batch · {nextBatchSize} Expressions
        </button>
      )}

      <button type="button" className="secondary-action focus-action" onClick={onFocus}>
        Focus · {focus.size} {focus.size === 1 ? 'Expression' : 'Expressions'}
      </button>

      <button type="button" className="secondary-action conversations-action" onClick={onConversations}>
        {progress.dueConversations > 0 ? `Conversations · ${progress.dueConversations} due` : 'Conversations'}
      </button>

      {allIntroduced && dueCount === 0 && <p className="muted small">Every Expression is introduced. Come back when reviews are due.</p>}
    </section>
  )
}
