// The build puts the published Start Here lines into the app (vite.config.ts). A script that Node runs directly imports
// this before src/path/lesson.ts to have them too.
import { publishedFoundations } from './foundation-review.ts'

Object.assign(globalThis, { __FOUNDATION_TERMS__: publishedFoundations() })
