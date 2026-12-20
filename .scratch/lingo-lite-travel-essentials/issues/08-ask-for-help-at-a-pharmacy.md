# 08: Ask for help at a pharmacy

**What to build:** Find a phrase for getting assistance, then rehearse communicating one symptom and an allergy in a pharmacy.

**Blocked by:** 02: Train and Numbers prototype

**Status:** in-progress. The communication slice is built and verified on desktop Chromium. The allergy check, the reviewed allergy phrases and release are **blocked on native review**: no recorded native approval exists for any of this wording or audio.

- [ ] Help provides showable assistance and relevant reviewed allergy phrases without entering Practice; no phone-number directory. *(Partly done. Lookup finds and shows assistance, pharmacy, symptom and repeat cards with zero lessons done and never enters Practice. No phone number is added. **Blocked:** no reviewed allergy phrase exists, so none is published. The one-tap Help surface is Ticket 09 and was not built.)*
- [ ] The guided unit practices one symptom, an allergy check and a realistic staff response; no medical advice, and any dosage line is clearly a fictional example. *(Partly done. One symptom, "since when" and real pharmacist questions are in. There is no dosage line, medicine or advice at all. **Blocked:** the allergy check waits for native review.)*
- [ ] Native review confirms wording and audio before release; staff lines remain listen-only. *(Staff lines are listen-only and tested. Native review has not happened. The checklist is ready in [pharmacy-safety-review.md](../pharmacy-safety-review.md).)*
- [x] Support Watch, Guided play, Free play and Repair with no change to Expression schedules.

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
