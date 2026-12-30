# R01B: Pin the baseline

**Spec:** [Sequential Plan R01](../spec.md#sequential-plan), "Research and evidence retained", M15

**What to build:** A repeatable, objective record of today's app at `v1.0.0` (`0361806`) that the new loop can be compared with, and the plan for the human sessions.

**Blocked by:** R01A

**Status:** done

**Evidence:** [evidence/R01B](../evidence/R01B/README.md)

**Model:** Sonnet

**Scoped override:** The human first-use baseline moves to the R03 pilot, before R04, by the sequencing adjustment in the spec.

**Acceptance criteria**

- [x] Drive the frozen build from the normal entry with fixed seeds and a controlled clock: Start Here, a Batch, a review, Guided and Free Conversations, and the four M15 lookups.
- [x] Record screens, taps, required answers, new Expressions, audio plays, and resume or quit behaviour. Two runs give identical counts that agree with the code's own session plan.
- [x] Simulate arrivals, clears and oldest wait by Direction with the existing planning and grading functions. Label the output simulated.
- [x] Freeze the evaluation rules first: delays of at least two days, early versus weeks 5–8, a five-point margin, and uncertainty spanning the margin is inconclusive.
- [x] Provide the observation sheet for the R03 human sessions with every result blank.
- [x] No remote analytics, raw answers, recordings or lookup queries.

## Comments

- 2026-12-28: Jakub approved starting this only after R01A passes. No commit, push or deploy.
- 2026-12-28: Done on Chromium with synthetic data. No human result is recorded. The spec does not define which days are "early", the uncertainty method or the sample size; decide them before the first comparison data is collected.
