# R01A: Prove the old-shell fence

**Spec:** [Sequential Plan R01](../spec.md#sequential-plan), M17, "One-time launch reset"

**What to build:** Evidence, on disposable storage, that no shipped copy of the app can write or recreate legacy learning history once the proposed fence is in place, and that protected settings survive intact.

**Blocked by:** None

**Blocks:** R01B, R01C, R02

**Status:** done

**Evidence:** [evidence/R01A](../evidence/R01A/README.md)

**Model:** Opus

**Candidate:** New-epoch data uses new database names. Each legacy database name becomes a database with zero object stores at native version 1,000,000. Protected rows are copied first, then compared again inside the same upgrade transaction that deletes the stores. Fallback, only if this fails: legacy store names kept with an incompatible key.

**Scoped override:** ADR 0007, database names only (`lingo-lite`, `lingo-lite.pack.<id>`). One database per pack stays. R13 records the final decision.

**Out of scope:** Wiring anything into the app, the learner notice, final recovery and the production cutover (R12), any real learner data.

**Acceptance criteria:** on Chromium and Playwright WebKit, three consecutive clean runs, asserting on IndexedDB directly.

- [x] F1. Negative controls: a version bump alone, and deleting the stores alone, are each shown to fail against the shipped shell.
- [x] F2. A tab open mid-lesson during the fence lands no later answer, finish, Focus, Settings or Reset write.
- [x] F3. A write racing the fence is either deleted with the rest or fails.
- [x] F4. Reloading or restarting each old shell recreates no store and leaves the version unchanged.
- [x] F5. The same holds for a service-worker-cached old shell with the server off.
- [x] F6. Shipped Dexie used directly (unversioned reopen, schema 8, delayed bulk write) cannot write.
- [x] F7. Dormant pack databases are found, emptied and fenced. A known name that never existed is fenced first and the Lab build cannot create it.
- [x] F8. `settings`, `focus` and `ignored` equal their originals, including a Focus change made between copy and fence. localStorage and Cache Storage are unchanged.
- [x] F9. Killing the browser before and after each step: retry completes, never clears new data and never reports Ready early.
- [x] F10. A connection that refuses to close gives a blocked state. Retry works once it closes.
- [x] F11. An old shell that reconnects loads a newer build through its service worker.
- [x] F12. New-epoch rows survive everything the old shells do.

Anything an engine cannot run is recorded as unproven. If F2, F3, F4, F6 or F7 cannot run on WebKit, R02 stays blocked.

**Handed to R12:** An old shell after the fence cannot study or write. Its blank or broken screen is a tolerated consequence for incompatible stale copies, not a desired experience. R12 must make the notice and the final recovery path explicit, and repeat the proof for the production cutover and for every shell released before then.

**Not provable here:** iPhone Safari, the installed PWA, storage eviction and suspended tabs. Playwright WebKit is not iOS Safari.

## Comments

- 2026-12-28: Jakub approved this feasibility proof on disposable storage only. R01B and R01C may start only after it passes. R02 is not authorized. No commit, push or deploy.
- 2026-12-28: F1–F12 passed in three consecutive runs on Chromium and Playwright WebKit. The fallback was not needed. F2's finish write was refused through the shipped Dexie, not by pressing finish, because the old lesson screen goes blank first.
- 2026-12-28: For R12: the release worker must use `skipWaiting` and `clientsClaim`. Today's configuration keeps a newer build waiting until every open copy is closed.
- 2026-12-28: Closed. Jakub ran the refused checks and all passed: `catalog:check`, `audio:check` (390 expressions × 2 voices × 2 speeds, zero missing or orphaned), `test:packs:browser` (offline switching, download interruption and retry, isolated pack), `test:landing:browser` (entry, 320–3440 wide, zoom 150/200%, reduced motion, gold lookup). Limitations stand: a fenced old shell is blank; a real iPhone and suspended tabs are not proven; the old Finish write was refused only through the shipped Dexie; the rebuilt shells were not byte compared with the live build.
