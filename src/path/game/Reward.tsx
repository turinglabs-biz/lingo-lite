import { useEffect, useRef, useState, type ReactNode } from 'react'
import { awardDetail, awardTitle } from '../awards.ts'
import { localDate } from '../plan.ts'
import type { DayReward } from '../store.ts'
import { chime, hush } from './chime.ts'
import { Flap } from './Flap.tsx'
import './game.css'
import { praise } from './scenes.ts'
import { Tiles } from './Tiles.tsx'
import { FreezeMeter, Week } from './Week.tsx'

/** How long the whole sequence takes (game.css). */
const LASTS_MS = 2600
const still = () => typeof matchMedia === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches

const MEDAL = { 'first-day': 'M12 5l2.1 4.4 4.9.6-3.6 3.3.9 4.8L12 15.8l-4.3 2.3.9-4.8L5 10l4.9-.6z', 'first-freeze': 'M12 4v16M5 8l14 8M5 16l14-8', path: 'M7 20V5M7 5h11l-3 4 3 4H7' }
const medalOf = (id: string) => MEDAL[id as keyof typeof MEDAL] ?? MEDAL.path

/** Where each flap of the burst flies. Fixed, so the finish looks the same every time. */
const BURST = Array.from({ length: 22 }, (_, i) => {
  const angle = (i / 22) * Math.PI * 2 + (i % 3) * 0.2
  const far = 120 + ((i * 47) % 90)
  return { '--x': `${Math.round(Math.cos(angle) * far)}px`, '--y': `${Math.round(Math.sin(angle) * far * 0.9 - 40)}px`, '--turn': `${(i % 2 ? 1 : -1) * (300 + i * 31)}deg`, '--late': `${(i % 5) * 35}ms` } as React.CSSProperties
})

/**
 * The finish that counts: the day is won, or a path is complete. It only shows what is already saved and writes nothing,
 * so it can be replayed. A tap or key skips to the end. `counted`: the day is part of this celebration.
 */
export function Reward({ reward, counted = true, title, children }: { reward: DayReward; counted?: boolean; title: string; children: ReactNode }) {
  const heading = useRef<HTMLHeadingElement>(null)
  const [playing, setPlaying] = useState(() => !still())
  const { text, lang, meaning } = praise()
  const { streak, awards } = reward
  const today = localDate(new Date())
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
    chime('finish')
    const timer = setTimeout(() => setPlaying(false), LASTS_MS)
    return () => {
      clearTimeout(timer)
      hush()
    }
  }, [])
  const skip = () => {
    if (!playing) return
    setPlaying(false)
    hush()
  }
  return (
    <section className={`session reward ${playing ? 'playing' : ''}`} onClick={skip} onKeyDown={skip}>
      <div className="session-body path-result">
        <div className="path-credit celebrate">
          <Tiles text={text} lang={lang} className="praise" />
          {meaning && <p className="praise-meaning">{meaning}</p>}
          <div className="reward-friend" aria-hidden="true">
            {BURST.map((style, i) => <i key={i} className="paper" style={style} />)}
            <Flap mood="proud" />
          </div>
          <h1 tabIndex={-1} ref={heading}>{title}</h1>
          {counted && (
            <div className="reward-day">
              <p className="streak-count">
                <Tiles text={String(streak)} from={String(Math.max(streak - 1, 0))} />
                <span><span className="sr">{streak} </span>day streak</span>
              </p>
              <Week days={reward.days} date={reward.date} today={today} stamp={reward.date} />
              <FreezeMeter toward={reward.toward} freezes={reward.freezes} earned={reward.freeze} />
            </div>
          )}
          {awards.length > 0 && (
            <ul className="medals" aria-label="Achievements earned">
              {awards.map((a) => (
                <li key={a.id} className="path-award">
                  <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="11.5" /><path d={medalOf(a.id)} /></svg>
                  <span><strong>{awardTitle(a)}.</strong> {awardDetail(a)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        {children}
      </div>
    </section>
  )
}
