import { useState } from 'react'
import { HelpDialog } from '../help/Help.tsx'
import { ReadOnlySettings } from '../settings.ts'
import { Phrasebook } from '../screens/Phrasebook.tsx'

export function TransitionReference({ missing }: { missing?: string }) {
  const [help, setHelp] = useState(false)
  return <ReadOnlySettings.Provider value={true}>
    {missing && <p>{missing} is unavailable. Showing built-in Korean reference.</p>}
    <button className="secondary-action" onClick={() => setHelp(true)}>Help</button>
    {help && <HelpDialog onClose={() => setHelp(false)} />}
    <Phrasebook topic={null} onTopicChange={() => {}} readOnly />
  </ReadOnlySettings.Provider>
}
