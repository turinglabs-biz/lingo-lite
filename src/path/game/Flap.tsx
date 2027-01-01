// Flap, the app's icon tile come alive: one split flap with a face. Decoration only, so a screen reader never meets it:
// whatever it reacts to is always said in words as well. Its motion is in game.css and ends within five seconds.

export type Mood = 'wave' | 'happy' | 'proud' | 'oops'

const INK = '#0b1b4d'
const ICE = '#f2f6ff'

const MOUTH: Record<Mood, string> = {
  wave: 'M48 82q12 11 24 0',
  happy: 'M46 79h28q-2 16-14 16T46 79z',
  proud: 'M44 78h32q-2 19-16 19T44 78z',
  oops: 'M50 87q5-6 10 0t10 0',
}

export function Flap({ mood, className = '' }: { mood: Mood; className?: string }) {
  const closed = mood === 'happy' || mood === 'proud'
  return (
    <svg className={`flap-friend is-${mood} ${className}`} viewBox="0 0 120 140" aria-hidden="true">
      <ellipse className="flap-shadow" cx="60" cy="134" rx="34" ry="5" fill={INK} opacity="0.22" />
      <g className="flap-body" strokeLinecap="round" strokeLinejoin="round">
        <path d="M46 112v16h-7M74 112v16h7" strokeWidth="7" fill="none" />
        <path className="flap-arm left" d="M22 72Q3 78 2 104"strokeWidth="7" fill="none" />
        <path className="flap-arm right" d="M98 72Q117 78 118 104"strokeWidth="7" fill="none" />
        <rect x="18" y="12" width="84" height="104" rx="15" fill={ICE} />
        <path d="M22 62V28a12 12 0 0 1 12-12h52a12 12 0 0 1 12 12v34z" fill="#4a76ea" stroke="none" />
        <path d="M22 66h76v34a12 12 0 0 1-12 12H34a12 12 0 0 1-12-12z" fill="#2f57c4" stroke="none" />
        <path d="M30 24h34" stroke="#8fb0ff" strokeWidth="4" />
        <path d="M22 64h76" stroke={INK} strokeWidth="4" />
        <rect x="14" y="56" width="8" height="16" rx="3" fill="#f26b3a" stroke="none" />
        <rect x="98" y="56" width="8" height="16" rx="3" fill="#f26b3a" stroke="none" />
        <g className="flap-eyes">
          {closed ? (
            <path d="M34 46q8-11 16 0M70 46q8-11 16 0" stroke={ICE} strokeWidth="6" fill="none" />
          ) : (
            <>
              <circle cx="42" cy="42" r="10.5" fill={ICE} />
              <circle cx="78" cy="42" r="10.5" fill={ICE} />
              <circle cx={mood === 'oops' ? 40 : 44} cy={mood === 'oops' ? 45 : 41} r="5.5" fill={INK} />
              <circle cx={mood === 'oops' ? 76 : 80} cy={mood === 'oops' ? 45 : 41} r="5.5" fill={INK} />
            </>
          )}
        </g>
        <circle cx="35" cy="78" r="6.5" fill="#ff9a73" />
        <circle cx="85" cy="78" r="6.5" fill="#ff9a73" />
        <path d={MOUTH[mood]} stroke={ICE} strokeWidth="5" fill={closed ? INK : 'none'} />
      </g>
    </svg>
  )
}
