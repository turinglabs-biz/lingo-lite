import { illustrationSvg } from '../../catalog/illustrations.ts'
import { activePack } from '../packs/active.ts'

// Illustrations follow the Korean Catalog by id. A downloaded pack has none, so a shared id never shows Korean's drawing.
const drawn = !activePack()

/** An Expression's Illustration, inline so it follows the theme's colors. */
export function Illustration({ expressionId, size = 'medium' }: { expressionId: string; size?: 'small' | 'medium' | 'large' }) {
  const svg = drawn ? illustrationSvg(expressionId) : undefined
  if (!svg) return null
  return <span className={`illustration ${size}`} dangerouslySetInnerHTML={{ __html: svg }} />
}
