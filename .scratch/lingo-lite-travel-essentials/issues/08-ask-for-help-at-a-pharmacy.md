# 08: Ask for help at a pharmacy

**What to build:** Find a phrase for getting assistance, then rehearse communicating one symptom in a pharmacy. *(Narrowed on December 20 by owner decision. The original brief also covered an allergy. That part is deferred outside this release.)*

**Blocked by:** 02: Train and Numbers prototype

**Status:** complete for the approved basic scope, narrowed by owner decision (December 20, Jakub: *keep basic pharmacy only and continue*, without a native reviewer). The basic, non-advisory slice is built and verified on desktop Chromium: find a pharmacy, ask for help, describe one symptom and ask staff to repeat. The owner accepts this slice for this release without native review. No native review is claimed, and `nativeApprovals` stays empty. Allergy, urgent and emergency, medicine and old dosage content, and the allergy quick-lookup benchmark, are deferred outside this release and cannot block it (see *Deferred outside this release* below). Not yet run, and still required before release: the physical iPhone smoke test (portrait Safari and the installed PWA, both audio speeds in airplane mode) and the non-allergy quick-lookup tasks (spec Testing Decisions, Ticket 10). An independent desktop Chromium run verified the exclusions and the basic lesson before starting Ticket 09.

- [x] Help provides showable assistance ~~and relevant reviewed allergy phrases~~ without entering Practice; no phone-number directory. Narrowed on December 20 by owner decision: allergy phrases are deferred outside this release. *(Lookup finds and shows assistance, pharmacy, symptom and repeat cards with zero lessons done and never enters Practice. No phone number is added. Allergy lines are withheld from search and browse. The one-tap Help surface is Ticket 09 and was not built.)*
- [x] The guided unit practices one symptom ~~, an allergy check~~ and a realistic staff response; no medical advice ~~, and any dosage line is clearly a fictional example~~. Narrowed on December 20 by owner decision: the allergy check is deferred outside this release, and the unit has no dosage line. *(One symptom, "since when" and real pharmacist questions are in. There is no dosage line, medicine or advice at all. The original script, with its unmarked dosage line, is withheld.)*
- [x] ~~Native review confirms wording and audio before release;~~ staff lines remain listen-only. Replaced on December 20 by owner decision: the basic slice is accepted without a native reviewer. Nobody has reviewed it natively, and this ticket does not say otherwise. *(Staff lines are listen-only and tested. The editorial checklist in [pharmacy-safety-review.md](../pharmacy-safety-review.md) stays available for a later review.)*
- [x] Support Watch, Guided play, Free play and Repair with no change to Expression schedules.
- [x] Withhold unreviewed safety content (owner decision): the old pharmacy dialogue is not listed or openable, and allergy, emergency, medicine and dosage lines are not searchable, browsable, learnable or shown on the landing page. Source, Clips and stored Progress are kept.

### Deferred outside this release

These items are not acceptance criteria for this ticket or for the narrowed Korean release, and they cannot block either one. They stay withheld (`src/catalog/withheld.ts`, `src/catalog/publicConversations.ts`). They return only in a later release, after a native approval is recorded as [pharmacy-safety-review.md](../pharmacy-safety-review.md) section D describes.

- The allergy check, allergy statements and named-allergen cards (`allergy`, `peanut-allergy`, `allergy-heard`).
- Urgent and emergency lines (`help`, `urgent`, `call-ambulance`, `call-police`, `emergency-119`, `police-112`).
- Medicine requests and staff medicine, dosage and side-effect lines (`medicine`, `cold-medicine`, `medicine-ok-heard`, `dosage-heard`, `drowsy-heard`), and the original `pharmacy` script with its unmarked dosage Catch.
- The allergy quick-lookup benchmark task (spec Testing Decisions).

## Comments

### December 20 · Implementation (communication slice only)

