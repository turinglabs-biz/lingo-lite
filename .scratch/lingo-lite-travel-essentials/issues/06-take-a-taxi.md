# 06: Take a taxi

**What to build:** Quickly show a driver a destination and then practice a short exchange using greetings and polite requests already learned.

**Blocked by:** 02: Train and Numbers prototype

**Status:** complete (automated and desktop Chromium gates; physical iPhone airplane-mode smoke and real-browser offline playback tracked separately)

- [ ] From zero completed lessons, open a taxi show card and play both speeds offline. *(Desktop Chromium, fresh account, production build, loopback only: lookup and both speeds verified. Offline: the production service worker serves every taxi Clip with the network off (`foundation-offline.mjs`). Real-browser offline: not run, because Playwright's Chromium never lets the service worker control the page; opt in with `TAXI_REAL_OFFLINE=1`. Physical iPhone/airplane mode: not run.)*
- [x] In the guided unit, reuse core courtesy and practice confirming a destination, hearing an ETA or asking to stop; use a practical address-show flow.
- [x] Offer Watch, Guided play, Free play and Repair with valid alternate turns and no change to Expression schedules.

## Comments

### December 20 · Implementation

- **Conversation `ko-take-taxi`** (Essentials, built from the original `taxi` script with the chatter cut). Greet the driver, hear 어디로 가세요?, show the address, then a Catch confirms the driver's 네, 알겠습니다. A Variant either asks how long (with an ETA Catch) or goes straight to 어디서 내려 드릴까요?. Then ask to stop and thank them. That is five Replies with the ETA and four without. Free play also accepts `to-seoul-station` (naming the place) and `over-there` (pointing). Guided marks both wrong. No goodbye is graded, since either 안녕히 can fit when both of you leave.
- **Unit `taxi`** (Start Here 7, after the meal unit). It reuses `hello`, `thank-you`, `once-more` and `slowly-please` by id. New: `to-this-address`, `how-long`, `stop-here`. The checks use `twenty-minutes-heard` (listen) and `to-this-address` (say). Passing writes only `foundations: [taxi]`.
- **Address card.** On `to-this-address` (pack data in `src/catalog/lookup.ts`), the show card has Add the address. The traveller's address is shown large under the phrase. It is kept in memory only, shared by the Phrasebook and the unit, never saved and gone on reload.
- **Lookup.** Pack aliases make `taxi` find `to-this-address` first, then `stop-here`, `taxi` and `how-long`. Other queries that work: `destination`, `drop me off`, `pull over`, `eta`.
- **Audio.** No new text or audio. Every Clip already exists in both Voices and at both speeds.

### December 20 · Verification

- `npm test` 195/195, `npm run build`, `catalog:check` (16 Conversations, 2 Essentials, no problems) and `audio:check` (0 missing, 0 orphaned) all passed.
- `npm run test:taxi:browser` (new, `scripts/taxi-browser.mjs`, Chromium at 390×844, loopback only) passed.
- `test:meal:browser`, `test:foundations:browser` (now including the Essentials Clips offline) and `test:train:browser` passed.
