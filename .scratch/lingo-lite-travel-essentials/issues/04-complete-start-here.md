# 04: Complete Start Here

**What to build:** Build five short foundation lessons with real Korean text and audio so new learners are ready for travel practice.

**Blocked by:** 02: Train and Numbers prototype

**Status:** complete (automated and desktop browser gates; physical iPhone release smoke tracked separately)

- [x] Recommend greetings and politeness first, then dedicated counting, then days/times, months/dates and useful sentence patterns in the agreed order.
- [x] Counting covers 0–20, useful tens through 100 and how to form intermediate values, using Korean number systems in context. Foundation-only items do not expand the lookup core.
- [ ] ~~Native review approves added text, usage notes and normal/slow clips.~~ Replaced on December 20 by an owner decision: AI-drafted text and AI TTS, no native review ([ADR 0006](../../../docs/adr/0006-ai-start-here-content-without-native-review.md)). All 192 Clips must pass the publication gate. All five lessons work offline with a listen check and a show/say check.
- [x] Passing both checks advances the recommendation; learners can retry or jump ahead without auto-completing earlier steps. Reviewed Expressions retain their own scheduling behavior; browsing/reference does not schedule them.

## December 19 · Private preview checkpoint

- Browsing and practice remain directly available. The private preview now orders all five foundations, offers both checks where coverage supports them, and keeps progress local to the preview session; it does not change Expression review schedules.
- Numbers is explicitly a sample and cannot complete the full lesson. Months and dates is reference only. Days uses current relative-time recordings and does not claim weekday coverage.
- See the [native review and recording packet](../korean-foundations-native-review.md). Native approval and missing clips block completion of this ticket; the remaining tickets have not been started.
- Verification: all 157 tests, both builds, catalog/audio checks, offline simulation (327 cached files, 320 clips and byte ranges), and Chrome at 390×844 passed. Browser checks exercised the lesson order, retry, sample/reference limits, early lookup, and the previous Train and Shop flows.

## Comments

### December 20 · Owner decision and generation checkpoint

- **Owner decision (Jakub, December 20).** “We don’t have native speaker so we will go without review and we will trust AI TTS model.” This is recorded as `decision` in `scripts/foundation-review.ts` and in [ADR 0006](../../../docs/adr/0006-ai-start-here-content-without-native-review.md): `nativeReview: 'none'`, AI-drafted text, AI TTS. It names no reviewer and records no approval. The publication gate is separate. It requires all 192 Clips, matching provenance in `catalog/foundation-audio-provenance.json` and a recorded `publication` revision.
- **AI sanity pass, not native review.** See the [packet](../korean-foundations-native-review.md#owner-decision-path--december-20). One Romanization fix (`che-keu-a-u-tae-yo`) and one prompt fix (“Ask whether check-in is on July 15.”). No Hangul changed. Pharmacy and Help safety wording remains out of scope for this decision.
- **Scoped generator.** `scripts/foundation-audio.ts` covers only the 48 drafts in the two existing Voices (`minimax/speech-2.8-turbo`, Korean_CalmLady and Korean_CalmGentleman). It shares `scripts/voice-sources.ts` with `scripts/audio.ts` and leaves Catalog Clips, `catalog/audio-manifest.json`, IDs and slugs untouched. The dry run lists all 96 request bodies, sends nothing and reads no key. A fake service tested the generator: request contents, resume after failure, no staging on failure, no overwrite, request cap, provenance and tamper detection. The audio checks pass on all 684 existing Catalog pairs.
- **Real generation and verification complete.** OpenRouter returned 96 normal-speed recordings; FFmpeg produced 96 slow variants. All 192 passed provenance, decode, level and duration checks, and the publication revision enables all five lessons. 177 tests, Catalog/audio checks, production build, offline worker simulation, app Chromium playback/progression and Train and Shop browser checks passed. No native review or physical iPhone check was performed. Ticket 05 is next.

### December 19 · App implementation, still in progress

- The normal app now recommends Start Here on Home with all five lessons directly available under Topics. The existing Learn, review, Focus, Conversations, Phrasebook and installed entry remain available. No change to the private Train preview or landing page.
- A dedicated Dexie table stores a completed lesson only after a successful listen and say check. Reset Progress clears it. These checks do not grade Expressions, create sessions or add to Stats. The earliest unfinished lesson remains recommended after a jump.
- Greetings and sentence patterns use existing Catalog recordings. Numbers, days and dates allow practice without completion. The numeric guide steps through 0–20, tens to 100 and 21, 34, 58. Individual recorded components are labelled separately. The complete course, including weekday and booking checks and optional month drills, is tested with draft text outside the shipped app.
- Pending [native review](../korean-foundations-native-review.md) and [48 new lines / 192 MP3s](../foundation-recordings.csv). No approval or new recordings supplied. No ticket dependency changes. Ticket 05 remains next in the requested sequence.
- Local verification passed 172 tests, production build, Catalog and audio checks. 136 existing voice/text pairs matched their source manifest. The generated production worker served the app entry and all 272 available foundation Clips byte-for-byte offline in simulation.
- The production-build Chromium smoke passed online: first entry, Shows, both playback speeds, retries, save/reset and a simulated installed entry. The separate offline worker test serves 272 existing Clips with networking disabled. This running Chromium did not hand control to the active service worker in either the previous or the new build; no browser offline reload pass is claimed. Use `FOUNDATIONS_REAL_OFFLINE=1 npm run test:foundations:browser` for the additional real offline browser check, and smoke the changed labels and new Clips on iPhone at release.
