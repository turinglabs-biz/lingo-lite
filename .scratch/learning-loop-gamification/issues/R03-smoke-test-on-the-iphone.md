# R03: Smoke-test on Jakub's iPhone

**Spec:** [Sequential Plan R03](../spec.md#sequential-plan), [validation gate](../spec.md#validation-gate-o9), M01, M15, M16

**What to do:** About 20 minutes on a real iPhone, to catch what Playwright WebKit can't show.

**Blocked by:** R02

**Blocks:** Intermediate gate waived for R09 by Jakub. R14 still gates release.

**Status:** deferred. The checklist remains open and requires Jakub and separate approval for the certificate below.

**Needs:** The iPhone and the Mac on the same private Wi-Fi, and a temporary certificate on the iPhone, removed afterwards. The [HTTPS route](../proposals/R03-pilot-protocol.md#4-test-access-without-public-deployment) has never been run, so rehearse it first. The preview only starts on a private IP address, which that route uses.

**Checklist, in portrait Safari and again installed.** Leave blank until observed.

- [ ] Installs as "Lingo Preview", separate from the real app
- [ ] A full lesson with sound; Normal and Slow both play to the end
- [ ] A full lesson in silent, on fresh storage
- [ ] Time per lesson, against the 2–4 minute target
- [ ] One daily credit, still there after force-close
- [ ] Airplane mode, force-close, reopen: a lesson and a phrase not played before both work
- [ ] Help and back to the same question
- [ ] Restroom, card payment, station and repeat: right show card within 10 seconds each
- [ ] Largest text size: nothing clipped or unreachable
- [ ] VoiceOver: each question and its feedback read once, no answer read early

Record iOS version, build and each barrier. Watching one to three other people is optional and proves nothing about learning.

## Comments

- 2026-12-29: Replaces the 20-person pilot. Deferred by Jakub until before content expansion (R09).
- 2026-12-29, R07A checkpoint: Jakub deferred the intermediate device smoke past the R09 gate. Browser fixtures leave physical Safari, installed, audio, timing and accessibility evidence open. R14 still requires the exact release candidate upgrade and offline rehearsal in physical iPhone Safari and the installed app on disposable data, with separate release approval. [R14 requirements](../spec.md#sequential-plan)
