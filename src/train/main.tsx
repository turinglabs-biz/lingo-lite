import { createRoot } from 'react-dom/client'
import { Preview } from './Preview.tsx'
import { base } from './offline.ts'
import './train.css'

if (import.meta.env.BASE_URL === base) {
  const installed =
    location.hash === '#phrases' ||
    matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  createRoot(document.getElementById('root')!).render(<Preview installed={installed} shop={location.hash === '#shop'} />)
}