- **Conversation `ko-pharmacy-help`** (Essentials, topic Health). It is built from the original `pharmacy` script, cut to communication. You hear 어서 오세요 and ask for help (좀 도와주세요). You hear 어디가 불편하세요? and say 머리가 아파요. You hear 언제부터 아프셨어요?. A Variant decides whether you catch it the first time. If not, you ask the pharmacist to say it again (다시 한 번 말해 주세요) and hear the question again. A Catch confirms what was asked. You say 어제부터요, hear 네, 알겠습니다 and thank them. That is four Replies, or five with the repeat. The script has no allergy line, dosage line, medicine, drug name or price. The original `pharmacy` script is unchanged and stays under More conversations.
- **Free play** also accepts 저기요 for asking for help, a vague 아파요 (which brings 어디가 아프세요? and then the headache), 천천히 말해 주세요 for the repeat, and a bare 어제. Guided play marks all of these wrong. Distractors: the wrong symptom (`stomach-ache`, `fever`), a second 아파요, the wrong day (`today`, `tomorrow`), and replies that ask for nothing (`sorry`, `goodbye-staying`, `its-okay`, `thank-you`, `no`).
- **Staff lines are listen-only.** Every Line and Catch is a Heard Expression, none is a Reply or a distractor, and in the unit they have no Show action.
- **Unit `pharmacy`** (Start Here 9, after hotel). It reuses `help-me-please`, `once-more`, `slowly-please` and `excuse-me-attention` from Say these first, all by id. New: `pharmacy-where`, `headache`, `since-yesterday`, with simple symptoms, getting there, repair and You may hear in the groups. The goal says the phrases "are not medical advice". The checks use `since-when-heard` (listen) and `headache` (say). Passing writes only `foundations: [pharmacy]`.
- **Lookup.** Pack aliases make `pharmacy` find the place, help and the simple symptoms. `chemist`, `drugstore`, `symptom`, `tummy`, `pain`, `repeat` and `say again` also work. No alias names a Heard Expression or a held safety Expression.
- **Safety gate.** `src/foundations/safety.ts` lists the allergy, emergency, medicine and dosage IDs held for native review. It also keeps an empty `nativeApprovals` record. A unit test fails if a Start Here unit, an Essentials Conversation or an alias uses a held ID without a recorded approval for its exact Hangul. The original `pharmacy` script is the one listed pre-existing exception.
- **Audio.** No new text or audio, and no TTS call. Every Clip already exists in both Voices and at both speeds.

### December 20 · Verification

- `npm test`: 214/214 passed, including the new `src/foundations/pharmacy.test.ts`. `npm run build` passed. Vite warned that the app chunk (515.89 kB) is over 500 kB. The warning does not fail the build. I did not compare it with the baseline. `catalog:check` passed: 18 Conversations, 4 Essentials, no problems. `audio:check` passed: 0 missing, 0 orphaned.
- `npm run test:pharmacy:browser` passed. It is new (`scripts/pharmacy-browser.mjs`) and runs Chromium at 390×844, loopback only. It covers lookup and show cards at both speeds, and checks that no held safety line appears in the pharmacy, symptom or repeat results. It also covers the unit, Watch (repeat variant), Free, Guided with every Repair, the unit checks, reload and installed entry. No Expression is introduced, scheduled or Learned, and no departure board appears in the app.
- Regressions passed: `test:foundations:browser` (724 Start Here and Essentials Clips served offline by the simulated service worker, now including the pharmacy ones), `test:hotel:browser`, `test:taxi:browser`, `test:meal:browser` and `test:train:browser` (train and offline shop).
- Not run: `PHARMACY_REAL_OFFLINE=1` (real offline UI) and the physical iPhone portrait Safari / installed PWA airplane-mode smoke test.

### December 20 · Open blockers and gaps

- **Native review** of every line in section A of the checklist, before release. Approving the text does not approve the audio.
- **Allergy check and reviewed allergy show cards.** Not built. They need native approval of the exact wording and audio. A named-allergen card still needs native-reviewed text and Clips.
- **Already reachable before this ticket:** Phrasebook search covers the whole Catalog, so allergy, emergency and medicine lines can already be found. The original `pharmacy` script still has an allergy reply and an unmarked dosage Catch. This ticket reports both and changes neither (Tickets 09 and 10, and an owner decision).
- **Help surface** (one tap from every screen) is Ticket 09 and was not started.

### December 20 · Owner decision: keep basic pharmacy only (implementation)

Jakub chose *Keep basic pharmacy only and continue*. This supersedes the "Already reachable before this ticket" blocker above: both of those surfaces are now closed.

- **Withheld set** (`src/catalog/withheld.ts`). It holds the 14 held IDs, the empty `nativeApprovals` record, `isApproved`, `withheld` (held and not approved: all 14 today) and `publicCatalog` (the Catalog without them). `src/foundations/safety.ts` now re-exports these instead of keeping its own copy. Its `preexisting` exception is removed, so the gate checks every listed Conversation.
- **Withheld Conversations** (`src/catalog/publicConversations.ts`). Any Conversation that plays, offers or shows a withheld Expression is withheld. The original `pharmacy` script is also held by owner decision (`heldByOwner`), so approving its lines alone would not list it again. Today exactly one Conversation is withheld, `pharmacy`. `publicEssentials`, `publicMoreConversations` and `publicConversations` are the lists the app uses.
- **Surfaces switched to the public lists.**
  - Phrasebook search, browse and clusters (`Phrasebook.tsx`).
  - Conversations list and open by id (`Conversations.tsx`).
  - Progress (`useProgress.ts`): withheld Expressions are treated like ones no longer in the Catalog, so they are never introduced, reviewed, Learned, put in Focus or counted. Withheld Conversations' schedules are left out of the list and the due count.
  - Topic Stars (`progress/store.ts`) and Topic counts and Learn buttons (`Topics.tsx`).
  - Choice options in Learn and Review (`questions.tsx`) and Free-play options in the original scripts (`ConversationSession.tsx`).
  - The landing page: phrase count, sky and topic rows (`welcome/main.ts`).
  - `catalog:check` now prints the withheld Expressions and Conversations as information. It does not fail on them.
