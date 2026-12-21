import { useId, useState } from 'react'
import type { Expression } from '../catalog/index.ts'
import { addressCards } from '../catalog/lookup.ts'
import { targetLang } from '../packs/active.ts'
import { Illustration } from './Illustration.tsx'
import { PlayButtons } from './PlayButtons.tsx'

export function ShowCard({ expression: e, onClose }: {
  expression: Pick<Expression, 'id' | 'english' | 'hangul' | 'romanization'>
  onClose: () => void
}) {
  return (
    <section className="show" onClick={() => onClose()}>
      <Illustration expressionId={e.id} size="large" />
      <p className="show-hangul" lang={targetLang()}>
        {e.hangul}
      </p>
      {e.romanization !== e.hangul && <p className="show-rom">{e.romanization}</p>}
      <p className="show-en">{e.english}</p>
      <div onClick={(ev) => ev.stopPropagation()}>
        <PlayButtons expressionId={e.id} size="large" />
      </div>
      {addressCards.has(e.id) && <Destination />}
      <p className="muted small">Tap anywhere to close</p>
    </section>
  )
}

// The address stays in memory only while the app is open, shared by every address card. It is never saved or sent.
let destination = ''

/** The traveller's own address, typed or pasted, shown large under the phrase for the driver to read. */
function Destination() {
  const [address, setAddress] = useState(destination)
  const [editing, setEditing] = useState(false)
  const field = useId()
  const save = (value: string) => {
    destination = value
    setAddress(value)
  }
  return (
    <div className="show-destination" onClick={(ev) => ev.stopPropagation()}>
      {editing ? (
        <>
          <label htmlFor={field}>Address to show</label>
          <textarea id={field} value={address} rows={3} autoFocus placeholder="Type or paste it, in Korean if you have it"
            onChange={(ev) => save(ev.target.value)} />
          <button type="button" className="primary-action" onClick={() => { save(address.trim()); setEditing(false) }}>
            Show the address
          </button>
        </>
      ) : address ? (
        <>
          <p className="show-address">{address}</p>
          <button type="button" className="secondary-action" onClick={() => setEditing(true)}>Change the address</button>
        </>
      ) : (
        <button type="button" className="secondary-action" onClick={() => setEditing(true)}>Add the address</button>
      )}
    </div>
  )
}
