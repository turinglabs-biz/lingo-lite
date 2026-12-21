import { LessonList } from '../foundations/Foundations.tsx'
import type { Lesson } from '../foundations/course.ts'
import { topics, type TopicId } from '../catalog/index.ts'
import { learnCatalog } from '../catalog/inventory.ts'
import { topicBatch } from '../domain/progress.ts'
import type { Progress } from '../progress/useProgress.ts'

export function Stars({ count }: { count: number }) {
  return (
    <span className="stars" aria-label={`${count} of 3 stars`}>
      {[1, 2, 3].map((n) => (
        <span key={n} className={n <= count ? 'on' : ''}>
          ★
        </span>
      ))}
    </span>
  )
}

export function Topics({
  progress,
  openLesson,
  onOpen,
  onLearn,
}: {
  progress: Progress
  openLesson: (lesson: Lesson) => void
  onOpen: (topic: TopicId) => void
  onLearn: (topic: TopicId) => void
}) {
  return (
    <section className="screen">
      <h1>Topics</h1>
      <LessonList completed={progress.foundations} open={openLesson} />
      <h2>All topics</h2>
      <ul className="list">
        {/* Only Topics with course Expressions (src/catalog/inventory.ts); a Topic left with none isn't listed. */}
        {topics.filter((t) => learnCatalog.some((e) => e.topic === t.id)).map((t) => {
          // Ignored Expressions are left out of the Topic's counts, as they are of its Stars.
          const all = learnCatalog.filter((e) => e.topic === t.id).map((e) => e.id)
          const ids = all.filter((id) => !progress.ignored.has(id))
          const ignoredHere = all.length - ids.length
          const introduced = ids.filter((id) => progress.introduced.has(id)).length
          const learned = ids.filter((id) => progress.learned.has(id)).length
          const batchSize = topicBatch(progress.practiceCatalog, t.id, progress.introduced, progress.focus).length
          return (
            <li key={t.id} className="row topic">
              <button type="button" className="topic-main" onClick={() => onOpen(t.id)}>
                <span>{t.name}</span>
                <span className="muted small">
                  {introduced}/{ids.length} introduced · {learned} Learned
                  {ignoredHere > 0 && ` · ${ignoredHere} Ignored`}
                </span>
                <span className="meter">
                  <i className="introduced" style={{ width: `${(introduced / Math.max(ids.length, 1)) * 100}%` }} />
                  <i className="learned" style={{ width: `${(learned / Math.max(ids.length, 1)) * 100}%` }} />
                </span>
              </button>
              <span className="topic-end">
                <Stars count={progress.stars.get(t.id) ?? 0} />
                {batchSize > 0 && (
                  <button type="button" className="topic-learn" onClick={() => onLearn(t.id)}>
                    Learn {batchSize} new
                  </button>
                )}
              </span>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