- **Not changed.** No Expression, Clip, script or Catalog entry was deleted or edited. `catalog/conversations.ts` is untouched. There is no Dexie schema change and no migration, and nothing is written to or deleted from storage. XP still counts cards learned in the past. The PWA still precaches the withheld Clips, since they are source assets, and a direct Clip URL still plays. No reachable screen shows or offers them. No new Korean text, no audio and no TTS call.
- **Basic slice unchanged.** `ko-pharmacy-help` and Start Here 9 are as committed in b3b310d: find a pharmacy, ask for help (좀 도와주세요, not the withheld 도와주세요!), one symptom and since when, and ask to repeat.

### December 20 · Owner decision: verification

- `npm test`: 219/219 passed in 29 files. That is 214 before, plus the new `src/catalog/withheld.test.ts` (5 tests). Two existing pharmacy tests were updated: the original script is now asserted absent instead of listed, and the gate asserts withholding instead of the removed `preexisting` exception. The new tests cover:
  - all 14 held lines withheld, but still in the source Catalog;
  - only `pharmacy` withheld, and every Essentials Conversation still listed;
  - no withheld ID found by browse, every Topic, 22 targeted searches (English, romanization, Hangul) or the train lookup;
  - none in any Batch, Topic Batch, choice option or Free-play option;
  - Health Topic counts over the public Catalog only;
  - the original script neither listed nor opened by id.
- `npm run build` passed, with the same >500 kB chunk warning as before (app chunk 516.16 kB). `catalog:check` passed: 342 Expressions, 18 Conversations (4 Essentials), no problems. It reports 14 withheld Expressions and 1 withheld Conversation (`pharmacy`), with 17 listed. Its Batch layout printout still shows the source Catalog. `audio:check` passed: 390 Expressions × 2 Voices × 2 speeds, 0 missing, 0 orphaned.
- `npm run test:pharmacy:browser` passed, Chromium 390×844, loopback only. It is extended with:
  - the landing page: count and chips equal to the public Catalog, with no withheld chip or sky phrase;
  - 18 deferred searches plus browse-all and the Health Topic, with no withheld line rendered;
  - "help" finds 좀 도와주세요 only;
  - Topic counts;
  - the original script absent from Conversations;
  - a returning learner whose storage holds withheld Progress (an introduced, due allergy card, a Learned peanut-allergy card, medicine in Focus and the original script due) next to one ordinary due card. Home shows 1 review due, 0 Learned, Focus · 0 and no Conversation due. Focus is empty, Conversations lists nothing due, a search for allergy finds nothing, and the review offers no withheld option. Afterwards, every seeded row in storage deep-equals what was written.
  - As a check on the check, reverting the `useProgress` filter made this step fail ("Continue · review 1" never appeared). The filter was then restored.
- Regressions:
  - `test:hotel:browser`, `test:taxi:browser` and `test:meal:browser` passed.
  - `test:foundations:browser` failed once, on the expected `0/23` Batches on Home: the public Catalog is 328 Expressions, so 22 Batches. `scripts/foundation-browser.mjs` now derives the number from `publicCatalog` and `BATCH_SIZE`. It then passed: 724 Clips offline, welcome, both speeds, reset and standalone entry.
  - `test:train:browser` failed once on the first sequential run. The assertion message was cut off in the log, so the cause is unknown. It passed on both re-runs, with no train or catalog source changed. Treat it as possibly flaky.
- **Not done, and not claimed.** No native review of any text or audio. No physical iPhone, portrait Safari or installed-PWA airplane-mode test. No `PHARMACY_REAL_OFFLINE=1` run. Nothing was committed, pushed or deployed. Ticket 09 was not started.

### December 20 · Owner decision: release scope (documentation only)

Jakub confirmed: keep only basic pharmacy, without a native reviewer, and continue. The status, checklist, spec and Ticket 10 now say so. This supersedes two blockers under "Open blockers and gaps" above: native review of section A before release, and the allergy check and allergy show cards. Those comments stay as history.

- The basic, non-advisory slice is accepted for this release without native review. No review is claimed or recorded.
- Allergy, urgent and emergency, medicine and old dosage content, and the allergy quick-lookup benchmark, are deferred outside this release and cannot block it.
- Still required: an independent physical iPhone smoke test (portrait Safari and installed PWA, both speeds in airplane mode) and the restroom, card payment, station and repeat lookup tasks.
- No app code, tests or audio changed.
