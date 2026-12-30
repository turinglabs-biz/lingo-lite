# Short path lessons, scored on first answers, with one daily credit

Status: accepted (approved by Jakub, 2026-12-28 to 2026-12-29). It takes effect at the relaunch in ADR 0009. It amends ADRs 0002, 0003 and 0005.

A Batch of 15 Expressions was long, its end said little, and reviews could crowd out new material. The app now leads with a path of short Lessons. The rules are in the [spec](../../.scratch/learning-loop-gamification/spec.md); this records what was chosen and why.

**Lessons.**
- A Lesson has 6–10 scored checks, teaches at most three new Expressions and opens with at most three due reviews, never more than ten questions in all.
- It passes at 80% of the scored checks, counted on first answers and compared in whole numbers. A pass opens the next Lesson and is never lost.
- A miss is explained, then retried on a different form of the same Lesson. Retries have no limit and no wait.
- Continue offers the next Lesson. If at least six questions are due, it offers one review first, once per Lesson.

**Grades.** Path checks and reviews are still checked by the app (ADR 0003), with one exception.
- A Speak question asks the learner to think or say the answer before the options appear.
- In a recall lesson, a Speak review of an Expression expected to be remembered for a week or more is rated by the learner: "I recalled it" or "I needed help". That rating only schedules. It never counts as correct and never passes a Lesson.
- An answer grades a Direction only if it really used it: Listen needs the recording to have been heard, See needs the Illustration. An answer given after opening Help grades nothing.

**Scheduling.** Directions keep their separate FSRS schedules. After the first correct Speak answer, Listen can first be asked 24 hours later and See 72 hours later. These two delays were checked by simulation only. Reviews are asked oldest first, with Focus Expressions treated as 48 hours older, so nothing waits forever.

**Daily credit and Streak.**
- One full Lesson or recall lesson a day earns the credit, whatever the score and in any language. Quitting, short reviews and the older activities earn none.
- A finish keeps the date, time and UTC offset it was saved with. A late import never moves it to another day.
- Every seventh practice day earns a freeze, up to five held. A freeze is spent automatically on a missed day.
- Settled days are never replayed, so a reload, a second tab or a clock set back can't grant or spend anything twice. If the clock contradicts itself, settling waits and practice goes on.

**Rewards.** There are three lifetime achievements: the first practice day, the first freeze and a completed path. They say what was done, never what was learned. The path has no XP or Stars.

## Considered options

- **Unlock by taking part.** Simpler and gentler, but then a pass says nothing. The daily credit rewards taking part instead.
- **Self-rating towards the pass.** It is unverifiable and prone to overconfidence, the reason for ADR 0003.
- **Working out the Streak from practice dates each time.** A late finish could then take back a freeze already shown. A journal keeps what was granted.

## Consequences

- The older Batches, Topics and Conversations stay as manual activities. They keep their own Progress and don't feed the path, its reviews or the Streak. Their summaries show what was done, with no XP or streak.
- Picking from options is still recognition, so a pass is not proof of recall.
- The workload limits and delays rest on simulation and automated tests. Whether people learn as much is not known (ADR 0010).
