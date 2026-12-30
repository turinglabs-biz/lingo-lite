import { createContext, useContext } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, defaultSettings, type Settings } from './db.ts'

export const ReadOnlySettings = createContext(false)

export function useSettings(): Settings {
  const readOnly = useContext(ReadOnlySettings)
  return useLiveQuery(() => readOnly ? defaultSettings : db.settings.get('settings'), [readOnly]) ?? defaultSettings
}

export async function updateSettings(changes: Partial<Omit<Settings, 'id'>>) {
  const current = (await db.settings.get('settings')) ?? defaultSettings
  await db.settings.put({ ...current, ...changes })
}
