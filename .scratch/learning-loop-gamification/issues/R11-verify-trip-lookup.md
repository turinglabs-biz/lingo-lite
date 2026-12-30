# R11. Verify trip lookup and manual activities

**Rechecked on the final Korean preview path.** Evidence: [R10 and R11](../evidence/R10-R11/README.md).

[Spec: Sequential Plan R11](../spec.md#sequential-plan), M12, M15. Follows R10.

Lookup already worked, so this is mostly tests. Search, its order and its content are unchanged. One fault was found and fixed: at 200% text the "0.75×" label stuck out of its button. The fix is in the preview's styles only, so the live app still has it.

## Checks

- [x] Restroom, card payment, station and repeat put the right card first, through Help and the Phrasebook, offline, by touch and by keyboard at 320 px and 200% text. Each card plays. *Browser: `tripLookup`; unit: `trip-lookup.test.ts`*
- [x] From teaching, a review, a written question, listening, a staff line, recall, feedback and the result, the step comes back exactly with the server shut down. *Browser: `lookupReturn`, on `here-or-to-go`*
- [x] Only a question waiting for its answer is marked. It then scores and grades nothing. *Browser: `lookupReturn`*
- [x] Withheld phrases are never found by their own English, romanization or Korean. *Unit; browser*
- [x] Every one of the 140 required phrases has a route that needs no lesson. `price-12000-heard` has only a Conversation, as `coverage.md` already says. *Unit*
- [x] A made-up address opens no locked lesson, and Conversations open with a locked path. *Browser: `tripLookup`*

## Left to do

- [ ] Jakub finds each card within ten seconds on their iPhone, in Safari and installed, and with VoiceOver (R14). Browser times are no evidence of this.
