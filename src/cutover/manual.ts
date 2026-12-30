import Dexie from 'dexie'
import { MANUAL_SCHEMA } from './manifest.ts'

export function openManual(name: string) {
  const db = new Dexie(name, { chromeTransactionDurability: 'strict' })
  db.version(1).stores(MANUAL_SCHEMA)
  return db
}
