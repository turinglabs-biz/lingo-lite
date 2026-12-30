# R08: Settle shared streaks and freezes

**Spec:** [Sequential Plan R08](../spec.md#sequential-plan), M07, M09, M10

**What to build:** One streak, calendar and set of freezes for every language, right across midnight, travel, late practice and a wrong clock.

**Blocked by:** R07

**Status:** done in the private preview, 2026-12-29. [Evidence](../evidence/R06-R08/README.md)

**Choices made here**

- Settling runs in one database transaction when the app opens, comes back, passes midnight or finishes a lesson. A journal records what was applied, and a settled date is never replayed.
- Missed dates aren't stored. They are worked out from what is.
- A freeze remembers the date it was earned, so it can't protect an earlier one.
- A clock that moves back more than 2 minutes is in doubt. Nothing settles, the lesson and pass stay, and "Check your device date" shows. It clears when the clock passes its old reading, or after 24 hours of steady readings on the new one.
- The preview's shared database gets a second version. Days credited before it are kept.

**Acceptance criteria** ("Browser" is `npm run test:loop:browser`, Chromium and Playwright WebKit)

- [x] Days 7, 34, 35 and 42: a freeze every seven practice days, five at most. *Unit: `streak.test.ts`*
- [x] A missed date spends a freeze once, and late practice returns it once, also from two tabs. *Browser: `freezes`; unit*
- [x] Two languages finished on one date from two tabs give one day and one celebration. *Browser: `threeLanguages`*
- [x] Midnight, 23 and 25 hour days, month and year ends and 29 February. *Unit; browser: `midnight`*
- [x] A date skipped flying east costs no freeze and no streak. *Browser: `travel`; unit*
- [x] With the clock moved back, the pass stays and the date counts once the clock is right. *Browser: `clockBack`; unit*
- [x] The calendar shows streaks across weeks and months, and names frozen dates in words. It fits at 320 px and 200% text, in forced colours, and works by keyboard. *Browser: `calendarLayouts`, `freezes`; unit*

**Known limits**

- If finishes from two languages are counted in a different order, the practice dates and freeze totals agree, but which gap was frozen can differ. Settled dates are never replayed.
- After a wrong clock is replaced by a lower one, a date frozen under it that is already over stays frozen unless it was practised.
- M09's "missing offset" can't happen: every reading of the clock includes one.
- Path-completion and lifetime awards are R10.

**Needs a real device (R03, R14):** VoiceOver in the calendar, and a real time-zone change.
