import { Foundations } from './foundations/Foundations.tsx'
import type { Lesson } from './foundations/course.ts'
import { Fragment, lazy, Suspense, useState, type ReactNode } from 'react'
import { stopClip } from './audio/player.ts'
import type { TopicId } from './catalog/index.ts'
import { dueCards, focusQueue, nextBatch, REVIEW_SESSION_SIZE, topicBatch } from './domain/progress.ts'
import type { DirectionCard } from './domain/types.ts'
import { EchoLab } from './echo/lab/EchoLab.tsx'
import { HelpProvider } from './help/Help.tsx'
import { openReference, useReference } from './reference.ts'
import { FocusPage } from './screens/FocusPage.tsx'
import { useProgress } from './progress/useProgress.ts'
import { hasPath } from './packs/active.ts'
import { LanguageSlot } from './packs/LanguageSlot.tsx'
import { useSharedStats } from './packs/useSharedStats.ts'
import { Home } from './screens/Home.tsx'
import { Phrasebook } from './screens/Phrasebook.tsx'
import { SettingsScreen } from './screens/Settings.tsx'
import { Stats } from './screens/Stats.tsx'
import { Topics } from './screens/Topics.tsx'
import type { Conversation } from './domain/conversation.ts'
import type { PlayMode } from './domain/types.ts'
import { ConversationsPage } from './screens/Conversations.tsx'
import { ConversationSession } from './session/ConversationSession.tsx'
import { LearnSession } from './session/LearnSession.tsx'
import { ReviewSession } from './session/ReviewSession.tsx'
import { SessionSummary, type SummaryData } from './session/SessionSummary.tsx'

const TABS = [
  { id: 'home', label: 'Home', icon: 'M4 11l8-6 8 6v8a1 1 0 0 1-1 1h-4v-5h-6v5H5a1 1 0 0 1-1-1z' },
  { id: 'topics', label: 'Topics', icon: 'M5 6h14M5 12h14M5 18h9' },
  { id: 'phrasebook', label: 'Phrasebook', icon: 'M5 5h11a3 3 0 0 1 3 3v11H8a3 3 0 0 1-3-3zM8 19V9' },
  { id: 'stats', label: 'Stats', icon: 'M5 19V11M12 19V5M19 19v-7' },
  { id: 'settings', label: 'Settings', icon: 'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4' },
] as const
type TabId = (typeof TABS)[number]['id']

type Active =
  | { kind: 'learn'; batch: string[] }
  | { kind: 'conversation'; conversation: Conversation; mode: PlayMode }
  | { kind: 'review' | 'focus'; cards: DirectionCard[] }
  | { kind: 'summary'; data: SummaryData }
  | null

/** The learning loop. It runs in every language that has a path. */
const Loop = __LEARNING_LOOP__ ? lazy(() => import('./path/Loop.tsx')) : null

// A list of phrases opens only once a waiting lesson question has saved that it was used (src/reference.ts).
const openPhrases = __LEARNING_LOOP__ ? openReference : (show: () => void) => show()
const usePhrases = __LEARNING_LOOP__ ? useReference : () => {}

/** Help wraps every screen, so it is one tap away everywhere and never unmounts the screen it opens over. */
export function App() {
  return (
    <HelpProvider>
      {__LEARNING_LOOP__ && Loop && hasPath() ? (
        <Suspense fallback={<div className="app loading" />}>
          <Loop>{(loop) => <Screens loop={loop} />}</Loop>
        </Suspense>
      ) : (
        <Screens />
      )}
    </HelpProvider>
  )
}

