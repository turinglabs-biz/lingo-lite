# 07: Check in at a hotel

**What to build:** Use the phrasebook and a short hotel unit to check in, confirm a room or checkout time, and understand a staff request.

**Blocked by:** 02: Train and Numbers prototype

**Status:** complete (automated and desktop Chromium gates; physical iPhone airplane-mode smoke and real-browser offline playback tracked separately)

- [ ] Show and play the reservation or check-in Expressions offline without a lesson gate. *(Desktop Chromium, fresh account, production build, loopback only: lookup, show cards and both speeds verified with zero lessons done. Offline: the production service worker serves every hotel Clip with the network off (`foundation-offline.mjs`, a simulated worker, not the browser UI). Real-browser offline: not run, because Playwright's Chromium never lets the service worker control the page; opt in with `HOTEL_REAL_OFFLINE=1`. Physical iPhone/airplane mode: not run.)*
- [x] Reuse courtesy and relevant numbers in a short reservation, ID, room or checkout-time exchange; add luggage storage only where useful.
- [x] Keep staff Expressions listen-only and expose Watch, Guided play, Free play and ungraded Repair; validate the Conversation graph and assets.

## Comments

### December 20 · Implementation

- **Conversation `ko-hotel-check-in`** (Essentials, topic Hotel). It is built from the original `hotel-check-in` script, without the breakfast and elevator lines. The original stays listed under More conversations. You hear 안녕하십니까 and greet the receptionist. You say you'd like to check in. You hear 예약하셨어요? and say you have a reservation. You hear 여권 보여 주시겠어요?, a Catch confirms it asks for your passport, and you hand it over. A Variant then either gives the room (Catch: 703, 7th floor) or says check-in is from three (Catch). In that branch you ask them to keep your luggage and hear 짐표 여기 있습니다. This is the one beat taken from `hotel-check-out`. Either way you ask the check-out time (Catch: 11 o'clock) and thank them. That is six Replies with the room and seven with the luggage.
- **Free play** also accepts `have-reservation` at check-in, which skips the reservation question, and `yes` for the reservation and the hand-over. Guided play marks all three wrong. Opposite and near-miss distractors: `check-out`, `checkout-time` and `no`, `its-okay`, plus `give-me-please` (asks for something instead of handing it over).
- **Staff lines are listen-only.** Every Line and Catch is a Heard Expression, none is a Reply or a distractor, and in the unit they have no Show action.
- **Unit `hotel`** (Start Here 8, after taxi). It reuses `hello`, `thank-you`, `once-more`, `slowly-please`, and from Numbers `sino-7` and `three-oclock`, all by id. New: `have-reservation`, `here-you-are`, `checkout-time`, with `check-in`, `yes` and `keep-luggage` in the groups. The checks use `room-heard` (listen) and `have-reservation` (say). Passing writes only `foundations: [hotel]`.
- **Lookup.** Pack aliases make `hotel` find `have-reservation` first, then `check-in`, `check-out`, `checkout-time` and `keep-luggage`. Search drops hyphens, so `check in` and `check out` as two words needed aliases. `booking`, `bags`, `luggage storage` and `front desk` also work. No alias is on a Heard Expression. The cards are ordinary show cards with no address field.
- **Audio.** No new text or audio, and no TTS call. Every Clip already exists in both Voices and at both speeds.
- **Test note.** 네 (`yes`) and 네 (`counter-four`) share Hangul. They are homographs, not a duplicate, and the reuse test exempts that pair explicitly.

### December 20 · Verification

- `npm test` 204/204, `npm run build`, `catalog:check` (17 Conversations, 3 Essentials, no problems) and `audio:check` (0 missing, 0 orphaned) all passed.
- `npm run test:hotel:browser` passed. It is new (`scripts/hotel-browser.mjs`), runs Chromium at 390×844, loopback only, and asserts no departure board in the signed-in app.
- `test:foundations:browser` passed, with 680 Start Here and Essentials Clips served offline by the simulated service worker, now including the hotel ones. `test:taxi:browser`, `test:meal:browser` and `test:train:browser` (train and offline shop) also passed.
- Not run: `HOTEL_REAL_OFFLINE=1` (real offline UI) and the physical iPhone portrait Safari / installed PWA airplane-mode smoke. Both are still pending.
