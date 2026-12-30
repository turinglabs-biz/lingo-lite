import { useEffect, useRef, useState, type ReactNode } from 'react'
import { illustrationSiblings } from '../../catalog/illustrations.ts'
import { autoPlayClip } from '../audio/player.ts'
import { catalog, expressionById } from '../catalog/index.ts'
import { learnCatalog } from '../catalog/inventory.ts'
import { activePack } from '../packs/active.ts'
import { ExpressionView } from '../components/ExpressionView.tsx'
import { Illustration } from '../components/Illustration.tsx'
import { PlayButtons } from '../components/PlayButtons.tsx'
import { choiceOptions } from '../domain/choices.ts'
import { EchoBar } from '../echo/EchoMic.tsx'
import { useQuiet } from '../quiet.ts'
import { Prompt } from './parts.tsx'

// The three checked question types. Each is mounted fresh per question (give it a `key`), reports the answer
// once via onAnswer, and calls onNext when the learner moves on.

interface QuestionProps {
  expressionId: string
  /** Distractors prefer already introduced Expressions. */
  introduced: Set<string>
  /** Fixed options (e.g. from a Learn plan); computed when omitted. */
  options?: string[]
  /** `read`: a Listen question was read in Quiet instead of heard, so it can't grade Listen. */
  onAnswer: (correct: boolean, read?: boolean) => void
  onNext: () => void
}

/** Heard Expressions: never a Korean option, since the learner never says them. */
const HEARD_IDS = catalog.filter((e) => e.heard).map((e) => e.id)

function useOptions(expressionId: string, introduced: Set<string>, fixed: string[] | undefined, korean: boolean) {
  // Computed once per question so options don't reshuffle while Progress updates. The answer's Illustration siblings
  // are never offered (they would also be correct). Korean options (Speak, See) never include a Heard Expression.
  const [options] = useState(() => {
    const siblings = activePack() ? [] : illustrationSiblings(expressionId)
    const excluded = new Set([...siblings, ...(korean ? HEARD_IDS : [])])
    // Options come from the course (src/catalog/inventory.ts) only: omitted and withheld Expressions are never offered.
    return fixed ?? choiceOptions(expressionById.get(expressionId)!, learnCatalog, excluded, introduced)
  })
  return options
}

function Choices({ options, answer, onPick, render }: { options: string[]; answer: string; onPick: (id: string) => void; render: (id: string) => ReactNode }) {
  const [picked, setPicked] = useState<string | null>(null)
  return (
    <div className="options">
      {options.map((id) => {
        const state = !picked ? '' : id === answer ? 'right' : id === picked ? 'wrong' : 'dim'
        return (
          <button
            key={id}
            type="button"
            className={`option ${state}`}
            disabled={!!picked}
            onClick={() => {
              setPicked(id)
              onPick(id)
            }}
          >
            {render(id)}
          </button>
        )
      })}
    </div>
  )
}

/** After answering: the full Expression with its picture and audio, Echo (when on), then Next. */
function Answer({ expressionId, onNext }: { expressionId: string; onNext: () => void }) {
  // On a small screen the card lands below the options; bring it into view (above the pinned Next).
  const card = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    card.current?.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'nearest' })
  }, [])
  return (
    <>
      <div className="answer" ref={card}>
        <Illustration expressionId={expressionId} size="small" />
        <ExpressionView expression={expressionById.get(expressionId)!} size="medium" />
        <PlayButtons expressionId={expressionId} />
      </div>
      <EchoBar expressionId={expressionId} />
      <button type="button" className="primary-action" onClick={onNext}>
        Next
      </button>
    </>
  )
}

const korean = (id: string) => <ExpressionView expression={expressionById.get(id)!} size="compact" showEnglish={false} />
const english = (id: string) => expressionById.get(id)!.english

/** English prompt → say it aloud (optionally Echo it) → pick the Korean → the phrase plays. */
export function SpeakQuestion({ expressionId, introduced, options: fixed, onAnswer, onNext }: QuestionProps) {
  const e = expressionById.get(expressionId)!
  const options = useOptions(expressionId, introduced, fixed, true)
  const [stage, setStage] = useState<'recall' | 'pick' | 'done'>('recall')
  return (
    <>
      <Prompt label={activePack() ? 'Say it' : 'Say it in Korean'} expressionId={expressionId}>
        <p className="english-prompt">{e.english}</p>
        {e.usageNote && <p className="muted small">{e.usageNote}</p>}
      </Prompt>
      {stage === 'recall' ? (
        <>
          {/* Optional: say it from memory and see how close it was, before picking. It never blocks moving on. */}
          <EchoBar expressionId={expressionId} hint="Say it from memory to check yourself" />
          <button type="button" className="primary-action" onClick={() => setStage('pick')}>
            I said it, show options
          </button>
        </>
      ) : (
        <Choices
          options={options}
          answer={expressionId}
          render={korean}
          onPick={(id) => {
            setStage('done')
            autoPlayClip(expressionId, 'normal')
            onAnswer(id === expressionId)
          }}
        />
      )}
      {stage === 'done' && <Answer expressionId={expressionId} onNext={onNext} />}
    </>
  )
}

/** The Clip plays → pick the English. In Quiet it is written instead, and stays written once it has been shown. */
export function ListenQuestion({ expressionId, introduced, options: fixed, onAnswer, onNext }: QuestionProps) {
  const options = useOptions(expressionId, introduced, fixed, false)
  const [done, setDone] = useState(false)
  const quiet = useQuiet()
  const [read, setRead] = useState(quiet)
  if (quiet && !done && !read) setRead(true)
  useEffect(() => {
    autoPlayClip(expressionId, 'normal')
  }, [expressionId])
  return (
    <>
      <Prompt label="What does it mean?" expressionId={expressionId}>
        {read && <ExpressionView expression={expressionById.get(expressionId)!} showEnglish={false} />}
        <PlayButtons expressionId={expressionId} size="large" />
      </Prompt>
      <Choices
        options={options}
        answer={expressionId}
        render={english}
        onPick={(id) => {
          setDone(true)
          onAnswer(id === expressionId, read)
        }}
      />
      {done && <Answer expressionId={expressionId} onNext={onNext} />}
    </>
  )
}

/**
 * The Illustration with its English meaning → pick the Korean → the phrase plays. The meaning is always shown: a line
 * drawing alone is too often ambiguous to answer from.
 */
export function SeeQuestion({ expressionId, introduced, options: fixed, onAnswer, onNext }: QuestionProps) {
  const e = expressionById.get(expressionId)!
  const options = useOptions(expressionId, introduced, fixed, true)
  const [done, setDone] = useState(false)
  return (
    <>
      <Prompt label="Which one matches the picture?" expressionId={expressionId}>
        <Illustration expressionId={expressionId} size="large" />
        <p className="see-meaning">{e.english}</p>
      </Prompt>
      <Choices
        options={options}
        answer={expressionId}
        render={korean}
        onPick={(id) => {
          setDone(true)
          autoPlayClip(expressionId, 'normal')
          onAnswer(id === expressionId)
        }}
      />
      {done && <Answer expressionId={expressionId} onNext={onNext} />}
    </>
  )
}

