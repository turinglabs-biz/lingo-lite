import { useEffect, useRef, useState } from 'react'
import { onHelpOpen } from '../help/Help.tsx'
import { publicConversations, publicEssentials } from '../catalog/publicConversations.ts'
import { learnable } from '../catalog/inventory.ts'
import { playClip, playClipToEnd, stopClip } from '../audio/player.ts'
import { VOICES } from '../audio/voices.ts'
import { expressionById } from '../catalog/index.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import {
  canPlay,
  conversationStatus,
  expressionsOf,
  newExpressionsOf,
  prepareBatch,
  walkIntended,
  type Conversation,
} from '../domain/conversation.ts'
import type { PlayMode } from '../domain/types.ts'
import type { Progress } from '../progress/useProgress.ts'
import { isQuiet, onQuietChange } from '../quiet.ts'

/**
 * The Essentials Conversations, in Start Here order, with whether each is ready to play, and the way into one. Opened
 * from Home and from a travel unit. The original scripts are retired and never listed (src/catalog/publicConversations.ts).
 */
export function ConversationsPage({
  progress,
  openId,
  onOpen,
  onPlay,
  onPrepare,
  onClose,
}: {
  progress: Progress
  openId: string | null
  onOpen: (id: string | null) => void
  onPlay: (c: Conversation, mode: PlayMode) => void
  onPrepare: (batch: string[]) => void
  onClose: () => void
}) {
  // A retired or withheld Conversation (src/catalog/publicConversations.ts) is not listed and cannot be opened, even by id.
  const open = publicConversations.find((c) => c.id === openId)
  if (open)
    return (
      <ConversationPage
        conversation={open}
        progress={progress}
        onPlay={(mode) => onPlay(open, mode)}
        onPrepare={() => onPrepare(prepareBatch(open, progress.practiceCatalog, progress.introduced))}
        onClose={() => onOpen(null)}
      />
    )
  return (
    <div className="session conversations-page">
      <div className="session-head">
        <button type="button" className="quit" onClick={onClose} aria-label="Back to Home">
          ‹
        </button>
        <span className="session-title page-title">Conversations</span>
      </div>
      <p className="muted small">Short exchanges from everyday travel. You play yourself; listen first, then reply.</p>
      <h2>Essentials</h2>
      <ConversationList conversations={publicEssentials} progress={progress} onOpen={onOpen} />
    </div>
  )
}

function ConversationList({ conversations, progress, onOpen }: { conversations: Conversation[]; progress: Progress; onOpen: (id: string) => void }) {
  return (
    <ul className="list">
      {/* Due ones first; otherwise the curated order. */}
      {[...conversations].sort((a, b) => Number(statusOf(b, progress) === 'due') - Number(statusOf(a, progress) === 'due')).map((c) => (
        <li key={c.id}>
          <button type="button" className="row conversation-row" onClick={() => onOpen(c.id)}>
            <span className="topic-main">
              <span>{c.title}</span>
              <span className="muted small">{c.setting}</span>
            </span>
            <StatusLabel conversation={c} progress={progress} />
          </button>
        </li>
      ))}
    </ul>
  )
}

const statusOf = (c: Conversation, progress: Progress) =>
  conversationStatus(progress.conversationCards.get(c.id), canPlay(c, progress.introduced), progress.now)

/** Where a Conversation stands: "Needs N new", Ready, Due, Played or Fluent. */
function StatusLabel({ conversation, progress }: { conversation: Conversation; progress: Progress }) {
  const status = statusOf(conversation, progress)
  if (status === 'needs') {
    const fresh = newExpressionsOf(conversation, progress.practiceCatalog, progress.introduced).length
    return <span className="status-label">Needs {fresh} new</span>
  }
  const text = { ready: 'Ready', due: 'Due', played: 'Played', fluent: 'Fluent' }[status]
  return <span className={`status-label ${status}`}>{text}</span>
}

