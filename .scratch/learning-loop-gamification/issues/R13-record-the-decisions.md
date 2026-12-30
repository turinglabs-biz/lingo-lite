# R13. Record the decisions and reconcile the glossary

Status: done

[Spec: Sequential Plan R13](../spec.md#sequential-plan). Follows R12. Written while some of R12's checks on the private relaunch build were still running. If one changes a behaviour, update these documents with it.

- [x] [ADR 0008](../../../docs/adr/0008-short-lessons-first-answers-and-daily-credit.md): Lessons, first answers, scheduling, daily credit, Streak and achievements.
- [x] [ADR 0009](../../../docs/adr/0009-one-time-relaunch-and-new-databases.md): the one-time relaunch, new databases, the fence, Reset Progress, going back, and the end of Ignore.
- [x] [ADR 0010](../../../docs/adr/0010-single-user-validation-gate.md): the single-user gate and what it can't show.
- [x] ADRs 0002, 0003, 0005 and 0007 keep their text and gain only "Amended by".
- [x] `CONTEXT.md`: Lesson, Batch, Grade, Direction, Focus, Streak and Stats match the new app, Ignored is gone, and a note says the live app still differs.

## Found while writing

A manual activity's summary showed a day streak and XP, against the approved daily credit and reward rules. **Fixed:** inside the learning loop it now shows accuracy and newly learned phrases only. The live app's summary is as before.

- [x] Private relaunch: a Topic session and a Conversation show no XP or streak, keep their results and earn no daily credit. *[Browser, both engines](../evidence/R12B/postfix-relaunch-browser.log); unit: `summary.test.ts`*
- [ ] Live app, in a browser: `flagOff` in `loop-browser.mjs` now checks all three tiles after both activities. **Not run:** the command needs approval. The unit test covers the component, not the app's choice between the two.

A language without a path keeps the old Home, badges and summary. The public app has only Korean, which has a path.
