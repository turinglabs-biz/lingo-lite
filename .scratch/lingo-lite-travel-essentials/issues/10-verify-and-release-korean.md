# 10: Verify and release Korean

**What to build:** Verify the complete Korean relaunch as a fresh travel and learning experience and prepare it for an authorized rollout.

**Blocked by:** 04: Complete Start Here, 05: Order food or drinks, 06: Take a taxi, 07: Check in at a hotel, 08: Ask for help at a pharmacy, 09: Complete Quick Phrases and Help

**Status:** Korean code complete, ready for owner review. Physical iPhone and five-person timing evidence remains pending. Earlier implementation no-go was resolved; see the final code gate below.

- [ ] Confirm all five foundations, six guided units with matching Conversations, reviewed text/audio, and no legacy screens or migration. The basic pharmacy unit and Conversation are accepted without native review by owner decision (Ticket 08). Do not record or claim a review for them. Keep the existing signed-in app shell, navigation, saving and offline behavior; independently revert the signed-out landing, signed-in styling and content changes.
- [ ] Run restroom, card payment, station and repeat tasks with five unfamiliar participants: four of five per task reach the usable result in under ten seconds from ready home. The allergy task, and its rule that an unsafe allergy result blocks release, is deferred outside this release with the allergy content (Ticket 08). It does not block this release.
- [ ] Test portrait Safari and installed PWA on a real iPhone, both audio speeds offline, Help from active screens, VoiceOver/large text and reduced motion. Verify direct access works before lessons and progress stays separate from lookup.
- [ ] Verify that signed-out visitors see the board on the public landing only, with broadly useful phrases. Signed-in sessions and installed-app entry bypass it. Verify landing-aligned colors without changing familiar screen structure or requiring a reinstall.
- [ ] Verify learned counts and qualifying practice time/streak on Korean, and that reuse, repeat reviews and browsing do not inflate them. Record the go/no-go evidence before any separately authorized production release.

## Comments

### December 21 · Release-candidate audit

Candidate: the working tree, with the French reversal staged. Its code equals `b469abf` (Ticket 11). French is deferred (Ticket 12). No code, content or audio was changed in this audit.

**Box 1: content and screens.**

- **Five foundations: yes.** In order: Say these first, Numbers, Days and relative time, Months and dates, Build a useful sentence (`src/foundations/course.ts`). The publication revision is recorded, so none of them shows the "still needs recordings" text. Courtesy comes first: lesson 1 is greetings, thanks, attention, help, repeat and slow down. Numbers is next and is directly reachable.
- **Six guided units with matching Conversations: no, four.** The app has Order food or drinks (`ko-order-food`), Take a taxi (`ko-take-taxi`), Check in at a hotel (`ko-hotel-check-in`) and the basic pharmacy unit (`ko-pharmacy-help`). `catalog:check` reports "18 Conversations (4 Essentials)".
  - **Missing:** Find the right train or exit, and Buy and pay at a shop. They exist only in the private `/train-preview/` prototype (`ko-train-preview` in `src/train/content.ts`, `ko-shop-and-pay` in `src/train/checkout.ts`; Tickets 02 and 03). Ticket 02 calls that prototype a historical test artifact. No ticket moved them into the app.
  - In the app, a learner can practise these tasks only through the original `subway`, `asking-the-way` and `convenience-store` scripts under More conversations.
- **Pharmacy: basic scope.** Find a pharmacy, ask for help, one symptom and since when, ask to repeat. It is accepted without native review by owner decision (Ticket 08). No review is claimed or recorded, and `nativeApprovals` is empty. 14 Expressions and the original `pharmacy` script are withheld.
- **Legacy screens: partly open.** There is no migration and no legacy banner, shortcut or cohort. But two kinds of original content are still reachable:
  - 13 original scripts are listed and playable under More conversations. Tickets 05 to 07 kept them on purpose. The spec says no original script is made playable.
  - Learn batches and Topics still draw from the whole public Catalog: 328 Expressions, 22 batches. Ticket 09 records this. So omitted items, such as `keep-up-good-work`, `ticket-to-busan` and `gift-wrap-heard`, can still be introduced through Learn. Search, browse, Quick Phrases and Help are core-only.
  - Both are known, documented states. Neither is a regression from Ticket 11. Closing either changes what existing learners see, so each needs an owner decision.
- **Shell kept.** The signed-in layout, navigation, saving and offline flow are unchanged. Each change is still reviewable on its own: landing (`38cf310`), styling, content.

**Boxes 3 to 5, where code can check them.**

- **Landing:** the board shows only to signed-out visitors, with Korean basics, and is static under reduced motion. Started, returning, installed (both detection paths) and `?start` entries bypass it. The landing loads no pack. The app uses the landing palette, and no board renders in the app.
- **Audio:** real existing Clips, normal and slow, from both Voices. No new audio and no TTS call.
- **Stats:** one aggregate Stats view and one streak. Phrases are counted once, on first Learned. Reuse, repeat reviews, browsing, lookup, Help and lesson checks do not add to the counts.

