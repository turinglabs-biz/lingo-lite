// Where the one-time relaunch may run. It deletes learning history for good, but only after the learner accepts the
// notice (src/cutover/transition.ts). The released app runs at any address. The test fixture (LINGO_R12_PORT and
// LINGO_R12_TOKEN, vite.config.ts) runs at one loopback address, and only in tabs the test has marked.
export function cutoverAllowed() {
  if (!__R12_FIXTURE__) return true
  try {
    return location.origin === __R12_FIXTURE__.origin && sessionStorage.getItem('lingo-r12-fixture') === __R12_FIXTURE__.token
  } catch {
    return false
  }
}
