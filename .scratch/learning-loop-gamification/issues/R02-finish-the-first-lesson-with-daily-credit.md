# R02: Finish the first lesson with daily credit

**Spec:** [Sequential Plan R02](../spec.md#sequential-plan), M01, M02, first-slice M07

**What to build:** In a private build, Korean Continue opens the first lesson and ends in a saved finish, a true score and one daily credit.

**Blocked by:** R01A, R01B, R01C (done)

**Status:** done (2026-12-29). [R02A](R02A-isolate-the-preview-and-drop-ignore.md) has run and passed. "Announced once" stays open in R03.

**Evidence:** [evidence/R02](../evidence/R02/README.md)

**Model:** Opus

**Scoped overrides (approved 2026-12-29)**

- Private slice, off by default (`LINGO_LOOP=1`), new epoch databases only. No product-rule change, release or destructive action.
- A failed attempt shows the true score, the 80% expectation and “Done for now”. No retest until R04.
- ~~An Ignored required Expression is taught and tested with its note. Ignored Expressions are never wrong options.~~ Superseded by O8: the relaunched app has no Ignore.
- The English scenes are working pilot copy only.

**Acceptance criteria**

Ticked means shown by a check that ran. “Browser” means `npm run test:loop:browser` covers it; all 32 scenario runs passed after R02A (see the evidence).

- [x] Journey (M01): empty start to saved finish, with sound and silent, one celebration and a clear exit. *Browser*
- [x] Scoring (M02): 7/8, 8/10 and 5/6 pass; 6/8 and 4/6 fail; five checks refused; 6, 8 and 10 checks leave room for 3, 2 and 0 reviews.
- [x] Evidence rules (M02): Help earns nothing and grades nothing; reviews never change the score; only recall can grade in this lesson.
- [x] The same evidence rules as saved, including a switch to silent. *Browser*
- [x] Daily credit (M07): two tabs on one run, two runs on one date, a crash between the two saves, and midnight. *Browser*
- [x] A failed save offers “Retry save” and neither loses nor doubles an answer. *Browser*
- [x] Accessibility: keyboard only, visible focus, large text, reduced motion. *Browser*
- [ ] Feedback announced once. *Moved to R03's VoiceOver pass; doesn't block this ticket. No screen reader has been used*
- [x] No option or Korean answer is on the page before think-or-say, or before the recording ends (first render only; the rest is *Browser*).
- [x] Current Progress is identical before and after. *Browser*
- [x] The default build contains no learning-loop code, style or database name.
- [x] Existing browser tests still pass on the default build. *Nine default suites*
- [x] No Heard or withheld wrong option, in every form.
- [x] Ignored never blocks the lesson. *Settled by O8: there is no Ignore. Shown by R02A.*

## Comments

- 2026-12-29: Approved as the private first slice. No commit, push, deploy, real data or provider. R03 and R04 wait until people and devices can be observed.
- 2026-12-29: Built. Running the browser script needs an approval this session did not have.
- 2026-12-29: Root's run stopped on a JSON import before any browser started. Fixed, with other faults found by reading. Still not rerun: `npm run test:loop:browser` and `npm run test:help:browser` were refused here.
- 2026-12-29: Verified locally (reported, not rerun here): 372 unit tests, both builds, 28 of 28 private browser scenarios after harness repair, all nine default suites. Still open on the product decision. R03 [pilot protocol](../proposals/R03-pilot-protocol.md) proposed; no session held.
- 2026-12-29: Jakub removed Ignore and approved the practical gate. R04–R08 may proceed with R03 deferred until before R09. Closing waits on R02A's test run.
