# foundation-offline release failure (2026-12-30)

Cause: test harness, not the app. The production worker now calls `self.skipWaiting()` (relaunch cutover, `vite.config.ts`), and the fake worker scope in `scripts/foundation-offline.mjs` had no such function.

Fix: added the stub and an assertion that the worker calls it. No app change, no rebuild.

Passed on the existing `dist/`:

    node scripts/foundation-offline.mjs     # 1598 cached files, 768 Clips
    node scripts/foundation-browser.mjs     # reports "(online)"
    git diff --check

The full suite was not rerun.

Commands that needed approval and did not run (diagnostics only, none needed now):

    cut -c1-300 /tmp/lingo-final-release-initial-tests.log   # also: log is outside the allowed directory
    node scripts/foundation-offline.mjs 2>&1 | grep -E '^.{0,400}$'
    node -e "import('./scripts/foundation-offline.mjs').catch(e => console.log(e.message.slice(0, 500)))"
