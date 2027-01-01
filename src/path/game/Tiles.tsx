// A row of split flaps, as on the landing's board (src/welcome/). Each one turns once from its old face to its new one.
// Without motion the new faces are simply there. Decoration: the caller says the same in text.

function Tile({ face, old, order }: { face: string; old: string; order: number }) {
  if (face === ' ') return <span className="tile-gap" />
  return (
    <span className="tile" style={{ '--order': order } as React.CSSProperties}>
      <span className="tile-half upper"><i>{face}</i></span>
      <span className="tile-half lower"><i>{face}</i></span>
      {old !== face && (
        <>
          <span className="tile-half lower tile-old"><i>{old}</i></span>
          <span className="tile-leaf">
            <span className="tile-half upper"><i>{old}</i></span>
            <span className="tile-half lower"><i>{face}</i></span>
          </span>
        </>
      )}
    </span>
  )
}

export function Tiles({ text, from = '', lang, className = '' }: { text: string; from?: string; lang?: string; className?: string }) {
  const before = from.padStart(text.length)
  return (
    <span className={`tiles ${className}`} lang={lang} aria-hidden="true">
      {[...text].map((face, i) => <Tile key={i} face={face} old={before[i] ?? ' '} order={i} />)}
    </span>
  )
}