/** `loop` is the learning loop's Home and calendar, in place of the old Streak, XP and Stats, which it doesn't feed. */
function Screens({ loop }: { loop?: { home: (onConversations: () => void) => ReactNode; stats: ReactNode } }) {
  const progress = useProgress()
  // Streak, XP and the Stats totals count every pack: switching language never filters or resets them.
  const shared = useSharedStats(progress)
  const [tab, setTab] = useState<TabId>('home')
  /** Each tap on a tab opens it afresh, so Home always leads back from Your path. */
  const [visit, setVisit] = useState(0)
  const [lesson, openLesson] = useState<Lesson>()
  const [phrasebookTopic, setPhrasebookTopic] = useState<TopicId | null>(null)
  const [active, setActive] = useState<Active>(null)
  const [echoLab, setEchoLab] = useState(false)
  const [focusPage, setFocusPage] = useState(false)
  const [conversationsPage, setConversationsPage] = useState(false)
  const [openConversation, setOpenConversation] = useState<string | null>(null)
  usePhrases(!!(echoLab || active || focusPage || conversationsPage || lesson) || tab === 'topics' || tab === 'phrasebook')

  // The app opens once this pack's Progress and the shared totals are both read, so the Streak, XP and Learned never
  // flash the active pack's numbers alone. With Korean as the only pack, the shared read adds no database.
  if (!progress || !shared) return <div className="app loading" />
  const { streak, xp } = shared

  const startLearn = () =>
    setActive({ kind: 'learn', batch: nextBatch(progress.practiceCatalog, progress.introduced, progress.focus).map((e) => e.id) })
  const startTopicLearn = (topic: TopicId) =>
    setActive({
      kind: 'learn',
      batch: topicBatch(progress.practiceCatalog, topic, progress.introduced, progress.focus).map((e) => e.id),
    })
  const startReview = () =>
    setActive({ kind: 'review', cards: dueCards(progress.practiceCards, Date.now(), REVIEW_SESSION_SIZE, progress.focus) })
  const startFocus = () => setActive({ kind: 'focus', cards: focusQueue(progress.practiceCards, progress.focus, Date.now()) })
  const endSession = (summary: Omit<SummaryData, 'streak'> | null) => {
    stopClip()
    // Streak includes today's session once it is finished.
    setActive(summary ? { kind: 'summary', data: { ...summary, streak: Math.max(streak.current, 1) } } : null)
  }

  if (echoLab) return <EchoLab onClose={() => setEchoLab(false)} />
  if (active?.kind === 'conversation') return <ConversationSession conversation={active.conversation} mode={active.mode} onEnd={endSession} />
  if (active?.kind === 'learn') return <LearnSession batch={active.batch} introduced={progress.introduced} onEnd={endSession} />
  if (active?.kind === 'review' || active?.kind === 'focus')
    return <ReviewSession cards={active.cards} type={active.kind} introduced={progress.introduced} onEnd={endSession} />
  if (active?.kind === 'summary')
    return (
      <SessionSummary
        // In the loop these activities earn no daily credit and no XP (ADR 0008), so their summary claims neither.
        rewards={!(__LEARNING_LOOP__ && loop)}
        data={{ ...active.data, streak: Math.max(streak.current, active.data.streak) }}
        onDone={() => setActive(null)}
      />
    )
  // After a Focus session (and its summary), the learner is back on the Focus page.
  if (focusPage) return <FocusPage progress={progress} onStart={startFocus} onClose={() => setFocusPage(false)} />
  // Likewise, after a Conversation the learner is back on the Conversations page.
  if (conversationsPage)
    return (
      <ConversationsPage
        progress={progress}
        openId={openConversation}
        onOpen={setOpenConversation}
        onPlay={(conversation, mode) => setActive({ kind: 'conversation', conversation, mode })}
        // Prepare is an ordinary Learn session on the Conversation's missing Expressions.
        onPrepare={(batch) => setActive({ kind: 'learn', batch })}
        onClose={() => setConversationsPage(false)}
      />
    )

  return (
    <div className="app">
      <header className="app-header">
        <span className="brand">Lingo Lite</span>
        <LanguageSlot />
        {!(__LEARNING_LOOP__ && loop) && <span className="badges">
          <span className="badge streak" title="Day streak">
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3c1 4 5 5.5 5 10a5 5 0 0 1-10 0c0-2.5 1.5-3.5 2-5 .8 1.3 1.6 1.8 2.3 1.8C11 7.5 11.3 5 12 3z" fill="currentColor" />
            </svg>
            {streak.current}
          </span>
          <span className="badge xp" title="XP">
            {xp} XP
          </span>
        </span>}
      </header>
      <main>
        {lesson && (
          <Foundations key={lesson.id} lesson={lesson} completed={progress.foundations}
            open={openLesson} close={() => openLesson(undefined)}
            // The Conversation opens over the unit; leaving it comes back here.
            practise={(id) => { setOpenConversation(id); setConversationsPage(true) }} />
        )}
        {__LEARNING_LOOP__ && loop && !lesson && tab === 'home' && <Fragment key={visit}>{loop.home(() => openPhrases(() => setConversationsPage(true)))}</Fragment>}
        {!(__LEARNING_LOOP__ && loop) && !lesson && tab === 'home' && <Home openLesson={openLesson} progress={progress} phrasesLearned={shared.phrasesLearned} onReview={startReview} onLearn={startLearn} onFocus={() => setFocusPage(true)} onConversations={() => setConversationsPage(true)} />}
        {!lesson && tab === 'topics' && (
          <Topics
            openLesson={openLesson}
            progress={progress}
            onOpen={(t) => {
              setPhrasebookTopic(t)
              setTab('phrasebook')
            }}
            onLearn={startTopicLearn}
          />
        )}
        {tab === 'phrasebook' && <Phrasebook topic={phrasebookTopic} onTopicChange={setPhrasebookTopic} />}
        {tab === 'stats' && (__LEARNING_LOOP__ && loop ? loop.stats : <Stats progress={progress} shared={shared} />)}
        {tab === 'settings' && <SettingsScreen onOpenEchoLab={() => openPhrases(() => setEchoLab(true))} />}
      </main>
      <nav className="tabs">
        {TABS.map((t) => (
          <button key={t.id} type="button" className={t.id === tab ? 'active' : ''} onClick={() => {
            const go = () => { openLesson(undefined); setTab(t.id); setVisit((n) => n + 1) }
            if (t.id === 'topics' || t.id === 'phrasebook') openPhrases(go)
            else go()
          }}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d={t.icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {t.label}
          </button>
        ))}
      </nav>
    </div>
  )
}
