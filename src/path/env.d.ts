/** The learning loop is in this build: every build and every unit test (vite.config.ts). Plain Node scripts have no flag. */
declare const __LEARNING_LOOP__: boolean
/** The one-time relaunch is in this build: the release and the test fixture, not the private preview (LINGO_LOOP=1). */
declare const __R12_ENABLED__: boolean
/** The read-only recovery build. */
declare const __R12_RECOVERY__: boolean
/** Only in the test fixture. */
declare const __R12_FIXTURE__: { origin: string; token: string } | null
