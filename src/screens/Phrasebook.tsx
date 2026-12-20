import { ShowCard } from '../components/ShowCard.tsx'
import { useMemo, useState } from 'react'
import { expressionById, topics, type Expression, type TopicId } from '../catalog/index.ts'
import { publicCatalog, withheld } from '../catalog/withheld.ts'
import { clustered, clusterForm, clusterMembers, clusters, type Cluster } from '../catalog/clusters.ts'
import { aliasesOf } from '../catalog/lookup.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import { FocusPin } from '../components/FocusPin.tsx'
import { IgnoreToggle } from '../components/IgnoreToggle.tsx'
import { Illustration } from '../components/Illustration.tsx'
import { PlayButtons } from '../components/PlayButtons.tsx'
import { EchoRound } from '../echo/EchoMic.tsx'
import { useIgnored } from '../progress/ignored.tsx'

const normalize = (s: string) => s.toLowerCase().replace(/[-?!.,'’“”/]/g, '').replace(/\s+/g, ' ').trim()

/** What a search shows: single Expressions, and grouped results under the Topic they sit in. */
export function lookup(query: string, topic: TopicId | null) {
  const q = normalize(query)
  const qCompact = q.replace(/ /g, '')
  const matches = (e: Expression) =>
    !q ||
    normalize(e.english).includes(q) ||
    aliasesOf(e.id).some((a) => normalize(a).includes(q)) ||
    normalize(e.romanization).replace(/ /g, '').includes(qCompact) ||
    e.hangul.replace(/\s/g, '').includes(query.replace(/\s/g, ''))
  const inTopic = (e: Expression) => !topic || e.topic === topic
  // A cluster sits under the first Topic, in Catalog order, of the forms the filter shows.
  const grouped = new Map<TopicId, Cluster[]>()
  for (const c of clusters) {
    const members = clusterMembers(c).filter((e) => inTopic(e) && !withheld.has(e.id))
    const hit = members.some(matches) || [c.title, ...c.aliases].some((a) => q && normalize(a).includes(q))
    const home = topics.find((t) => members.some((e) => e.topic === t.id))
    if (home && hit) grouped.set(home.id, [...(grouped.get(home.id) ?? []), c])
  }
  // Withheld Expressions (src/catalog/withheld.ts) are never found, browsed or shown.
  return { results: publicCatalog.filter((e) => !clustered.has(e.id) && inTopic(e) && matches(e)), grouped }
}

/**
 * The whole public Catalog for use on the street: withheld safety content is left out until native review. Never changes Progress, except putting Expressions in Focus or marking them
 * Ignored. Ignored Expressions stay listed, only dimmed: the learner may still need to show one. Near-identical forms
 * (For here / To go) are one grouped result; their forms never show up on their own.
 */
export function Phrasebook({ topic, onTopicChange }: { topic: TopicId | null; onTopicChange: (t: TopicId | null) => void }) {
  const [query, setQuery] = useState('')
  const [showing, setShowing] = useState<string | null>(null)
  const { results, grouped } = useMemo(() => lookup(query, topic), [query, topic])

  if (showing) {
    const e = expressionById.get(showing)!
    return <ShowCard expression={e} onClose={() => setShowing(null)} />
  }

  return (
    <section className="screen">
      <h1>Phrasebook</h1>
      <input
        id="phrasebook-search"
        className="search"
        type="search"
        placeholder="Search English, romanization or 한글"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        autoComplete="off"
      />
      <div className="chips">
        <button type="button" className={topic === null ? 'chip on' : 'chip'} onClick={() => onTopicChange(null)}>
          All
        </button>
        {topics.map((t) => (
          <button key={t.id} type="button" className={topic === t.id ? 'chip on' : 'chip'} onClick={() => onTopicChange(t.id)}>
            {t.name}
          </button>
        ))}
      </div>
      {topics
        .filter((t) => grouped.has(t.id) || results.some((e) => e.topic === t.id))
        .map((t) => (
          <div key={t.id} className="group">
            <h2>{t.name}</h2>
            <ul className="list">
              {grouped.get(t.id)?.map((c) => <ClusterResult key={c.id} cluster={c} onShow={setShowing} />)}              {results
                .filter((e) => e.topic === t.id)
                .map((e) => (
                  <PhraseRow key={e.id} expression={e} onShow={() => setShowing(e.id)} />
                ))}
            </ul>
          </div>
        ))}
      {results.length === 0 && grouped.size === 0 && <p className="muted">Nothing matches “{query}”.</p>}
    </section>
  )
}

function PhraseRow({ expression: e, onShow, view = e }: { expression: Expression; onShow: () => void; view?: Expression }) {
  const ignored = useIgnored()
  return (
    <li className={ignored.has(e.id) ? 'row ignored' : 'row'}>
      <button type="button" className="row-main" onClick={onShow} aria-label={`Show ${e.english} full screen`}>
        <Illustration expressionId={e.id} size="small" />
        <ExpressionView expression={view} size="compact" />
      </button>
      <div className="row-controls">
        <PlayButtons expressionId={e.id} />
        <div className="row-controls-line">
          <IgnoreToggle expressionId={e.id} />
          <FocusPin expressionId={e.id} />
          <EchoRound expressionId={e.id} />
        </div>
      </div>
    </li>
  )
}

/** One grouped result: every form with its note and recording, then what you may hear, listen only. */
function ClusterResult({ cluster, onShow }: { cluster: Cluster; onShow: (id: string) => void }) {
  // The visible heading names the group, so screen readers and sighted users get the same single title.
  const heading = `cluster-${cluster.id}`
  return (
    <li>
      <div className="cluster" role="group" aria-labelledby={heading}>
        <h3 id={heading}>{cluster.title}</h3>
        <ul className="list">
          {cluster.forms.map((f) => (
            <PhraseRow key={f.id} expression={expressionById.get(f.id)!} view={clusterForm(f)} onShow={() => onShow(f.id)} />
          ))}
        </ul>
        <p className="muted small">You may hear</p>
        <ul className="list">
          {cluster.heard.map((id) => (
            <li key={id} className="row">
              <ExpressionView expression={expressionById.get(id)!} size="compact" />
              <PlayButtons expressionId={id} />
            </li>
          ))}
        </ul>
      </div>
    </li>
  )
}
