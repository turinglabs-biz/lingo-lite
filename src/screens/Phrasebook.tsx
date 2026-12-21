import { ShowCard } from '../components/ShowCard.tsx'
import { useMemo, useState } from 'react'
import { expressionById, topicById, type Expression, type TopicId } from '../catalog/index.ts'
import { clusterForm, type Cluster } from '../catalog/clusters.ts'
import { quickPhrases, situations, type SituationId } from '../catalog/essentials.ts'
import { findPhrases, type Found } from '../catalog/search.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import { FocusPin } from '../components/FocusPin.tsx'
import { IgnoreToggle } from '../components/IgnoreToggle.tsx'
import { Illustration } from '../components/Illustration.tsx'
import { PlayButtons } from '../components/PlayButtons.tsx'
import { EchoRound } from '../echo/EchoMic.tsx'
import { activePack } from '../packs/active.ts'
import { useIgnored } from '../progress/ignored.tsx'

/**
 * Quick Phrases: search first, then the pinned high-value phrases, then the core browsed by situation (Basics first).
 * Only the Essentials core is shown (src/catalog/essentials.ts); omitted and withheld Expressions never are. Never
 * changes Progress, except putting Expressions in Focus or marking them Ignored. Ignored Expressions stay listed, only
 * dimmed: the learner may still need to show one. A Topic opened from Topics narrows the core to that Topic.
 */
export function Phrasebook({ topic, onTopicChange }: { topic: TopicId | null; onTopicChange: (t: TopicId | null) => void }) {
  const [query, setQuery] = useState('')
  const [situation, setSituation] = useState<SituationId | null>(null)
  const [showing, setShowing] = useState<string | null>(null)
  const found = useMemo(() => findPhrases(query, { situation, topic }), [query, situation, topic])

  if (showing) {
    const e = expressionById.get(showing)!
    return (
      <div className="show-frame">
        <ShowCard expression={e} onClose={() => setShowing(null)} />
        <button type="button" className="secondary-action" onClick={() => setShowing(null)}>Back to Phrasebook</button>
      </div>
    )
  }

  const browsing = !query.trim() && !situation && !topic
  return (
    <section className="screen phrasebook">
      <h1>Phrasebook</h1>
      <input
        id="phrasebook-search"
        className="search"
        type="search"
        aria-label="Search phrases"
        placeholder={activePack()?.content.searchPlaceholder ?? 'Search English, romanization or 한글'}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      {browsing && <QuickPhrases onShow={setShowing} />}
      <div className="chips" role="group" aria-label="Situations">
        <button type="button" className={!situation && !topic ? 'chip on' : 'chip'} aria-pressed={!situation && !topic}
          onClick={() => { setSituation(null); onTopicChange(null) }}>
          All
        </button>
        {topic && (
          <button type="button" className="chip on" aria-label={`Topic ${topicById.get(topic)!.name}: show every situation`}
            onClick={() => onTopicChange(null)}>
            {topicById.get(topic)!.name} ✕
          </button>
        )}
        {situations.map((s) => (
          <button key={s.id} type="button" className={situation === s.id ? 'chip on' : 'chip'} aria-pressed={situation === s.id}
            onClick={() => setSituation(situation === s.id ? null : s.id)}>
            {s.label}
          </button>
        ))}
      </div>
      <PhraseResults found={found} onShow={setShowing} controls />
      {!found.groups.length && !found.heard.length && (
        <p className="muted">
          {query.trim() ? `Nothing matches “${query}”.` : `No quick phrases for ${topicById.get(topic!)?.name ?? 'this'}. Learn the whole Topic from Topics.`}
        </p>
      )}
    </section>
  )
}

