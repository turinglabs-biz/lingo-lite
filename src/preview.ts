// The learning loop is in every build. The release (src/cutover/) keeps the plain names. The private preview
// (LINGO_LOOP=1, vite.config.ts) is disposable and must never read or change the live app's data, so it keeps everything
// it stores under names of its own and runs only on a private address.
const relaunch = typeof __R12_ENABLED__ !== 'undefined' && __R12_ENABLED__

/** The learning loop is in this build. Scripts that load the app's modules without Vite have no flag. */
export const PREVIEW = typeof __LEARNING_LOOP__ !== 'undefined' && __LEARNING_LOOP__

/** The preview's own name for something the live app stores. No two live names share one. */
export const previewName = (name: string) =>
  /^lingo-lite(?![a-z])/.test(name) ? name.replace('lingo-lite', 'lingo-lite-preview') : `lingo-lite-preview.${name}`

/** The name this build uses for a database, a localStorage key or a cache. */
export const stored = (name: string) => (PREVIEW && !relaunch ? previewName(name) : name)

/**
 * This computer or a private network. Names can't keep a preview's service worker apart from another app's on the same
 * address, so the preview starts nowhere public, the live site included.
 */
export const isPrivateHost = (host: string) =>
  host === 'localhost' ||
  host === '[::1]' ||
  /^(127|10)(\.\d{1,3}){3}$/.test(host) ||
  /^192\.168(\.\d{1,3}){2}$/.test(host) ||
  /^172\.(1[6-9]|2\d|3[01])(\.\d{1,3}){2}$/.test(host)
