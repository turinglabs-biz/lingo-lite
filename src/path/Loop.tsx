import { useLiveQuery } from 'dexie-react-hooks'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { reportProblem } from '../analytics/analytics.ts'
import { stopClip } from '../audio/player.ts'
import { useNow } from '../progress/useProgress.ts'
import { openReference } from '../reference.ts'
import { Calendar } from './Calendar.tsx'
import { wake } from './game/chime.ts'
import { Reward } from './game/Reward.tsx'
import { PathHome } from './Home.tsx'
import { LessonScreen } from './LessonScreen.tsx'
import './loop.css'
import { Misses } from './Misses.tsx'
import { localDate } from './plan.ts'
import { dayTitle, outcomeOf } from './ResultScreen.tsx'
import { creditFinishes, dayReward, isGone, practice, startContinue, startRecall, type Attempt, type ContinueStart, type DayReward, type Finish } from './store.ts'

const GONE = 'This attempt was ended in another tab.'

/** What the loop puts in the app's own tabs. */
export interface LoopTabs {
  home: (onConversations: () => void) => ReactNode
  stats: ReactNode
}

/**
 * Counts practice and settles dates that are over: at the start, on coming back, and when the date changes on screen. An
 * interval sees midnight, and a clock that was moved, without writing every minute.
 */
function useSettled() {
  const [state, setState] = useState<'waiting' | 'ready' | 'failed'>('waiting')
  const settle = useCallback(() => {
    setState((s) => (s === 'failed' ? 'waiting' : s))
    creditFinishes().then(() => setState('ready'), () => setState((s) => (s === 'ready' ? s : 'failed')))
  }, [])
  useEffect(() => {
    settle()
    let last = Date.now()
    const timer = setInterval(() => {
      const now = Date.now()
      if (now < last || localDate(new Date(now)) !== localDate(new Date(last))) settle()
      last = now
    }, 30_000)
    const onVisible = () => { if (document.visibilityState === 'visible') settle() }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [settle])
  useEffect(() => { if (state === 'failed') reportProblem('open_failed') }, [state])
  return { state, settle }
}

/** The learning loop: its Home and calendar, and one attempt or its review at a time in place of every other screen. */
export default function Loop({ children }: { children: (tabs: LoopTabs) => ReactNode }) {
  const [attempt, setAttempt] = useState<Attempt | null>(null)
  const [reviewing, setReviewing] = useState<Pick<Finish, 'runId' | 'lessonId'> | null>(null)
  const [replay, setReplay] = useState<DayReward | null>(null)
  const [notice, setNotice] = useState('')
  const [starting, setStarting] = useState(false)
  const busy = useRef(false)
  const settled = useSettled()

  const show = (opened: Attempt | null) => {
    stopClip()
    setReviewing(null)
    setAttempt(opened)
  }
  /** Opens an attempt, from Home or from a result. If it can't, Home says why. */
  const go = async (opening: () => Promise<ContinueStart>) => {
    if (busy.current) return
    busy.current = true
    setStarting(true)
    setNotice('')
    try {
      const opened = await opening()
      if (opened && 'retry' in opened) review(opened.retry)
      else show(opened ?? null)
    } catch (err) {
      if (!isGone(err)) reportProblem('open_failed')
      setNotice(isGone(err) ? GONE : 'Couldn’t start the lesson. Try again.')
      show(null)
    } finally {
      busy.current = false
      setStarting(false)
    }
  }
  const review = (finish: Pick<Finish, 'runId' | 'lessonId'>) => openReference(() => {
    show(null)
    setReviewing(finish)
  })
  const follow = () => go(() => startContinue())
  const recall = () => go(() => startRecall())
  /** Today's finish once more, from what is saved. Nothing is counted, claimed or earned by it. */
  const again = () => {
    wake()
    dayReward(localDate(new Date())).then((reward) => setReplay(reward ?? null), () => setNotice('Couldn’t open today’s finish. Try again.'))
  }

  if (attempt) {
    return (
      <LessonScreen
        key={attempt.run.id}
        attempt={attempt}
        onDone={() => show(null)}
        onNext={follow}
        onRecall={recall}
        onGone={() => {
          setNotice(GONE)
          show(null)
        }}
      />
    )
  }
  if (reviewing) return <Misses key={reviewing.runId} {...reviewing} onStart={show} onReview={review} onBack={() => setReviewing(null)} />
  if (replay) {
    return (
      <Reward reward={replay} title={dayTitle(replay.date)}>
        {replay.finish && <div className="outcome"><h2>{outcomeOf(replay.finish)}</h2>{!replay.finish.kind && <p className="path-score">{replay.finish.correct} of {replay.finish.total} correct</p>}</div>}
        <button type="button" className="primary-action" onClick={() => setReplay(null)}>Back to Home</button>
      </Reward>
    )
  }
  return children({
    home: (onConversations) => <PathHome settled={settled} notice={notice} starting={starting} onOpen={go} onFollow={follow} onRecall={recall} onConversations={onConversations} onReplay={again} />,
    stats: <Practice settled={settled} />,
  })
}

type Settled = ReturnType<typeof useSettled>

/** The minute, so what is due and what "today" means stay right while a screen stays open. */
const useToday = () => localDate(new Date(useNow()))

function Practice({ settled }: { settled: Settled }) {
  const today = useToday()
  const saved = useLiveQuery(() => practice(today), [today])
  if (settled.state === 'failed') return <Unopened onRetry={settled.settle} />
  return saved && settled.state === 'ready' ? <Calendar {...saved} today={today} /> : null
}

function Unopened({ onRetry }: { onRetry: () => void }) {
  return (
    <section className="screen">
      <p className="notice" role="alert">Couldn’t open your saved lesson.</p>
      <button type="button" className="primary-action" onClick={onRetry}>Try again</button>
    </section>
  )
}
