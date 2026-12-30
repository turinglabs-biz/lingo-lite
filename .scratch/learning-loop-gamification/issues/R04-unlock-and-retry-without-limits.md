# R04: Unlock and retry without limits

**Spec:** [Sequential Plan R04](../spec.md#sequential-plan), "Progression", "Retest availability", M02, M03, required-path part of M12

**What to build:** A failed lesson can be reviewed and retried with a different checked form, as often as wanted. A pass is kept for good. Only unlocked lessons can start.

**Blocked by:** R02, R02A (done)

**Status:** done (2026-12-29)

**Evidence:** [evidence/R04](../evidence/R04/README.md)

**Scoped overrides**

- R02's "No retest until R04" is replaced by this ticket.
- Still a private slice (`LINGO_LOOP=1`), new preview databases only. No release or destructive action.

**Choices made here**

- A retry uses the form after the last one the learner answered anything in, skipping the last finished form. Leaving a retry half done therefore can't replay the answers just seen.
- A form met before has its choices reshuffled. Check order stays as checked, because it carries the leak rules.
- Only a lesson with no finish teaches its phrases again. A retry explains the misses first instead.
- The preview has one lesson, so locking and successors are shown with made-up lesson lists in unit tests.

**Out of scope:** Pausing and resuming a retest (M03's resume, R05). Self-rating (no flow exists yet, so nothing can raise a score). More lessons (R09).

**Acceptance criteria**

"Browser" means `npm run test:loop:browser`.

- [x] Exactly 80% passes, rounding never does, and five checks are refused. *Unit*
- [x] A failed lesson earns daily credit, shows the threshold and offers "Review and retry". The review names every missed phrase and why. *Browser: `retest`*
- [x] Both retest forms, then a third and a fourth retry, all start, with no changed earlier score and no second credit or celebration on one date. *Browser: `retest`; unit: rotation*
- [x] A retry teaches nothing again and never reviews a phrase the lesson tests. *Unit*
- [x] Leaving a half-answered retry gives a different form next time. *Browser: `retest`; unit*
- [x] A revisit below 80% keeps the pass and says so. *Browser: `revisit`; unit*
- [x] A locked lesson stays locked until the one before it is passed, and the path names its prerequisite. *Unit: fixtures. `startRun` refuses a locked or unknown lesson, but no test calls it with one, because the preview has no second lesson*
- [x] Every form still covers every skill in both modes. *Unit: `lesson-map.test.ts` (unchanged)*
- [x] Unit tests, both builds, all browser suites pass.

## Comments

- 2026-12-29: Closed on root's verification.
