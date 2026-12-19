import type { Expression } from '../catalog/index.ts'
import { Illustration } from './Illustration.tsx'
import { PlayButtons } from './PlayButtons.tsx'

export function ShowCard({ expression: e, onClose }: {
  expression: Pick<Expression, 'id' | 'english' | 'hangul' | 'romanization'>
  onClose: () => void
}) {
  return (
    <section className="show" onClick={() => onClose()}>
      <Illustration expressionId={e.id} size="large" />
      <p className="show-hangul" lang="ko">
        {e.hangul}
      </p>
      <p className="show-rom">{e.romanization}</p>
      <p className="show-en">{e.english}</p>
      <div onClick={(ev) => ev.stopPropagation()}>
        <PlayButtons expressionId={e.id} size="large" />
      </div>
      <p className="muted small">Tap anywhere to close</p>
    </section>
  )
}
