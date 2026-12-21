import { bootPack } from './packs/boot.ts'
import './styles.css'

// The language pack is picked before any module that reads the Catalog loads (src/packs/active.ts), so the rest of the
// app is imported only once it is in place. Korean, the default, needs no pack files.
bootPack().then(() => import('./start.tsx'))
