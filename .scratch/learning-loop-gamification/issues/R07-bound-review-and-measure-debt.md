# R07: Bound review and measure debt

**Spec:** [Sequential Plan R07](../spec.md#sequential-plan), M02, M04, the optional-work part of M12

**What to build:** One review queue for lessons, Home and the result. Bounded recall lessons, honest counts, Listen and See after their delays, and a simulation of the workload.

**Blocked by:** R06

**Status:** done in the private preview, 2026-12-29. [Evidence](../evidence/R06-R08/README.md)

**Choices made here**

- The queue is oldest first. A Focus phrase counts as 48 hours older, so it comes sooner but can't hold others back for long.
- Extra practice needs a phrase recalled before and not answered, in any Direction, for an hour.
- Self-rating appears only in full recall lessons, for Speak on phrases with an estimated memory of 7 days or more. It sets when the phrase comes back. It is never in a score, pass or unlock, and the result shows it on its own line. It can be undone by one flag in `planRecall`.
- A recall lesson that falls under six questions, because content was withheld meanwhile, counts as a short review.
- A missed review comes back in minutes. It counts as done for that set, as the spec defines due work, and is due again after that.
- Listen reviews started with sound and then read in Quiet stay due.

**Acceptance criteria** ("Browser" is `npm run test:loop:browser`, Chromium and Playwright WebKit)

- [x] 0, 1, 3, 5, 6, 10 and 31+ due: caps, top-ups, short reviews and no padding. *Unit: `queue.test.ts`; browser: `recallFull`, `recallToppedUp`, `recallShort`, `recallCaughtUp`*
- [x] At most 3, 2 and 0 reviews beside 6, 8 and 10 checks. *Unit*
- [x] The count on Home and the result is the saved queue's. *Browser: `recallFull`*
- [x] Listen opens at 24 hours and See at 72, and not a minute before. *Browser: `listenAndSee`, `sound`; unit*
- [x] Quiet sets Listen aside, counts it separately and loses nothing. *Browser: `listenAndSee`*
- [x] Focus and new phrases can't starve an old non-Focus or See review. *Unit*
- [x] Caught up, a full set by choice earns the date even with every answer wrong. A short one doesn't. *Browser: `recallCaughtUp`, `recallShort`*
- [x] Self-rating changes the schedule only, and a restart after the reveal grades nothing by itself. *Browser: `recallFull`; unit*
- [x] The workload is simulated for frequency, Quiet, Focus, misses and equal time. *[Results](../evidence/R07/simulated.md)*

**Known limits**

- **In the simulation, one lesson and one review set a day doesn't keep up while new phrases arrive.** Due reviews grow from 142 to 238 between weeks 4 and 8, and the longest wait reaches 19 days. At 8 simulated minutes a day the backlog clears once the course is taught. This is workload, not learning, and the caps are the spec's own.
- The preview teaches three phrases, so full recall lessons were shown with made-up review data. R09 adds the lessons.
- Delayed first correctness (M04) needs real use, at R14.