/** The pinned Quick Phrases: repair first, each one tap from its show card. */
function QuickPhrases({ onShow }: { onShow: (id: string) => void }) {
  return (
    <div className="quick" role="group" aria-labelledby="quick-phrases">
      <h2 id="quick-phrases">Quick phrases</h2>
      <ul className="pins">
        {quickPhrases.map((id) => (
          <li key={id}>
            <button type="button" className="pin" onClick={() => onShow(id)}>{expressionById.get(id)!.english}</button>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Lookup results, shared by the Phrasebook and Help: say/show results by situation, each opening a show card, then
 * listen-only Heard Expressions with no Show and no Echo. `controls` adds Ignore, Focus and Echo (Phrasebook only).
 */
export function PhraseResults({ found, onShow, controls = false }: { found: Found; onShow: (id: string) => void; controls?: boolean }) {
  return (
    <>
      {found.groups.map((g) => (
        <div key={g.situation.id} className="group">
          <h2>{g.situation.label}</h2>
          {g.items.length > 0 && (
            <ul className="list">
              {g.items.map((i) =>
                i.kind === 'cluster' ? (
                  <ClusterResult key={i.cluster.id} cluster={i.cluster} onShow={onShow} controls={controls} />
                ) : (
                  <PhraseRow key={i.expression.id} expression={i.expression} onShow={() => onShow(i.expression.id)} controls={controls} />
                ),
              )}
            </ul>
          )}
          {g.heard.length > 0 && <HeardList title="You may hear · listen only" heard={g.heard} />}
        </div>
      ))}
      {found.heard.length > 0 && (
        <div className="group heard-results">
          <h2>You may hear</h2>
          <HeardList title="Listen only: staff say these, you don’t" heard={found.heard} />
        </div>
      )}
    </>
  )
}

function HeardList({ title, heard }: { title: string; heard: Expression[] }) {
  return (
    <>
      <p className="muted small">{title}</p>
      <ul className="list">
        {heard.map((e) => (
          <li key={e.id} className="row heard">
            <ExpressionView expression={e} size="compact" />
            <PlayButtons expressionId={e.id} />
          </li>
        ))}
      </ul>
    </>
  )
}

function PhraseRow({ expression: e, onShow, view = e, controls }: { expression: Expression; onShow: () => void; view?: Expression; controls: boolean }) {
  const ignored = useIgnored()
  return (
    <li className={controls && ignored.has(e.id) ? 'row ignored' : 'row'}>
      <button type="button" className="row-main" onClick={onShow} aria-label={`Show ${e.english} full screen`}>
        <Illustration expressionId={e.id} size="small" />
        <ExpressionView expression={view} size="compact" />
      </button>
      <div className="row-controls">
        <PlayButtons expressionId={e.id} />
        {controls && (
          <div className="row-controls-line">
            <IgnoreToggle expressionId={e.id} />
            <FocusPin expressionId={e.id} />
            <EchoRound expressionId={e.id} />
          </div>
        )}
      </div>
    </li>
  )
}

/** One grouped result: every form with its note and recording, then what you may hear, listen only. */
function ClusterResult({ cluster, onShow, controls }: { cluster: Cluster; onShow: (id: string) => void; controls: boolean }) {
  // The visible heading names the group, so screen readers and sighted users get the same single title.
  const heading = `cluster-${cluster.id}${controls ? '' : '-help'}`
  return (
    <li>
      <div className="cluster" role="group" aria-labelledby={heading}>
        <h3 id={heading}>{cluster.title}</h3>
        <ul className="list">
          {cluster.forms.map((f) => (
            <PhraseRow key={f.id} expression={expressionById.get(f.id)!} view={clusterForm(f)} onShow={() => onShow(f.id)} controls={controls} />
          ))}
        </ul>
        {cluster.heard.length > 0 && (
          <>
            <p className="muted small">You may hear</p>
            <ul className="list">
              {cluster.heard.map((id) => (
                <li key={id} className="row heard">
                  <ExpressionView expression={expressionById.get(id)!} size="compact" />
                  <PlayButtons expressionId={id} />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </li>
  )
}
