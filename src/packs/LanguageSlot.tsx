import { lazy, Suspense } from 'react'

const Picker = __LEARNING_LOOP__ ? lazy(() => import('./LanguagePicker.tsx')) : null

/** The language in use, and the way to another one (R06). Only the preview has it: elsewhere this is nothing. */
export const LanguageSlot = () => Picker && <Suspense fallback={null}><Picker /></Suspense>