/** One Conversation: its setting, who you'll talk to, the Expressions it uses, Prepare, Watch and Play. */
function ConversationPage({
  conversation,
  progress,
  onPlay,
  onPrepare,
  onClose,
}: {
  conversation: Conversation
  progress: Progress
  onPlay: (mode: PlayMode) => void
  onPrepare: () => void
  onClose: () => void
}) {
  const [watching, setWatching] = useState(false)
  // Guided until the Conversation is in its schedule; then Free, with Guided still there for practice.
  const scheduled = progress.conversationCards.has(conversation.id)
  if (watching) return <ConversationWatch conversation={conversation} onClose={() => setWatching(false)} />
  const used = expressionsOf(conversation)
  const fresh = newExpressionsOf(conversation, progress.practiceCatalog, progress.introduced)
  const playable = canPlay(conversation, progress.introduced)
  const batch = prepareBatch(conversation, progress.practiceCatalog, progress.introduced)
  return (
    <div className="session conversation-page">
      <div className="session-head">
        <button type="button" className="quit" onClick={onClose} aria-label="Back to Conversations">
          ‹
        </button>
        <span className="session-title page-title">{conversation.title}</span>
      </div>
      <p>{conversation.setting}</p>
      <p className="muted small">You'll talk to {conversation.role}. Their lines play as audio; show the text only if you need it.</p>
      {fresh.length > 0 && !conversation.essentials && (
        <button type="button" className={playable ? 'secondary-action' : 'primary-action'} onClick={onPrepare}>
          Prepare · {batch.length} new
        </button>
      )}
      <button type="button" className={playable ? 'primary-action' : 'secondary-action'} onClick={() => onPlay(scheduled ? 'free' : 'guided')} disabled={!playable}>
        {scheduled ? 'Play' : 'Play with hints'}
      </button>
      {scheduled && playable && (
        <button type="button" className="secondary-action" onClick={() => onPlay('guided')}>
          Practise with hints
        </button>
      )}
      {/* An Essentials Conversation can be improvised from the start; a Free run only grades it once it's scheduled. */}
      {!scheduled && conversation.essentials && (
        <button type="button" className="secondary-action" onClick={() => onPlay('free')}>
          Play without hints
        </button>
      )}
      {scheduled && <p className="muted small">Played without hints; a clean run brings it back later, a slip sooner. Practice with hints doesn't count.</p>}
      {!playable && <p className="muted small">Prepare first: you'll learn the replies this conversation asks for.</p>}
      {conversation.essentials && !scheduled && (
        <p className="muted small">No lessons needed. Playing never changes your phrase reviews or Learned count.</p>
      )}
      <button type="button" className="secondary-action" onClick={() => setWatching(true)}>
        Watch
      </button>
      <h2>In this conversation</h2>
      <ul className="list compact">
        {used.map((id) => (
          <li key={id} className="row">
            <ExpressionView expression={expressionById.get(id)!} size="compact" />
            {/* Only a course Expression can be met in Learn; a Conversation-only line is never marked New. */}
            {learnable.has(id) && !progress.introduced.has(id) && <span className="focus-not-met">New</span>}
          </li>
        ))}
      </ul>
    </div>
  )
}

/** One spoken step of a watched run: who says which Expression. */
type Said = { who: 'them' | 'you'; expressionId: string; catch?: { question: string; answer: string } }

/**
 * Watch: one whole run, following the intended Replies and random Variants, with all text visible for both sides.
 * Any line can be replayed, normal or slow. Nothing is graded, and it isn't a session.
 */
function ConversationWatch({ conversation, onClose }: { conversation: Conversation; onClose: () => void }) {
  const [voices] = useState(() => {
    const them = VOICES[Math.floor(Math.random() * VOICES.length)]
    return { them, you: VOICES.find((v) => v !== them)! }
  })
  const [said] = useState<Said[]>(() =>
    walkIntended(conversation).flatMap((id): Said[] => {
      const t = conversation.turns[id]
      if (t.kind === 'line') return [{ who: 'them', expressionId: t.expressionId }]
      if (t.kind === 'reply') return [{ who: 'you', expressionId: t.accepted[0].expressionId }]
      if (t.kind === 'catch') return [{ who: 'them', expressionId: t.expressionId, catch: { question: t.question, answer: t.answer } }]
      return []
    }),
  )
  const [playing, setPlaying] = useState<number | null>(null)
  const stop = useRef(false)
  // Opening Help stops Play all after the current Clip, so Watch doesn't talk over Help. Play all starts it again.
  useEffect(() => onHelpOpen(() => { stop.current = true }), [])
  // So does turning Quiet on. Pressing Play all in Quiet still plays: the learner asked for it.
  useEffect(() => onQuietChange(() => { if (isQuiet()) stop.current = true }), [])

  async function playAll() {
    stop.current = false
    for (let i = 0; i < said.length && !stop.current; i++) {
      if (said[i].catch) continue
      setPlaying(i)
      await playClipToEnd(said[i].expressionId, 'normal', voices[said[i].who])
    }
    setPlaying(null)
  }

  function close() {
    stop.current = true
    stopClip()
    onClose()
  }

  return (
    <div className="session conversation-watch">
      <div className="session-head">
        <button type="button" className="quit" onClick={close} aria-label="Back">
          ‹
        </button>
        <span className="session-title page-title">Watch · {conversation.title}</span>
      </div>
      <p className="muted small">{conversation.setting}</p>
      <button type="button" className="secondary-action" onClick={playAll} disabled={playing !== null}>
        {playing !== null ? 'Playing…' : 'Play all'}
      </button>
      <div className="chat">
        {said.map((s, i) =>
          s.catch ? (
            <p key={i} className="muted small watch-catch">
              {s.catch.question} <b>{s.catch.answer}</b>
            </p>
          ) : (
            <div key={i} className={`bubble ${s.who}${playing === i ? ' playing' : ''}`}>
              {s.who === 'them' && <span className="bubble-who">{conversation.role}</span>}
              <ExpressionView expression={expressionById.get(s.expressionId)!} size="compact" />
              <span className="bubble-play">
                <button type="button" className="play" onClick={() => playClip(s.expressionId, 'normal', voices[s.who])} aria-label="Play">
                  ▶
                </button>
                <button type="button" className="play slow" onClick={() => playClip(s.expressionId, 'slow', voices[s.who])} aria-label="Play slowly">
                  ½
                </button>
              </span>
            </div>
          ),
        )}
      </div>
    </div>
  )
}
