# R10. Finish the path and return for recall

**Implemented and rechecked on Korean edition 1 in the private preview.** The earlier whole-pack fixture checks are retained. Evidence: [R10 and R11](../evidence/R10-R11/README.md).

[Spec: Sequential Plan R10](../spec.md#sequential-plan), M11, M14. Follows the complete R09 syllabus.

## Rules

- **A path is complete only if its pack names an edition.** Korean edition 1 requires all 29 lessons to pass. An editionless pack can acknowledge passing all lessons available so far.
- **Completion is saved on the finish** that left no lesson unpassed, in the same save. A crash or an added lesson can't lose it. A lesson that can't be shown still has to be passed.
- **Three achievements** (`src/path/awards.ts`), shared by every language: first practice day, first freeze, and each language's path by edition. Each is earned once and never removed. The longest streak stays a record. No other threshold exists.
- They are saved with the daily credit, in one save. A result celebrates the date and the achievement together, once, in one tab. With reduced motion the words are the same.
- A wrong clock delays the date, not a path.
- After the path, Home says "Review" or "Caught up", with at most one main action.
- **Delayed recall (O5)** is a rule and tests on invented data (`scripts/delayed-recall.ts`). The app doesn't import it, and learners see none of it.

## Checks

- [x] Last lesson passed in Quiet with no Conversation, one bounded recall after another, then Caught up with listening deferred; a second language on that date adds its path and no second day. *Browser: `pathComplete`*
- [x] An added lesson keeps the old award, lets a paused attempt come first, and is next. *Browser: `appendedLesson`; unit*
- [x] Korean saves the completion on its final pass, offers bounded recall, then shows Caught up with audio deferred in Quiet. The lifetime award and one credit for the new date survive restart. *Browser: `koreanCompletion`*
- [x] Refused save, killed browser, two tabs, reduced motion. *Browser: `awardRecovery`*
- [x] Full optional recall earns the date even with every answer wrong; short reviews earn none. *Browser: `recallCaughtUp`, `recallShort`, from R07*
- [x] Delayed-recall fixtures. *Unit: `delayed-recall.test.ts`*

## Left to do

- [ ] R12's reset has to clear the new `awards` table in the shared database.
- [ ] VoiceOver on the result and the achievements list (R14).