**Automated gates, run in this session.**

| Gate | Result |
| --- | --- |
| `npm test` | 265/265 passed, 35 files. Same count as the Ticket 11 gate. |
| `npm run build` | Passed. Existing >500 kB chunk warning. 1582 precache entries. |
| `npm run build:packs` | Passed. Lab pack, 77 files. |
| `catalog:check` | Passed. 342 Expressions, 18 Conversations (4 Essentials), 14 withheld Expressions, 1 withheld Conversation, 17 listed. |
| `audio:check` | Passed. 390 × 2 Voices × 2 speeds, 0 missing, 0 orphaned. |
| `audio:foundations:verify` | Passed. 192 Start Here Clips match provenance. Revision `0e642667…` is recorded. |
| `foundation-offline.mjs` | Passed. Offline entry, 1577 cached files, 724 Start Here and Essentials Clips. |
| `foundation-browser.mjs` | Passed. |
| `meal-browser.mjs`, `taxi-browser.mjs`, `hotel-browser.mjs`, `pharmacy-browser.mjs` | Passed. |
| `help-browser.mjs` | Passed. 390×844 and 320×568, Help reachable from 21 screen states. |
| `landing-browser.mjs` | Passed. |
| `packs-browser.mjs` | Passed. Offline switching, interrupted download and retry, shared Stats. |
| `test:train:browser` | Passed. Train and offline Shop. |

All browser checks ran in Playwright's Chrome for Testing 156.0.8078.4, loopback only. The previous gate on this same code, reported for this release candidate, also ran real Chrome offline pack switching with Korean, browser and cache. It was not rerun here because the code is unchanged.

**Not done, and not claimed.**

- No physical iPhone check: portrait Safari, the installed PWA, both speeds in airplane mode, Help from active screens, Dynamic Type, VoiceOver, reduced motion.
- No five-person timing tasks (restroom, card payment, station, repeat).
- No native review of any content.
- The owner waived a full offline and VoiceOver retest for unchanged behavior.
- Nothing was committed, pushed, deployed or merged. Nobody was contacted, and no real provider was called.

**Go/no-go.**

- **No-go as specified**, on box 1: four guided units, not six.
- **Recommended:** a small separate ticket that moves the two accepted prototype graphs into the app as Essentials units.
  - The Expressions and Clips already exist.
  - The spec suggests restaurant and paying first; where Shop goes in the order is a content choice.
  - After that, decide whether More conversations stays for this release.
- **The alternative** is an explicit owner decision to release with four units.
- **Either way,** before any separately authorized production release, run a brief check of the changed parts on a real iPhone, in Safari and the installed PWA:
  - the landing board for a signed-out visitor, and the app opening without it once installed;
  - the new palette on Home, the Phrasebook and the show card;
  - Quick Phrases and the Help button over a lesson and a Conversation;
  - one Start Here lesson and one unit at both speeds in airplane mode;
  - Stats after one review.
- Then do the five-person timing tasks before calling box 2 done.


### December 21 · Korean-only final code gate (supersedes the prior implementation no-go)

- All six matching Essentials units and Conversations now live in the main app: meal, shop/payment, train/exit, taxi, hotel and basic pharmacy. The first five foundations are unchanged and recommended first. The approved Train/Shop graphs and recordings were reused; no new paid calls.
- The 129-expression Learn course starts with courtesy and repair, with numbers and sentence building before specific travel. Ten additional reference Expressions and 23 Conversation-only Expressions are accessible only in their intended learning roles. The 14 original scripts and omitted Expressions are retained in source and stored Progress is untouched; none appears in public learning, review, Focus, counts or Conversation lists. Withheld medical/safety scope remains unavailable.
- `npm test`: 300/300 passed (38 files), production build, catalog check and audio check (390 × 2 voices × 2 speeds; zero missing/orphaned). `scripts/essentials-browser.mjs` in installed Chrome passed the six-unit list and Train/Shop direct entry, both audio speeds, Watch/Free/Guided/Repair/Help, no legacy scripts, stored omitted/retired records unchanged and fresh courtesy-first Learn. Existing foundations offline simulation (768 relevant Clips), all Korean lesson, Help, landing, multilingual actual offline switching and train/shop regressions passed in installed Chrome. See `npm run test:essentials:browser` for the focused regression; actual test fixture corrections preserve original assertions.
- Korean-only code is ready for PR/owner review. No physical iPhone, actual VoiceOver or five-person timing evidence has been obtained; these are distinct from the automated code gates and must not be described as passed. The owner waived full retesting of unchanged offline/playback behavior, not fabricated evidence. No production rollout or French exposure.
