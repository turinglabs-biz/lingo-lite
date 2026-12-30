# SIMULATED review debt in the learning loop (R07)

**Every number here is simulated.** No learner produced it. The script is `scripts/recall-sim.ts`; the same data is in `simulated.json`.

## Assumptions and definitions

- label: SIMULATED
- days: 56
- catalog: 129 course phrases, 9 Heard; nothing Ignored
- sitting: at most one sitting a day, at 09:00; every answer takes 15 s; teaching, feedback and menus take no time
- lesson: 8 scored checks, teaching the next 3 course phrases, after up to 2 due reviews picked by the queue rules (assumed: this is how lessons will open)
- grading: one graded check per taught phrase (Speak; Listen for a Heard phrase, only with sound); the other checks take time and grade nothing; every review answer, extra practice included, is graded; no retries
- unlocking: the first correct Speak answer creates Listen due 24 hours later and See (for a drawn phrase) due 72 hours later
- path: every lesson passes, so the next one is always open; after the last phrase is taught there are recalls only
- policies, lesson: one lesson
- policies, lesson-and-recall: one lesson, then one recall if anything is due
- policies, recall-first: one full recall if it is offered and something is due, otherwise one lesson
- policies, adaptive: at least six selectable due questions and at most one recall before the next new lesson, otherwise one lesson (R07A)
- budget: with a minute budget, activities are started until it is used (the last may run over). Modeled minutes are the actual answer time consumed by the simulation
- answers: independent random misses at the stated rate, seed 1; the same rate for every Direction, however long the wait
- variations: practice every day, every 2nd day, once a week (day 1 of each week), or daily with no sittings in weeks 4 and 5; Quiet defers Listen; Focus is 10 phrases, fixed from the start: once-more, no, pardon, what-is-this, there-isnt, english-menu, native-3, one-person, not-spicy, no-meat
- definitions, arrival: a Direction card becomes due (including a card due the moment it is created), each time it does
- definitions, clear: a due card is answered and is no longer due, right or wrong; extra practice is never a clear, so a card that falls due while its own extra practice is running counts as an arrival only
- definitions, backlog: cards due and possible at 09:00 on the week’s last day, after any sitting that day
- definitions, deferred: due Listen cards the latest sitting could not ask because it was Quiet
- definitions, oldestWaitDays: the longest-overdue card at 09:00 on the week’s last day, before any sitting, deferred included
- definitions, worstWaitDaysSoFar: the longest wait seen at the start of any day so far
- definitions, recalls: recalls started: full (six or more questions) or short
- definitions, answers: review answers: due, or extra practice

## Summary after eight weeks

Cells with three numbers are Speak / Listen / See.

| Scenario | Modeled minutes | Introduced | Backlog | Deferred | Worst wait (days) | Recalls full / short | Review answers due / extra |
| --- | --- | --- | --- | --- | --- | --- | --- |
| base | 241.5 | 129 | 71 / 87 / 80 | 0 | 19 / 19 / 19 | 53 / 2 | 622 / 0 |
| lesson only | 139.5 | 129 | 83 / 109 / 99 | 0 | 33 / 33 / 33 | 13 / 0 | 214 / 0 |
| recall first | 86 | 9 | 0 / 2 / 1 | 0 | 2 / 3 / 3 | 53 / 0 | 192 / 128 |
| adaptive | 138.25 | 87 | 60 / 58 / 53 | 0 | 18 / 19 / 18 | 27 / 0 | 321 / 0 |
| adaptive, 14-day gap | 103.25 | 66 | 38 / 44 / 40 | 0 | 24 / 24 / 24 | 20 / 0 | 237 / 0 |
| adaptive, always Quiet | 138.25 | 87 | 40 / 0 / 44 | 83 | 12 / 54 / 12 | 27 / 0 | 321 / 0 |
| lesson only, 14-day gap | 104.5 | 126 | 106 / 108 / 95 | 0 | 46 / 45 / 46 | 0 / 0 | 82 / 0 |
| no misses | 240.75 | 129 | 39 / 61 / 57 | 0 | 15 / 15 / 15 | 53 / 2 | 619 / 0 |
| 40% missed | 243 | 129 | 85 / 99 / 96 | 0 | 20 / 20 / 20 | 54 / 2 | 628 / 0 |
| every 2nd day | 134.25 | 84 | 52 / 54 / 57 | 0 | 18 / 19 / 18 | 26 / 1 | 313 / 0 |
| once a week | 34.25 | 24 | 18 / 18 / 21 | 0 | 25 / 21 / 24 | 6 / 1 | 73 / 0 |
| 14-day gap | 204 | 126 | 73 / 82 / 66 | 0 | 23 / 23 / 23 | 39 / 2 | 480 / 0 |
| always Quiet | 239 | 129 | 49 / 0 / 56 | 128 | 13 / 54 / 13 | 53 / 2 | 612 / 0 |
| Quiet every other sitting | 240.75 | 129 | 70 / 0 / 82 | 84 | 18 / 18 / 18 | 53 / 2 | 619 / 0 |
| 10 in Focus | 241.75 | 129 | 70 / 90 / 87 | 0 | 19 / 19 / 20 | 54 / 1 | 623 / 0 |
| 4 min, lesson | 279 | 129 | 44 / 40 / 43 | 0 | 16 / 17 / 16 | 69 / 0 | 772 / 0 |
| 4 min, lesson-and-recall | 278.25 | 129 | 45 / 69 / 69 | 0 | 14 / 14 / 14 | 69 / 0 | 769 / 0 |
| 4 min, recall-first | 258.25 | 27 | 1 / 1 / 2 | 0 | 1 / 1 / 1 | 147 / 0 | 689 / 272 |
| 4 min, adaptive | 277.75 | 129 | 48 / 71 / 66 | 0 | 14 / 14 / 14 | 69 / 0 | 767 / 0 |
| 8 min, lesson | 539 | 129 | 0 / 0 / 0 | 0 | 8 / 8 / 8 | 188 / 0 | 1743 / 69 |
| 8 min, lesson-and-recall | 539.75 | 129 | 0 / 0 / 0 | 0 | 7 / 7 / 7 | 185 / 0 | 1772 / 43 |
| 8 min, recall-first | 484.5 | 63 | 0 / 2 / 0 | 0 | 1 / 1 / 1 | 251 / 0 | 1308 / 462 |
| 8 min, adaptive | 549 | 129 | 1 / 0 / 1 | 0 | 7 / 7 / 7 | 186 / 0 | 1802 / 50 |
| overloaded | 139.5 | 129 | 95 / 93 / 86 | 0 | 33 / 33 / 33 | 13 / 0 | 214 / 0 |

## base

lesson-and-recall, 20% missed, practice daily, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 49 / 37 / 16 | 45 / 26 / 10 | 4 / 11 / 6 | 0 | 2 / 2 / 2 | 2 / 2 / 2 | 4 / 2 | 60 / 0 | 29 |
| 2 | 42 | 64 / 51 / 41 | 48 / 34 / 23 | 20 / 28 / 24 | 0 | 4 / 4 / 4 | 4 / 4 / 4 | 7 / 0 | 84 / 0 | 35 |
| 3 | 63 | 52 / 45 / 34 | 44 / 33 / 28 | 28 / 40 / 30 | 0 | 7 / 7 / 7 | 7 / 7 / 7 | 7 / 0 | 84 / 0 | 35 |
| 4 | 84 | 54 / 54 / 41 | 44 / 34 / 27 | 38 / 60 / 44 | 0 | 9 / 9 / 8 | 9 / 9 / 8 | 7 / 0 | 84 / 0 | 35 |
| 5 | 105 | 60 / 46 / 40 | 44 / 38 / 23 | 54 / 68 / 61 | 0 | 11 / 11 / 11 | 11 / 11 / 11 | 7 / 0 | 84 / 0 | 35 |
| 6 | 126 | 52 / 52 / 38 | 39 / 36 / 30 | 67 / 84 / 69 | 0 | 13 / 13 / 13 | 13 / 13 / 13 | 7 / 0 | 84 / 0 | 35 |
| 7 | 129 | 29 / 29 / 28 | 27 / 24 / 24 | 69 / 89 / 73 | 0 | 16 / 16 / 16 | 16 / 16 / 16 | 7 / 0 | 72 / 0 | 20 |
| 8 | 129 | 23 / 28 / 26 | 21 / 30 / 19 | 71 / 87 / 80 | 0 | 19 / 19 / 19 | 19 / 19 / 19 | 7 / 0 | 70 / 0 | 17.5 |

## lesson only

lesson, 20% missed, practice daily, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 43 / 19 / 11 | 27 / 6 / 0 | 16 / 13 / 11 | 0 | 4 / 4 / 3 | 4 / 4 / 3 | 0 / 0 | 12 / 0 | 17 |
| 2 | 42 | 46 / 22 / 17 | 26 / 6 / 3 | 36 / 29 / 25 | 0 | 10 / 10 / 9 | 10 / 10 / 9 | 0 / 0 | 14 / 0 | 17.5 |
| 3 | 63 | 42 / 25 / 24 | 25 / 5 / 5 | 53 / 49 / 44 | 0 | 15 / 15 / 15 | 15 / 15 / 15 | 0 / 0 | 14 / 0 | 17.5 |
| 4 | 84 | 42 / 28 / 20 | 24 / 8 / 3 | 71 / 69 / 61 | 0 | 21 / 21 / 20 | 21 / 21 / 20 | 0 / 0 | 14 / 0 | 17.5 |
| 5 | 105 | 42 / 26 / 22 | 26 / 6 / 3 | 87 / 89 / 80 | 0 | 26 / 26 / 26 | 26 / 26 / 26 | 0 / 0 | 14 / 0 | 17.5 |
| 6 | 126 | 42 / 25 / 20 | 24 / 6 / 5 | 105 / 108 / 95 | 0 | 32 / 31 / 32 | 32 / 31 / 32 | 0 / 0 | 14 / 0 | 17.5 |
| 7 | 129 | 16 / 20 / 26 | 25 / 20 / 20 | 96 / 108 / 101 | 0 | 33 / 33 / 33 | 33 / 33 / 33 | 6 / 0 | 62 / 0 | 17.5 |
| 8 | 129 | 12 / 24 / 20 | 25 / 23 / 22 | 83 / 109 / 99 | 0 | 33 / 33 / 32 | 33 / 33 / 33 | 7 / 0 | 70 / 0 | 17.5 |

## recall first

recall-first, 20% missed, practice daily, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 6 | 13 / 17 / 13 | 12 / 16 / 10 | 1 / 1 / 3 | 0 | 0 / 2 / 2 | 2 / 2 / 2 | 5 / 0 | 32 / 0 | 12 |
| 2 | 6 | 6 / 9 / 5 | 7 / 10 / 7 | 0 / 0 / 1 | 0 | 0 / 3 / 2 | 2 / 3 / 3 | 7 / 0 | 24 / 18 | 10.5 |
| 3 | 9 | 9 / 8 / 5 | 9 / 7 / 5 | 0 / 1 / 0 | 0 | 1 / 1 / 1 | 2 / 3 / 3 | 6 / 0 | 18 / 18 | 11 |
| 4 | 9 | 5 / 12 / 11 | 5 / 12 / 10 | 0 / 1 / 0 | 0 | 0 / 1 / 3 | 2 / 3 / 3 | 7 / 0 | 27 / 15 | 10.5 |
| 5 | 9 | 7 / 9 / 6 | 7 / 9 / 5 | 0 / 0 / 0 | 0 | 1 / 2 / 1 | 2 / 3 / 3 | 7 / 0 | 21 / 21 | 10.5 |
| 6 | 9 | 8 / 9 / 9 | 7 / 6 / 7 | 1 / 1 / 2 | 0 | 0 / 1 / 0 | 2 / 3 / 3 | 7 / 0 | 20 / 22 | 10.5 |
| 7 | 9 | 4 / 8 / 11 | 5 / 8 / 12 | 0 / 1 / 1 | 0 | 2 / 1 / 1 | 2 / 3 / 3 | 7 / 0 | 25 / 17 | 10.5 |
| 8 | 9 | 7 / 11 / 9 | 7 / 10 / 8 | 0 / 2 / 1 | 0 | 1 / 0 / 1 | 2 / 3 / 3 | 7 / 0 | 25 / 17 | 10.5 |

## adaptive

adaptive, 20% missed, practice daily, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 12 | 25 / 21 / 14 | 22 / 15 / 6 | 3 / 6 / 8 | 0 | 1 / 3 / 2 | 2 / 3 / 2 | 3 / 0 | 31 / 0 | 15.75 |
| 2 | 24 | 30 / 22 / 21 | 20 / 15 / 15 | 13 / 13 / 14 | 0 | 4 / 5 / 5 | 5 / 5 / 5 | 3 / 0 | 38 / 0 | 17.5 |
| 3 | 33 | 26 / 23 / 22 | 25 / 15 / 15 | 14 / 21 / 21 | 0 | 7 / 8 / 8 | 7 / 8 / 8 | 4 / 0 | 46 / 0 | 17.5 |
| 4 | 45 | 27 / 22 / 21 | 23 / 14 / 13 | 18 / 29 / 29 | 0 | 8 / 9 / 9 | 9 / 9 / 9 | 3 / 0 | 38 / 0 | 17.5 |
| 5 | 54 | 31 / 26 / 23 | 21 / 16 / 18 | 28 / 39 / 34 | 0 | 11 / 12 / 12 | 11 / 12 / 12 | 4 / 0 | 46 / 0 | 17.5 |
| 6 | 66 | 28 / 22 / 17 | 19 / 18 / 13 | 37 / 43 / 38 | 0 | 13 / 13 / 13 | 13 / 13 / 13 | 3 / 0 | 38 / 0 | 17.5 |
| 7 | 75 | 27 / 28 / 23 | 21 / 18 / 16 | 43 / 53 / 45 | 0 | 16 / 16 / 16 | 16 / 16 / 16 | 4 / 0 | 46 / 0 | 17.5 |
| 8 | 87 | 38 / 22 / 20 | 21 / 17 / 12 | 60 / 58 / 53 | 0 | 18 / 19 / 18 | 18 / 19 / 18 | 3 / 0 | 38 / 0 | 17.5 |

## adaptive, 14-day gap

adaptive, 20% missed, practice gap, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 12 | 25 / 21 / 14 | 22 / 15 / 6 | 3 / 6 / 8 | 0 | 1 / 3 / 2 | 2 / 3 / 2 | 3 / 0 | 31 / 0 | 15.75 |
| 2 | 24 | 30 / 22 / 21 | 20 / 15 / 15 | 13 / 13 / 14 | 0 | 4 / 5 / 5 | 5 / 5 / 5 | 3 / 0 | 38 / 0 | 17.5 |
| 3 | 33 | 26 / 23 / 22 | 25 / 15 / 15 | 14 / 21 / 21 | 0 | 7 / 8 / 8 | 7 / 8 / 8 | 4 / 0 | 46 / 0 | 17.5 |
| 4 | 33 | 2 / 3 / 5 | 0 / 0 / 0 | 16 / 24 / 26 | 0 | 13 / 13 / 13 | 13 / 13 / 13 | 0 / 0 | 0 / 0 | 0 |
| 5 | 33 | 5 / 4 / 4 | 0 / 0 / 0 | 21 / 28 / 30 | 0 | 20 / 20 / 20 | 20 / 20 / 20 | 0 / 0 | 0 / 0 | 0 |
| 6 | 45 | 29 / 20 / 16 | 23 / 14 / 13 | 27 / 34 / 33 | 0 | 22 / 23 / 23 | 23 / 23 / 23 | 3 / 0 | 38 / 0 | 17.5 |
| 7 | 54 | 29 / 18 / 20 | 22 / 15 / 18 | 34 / 37 / 35 | 0 | 16 / 16 / 15 | 24 / 24 / 24 | 4 / 0 | 46 / 0 | 17.5 |
| 8 | 66 | 25 / 24 / 17 | 21 / 17 / 12 | 38 / 44 / 40 | 0 | 14 / 15 / 15 | 24 / 24 / 24 | 3 / 0 | 38 / 0 | 17.5 |

## adaptive, always Quiet

adaptive, 20% missed, practice daily, Quiet always, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 15 | 35 / 12 / 17 | 29 / 0 / 9 | 6 / 0 / 8 | 12 | 1 / 5 / 2 | 2 / 5 / 2 | 2 / 0 | 23 / 0 | 15.75 |
| 2 | 24 | 32 / 11 / 30 | 28 / 0 / 27 | 10 / 0 / 11 | 23 | 3 / 12 / 4 | 3 / 12 / 4 | 4 / 0 | 46 / 0 | 17.5 |
| 3 | 36 | 30 / 9 / 25 | 30 / 0 / 20 | 10 / 0 / 16 | 32 | 4 / 19 / 4 | 5 / 19 / 5 | 3 / 0 | 38 / 0 | 17.5 |
| 4 | 45 | 39 / 10 / 30 | 30 / 0 / 25 | 19 / 0 / 21 | 42 | 6 / 26 / 6 | 6 / 26 / 6 | 4 / 0 | 46 / 0 | 17.5 |
| 5 | 57 | 34 / 11 / 27 | 29 / 0 / 20 | 24 / 0 / 28 | 53 | 7 / 33 / 7 | 7 / 33 / 8 | 3 / 0 | 38 / 0 | 17.5 |
| 6 | 66 | 31 / 7 / 28 | 29 / 0 / 25 | 26 / 0 / 31 | 60 | 8 / 40 / 8 | 8 / 40 / 8 | 4 / 0 | 46 / 0 | 17.5 |
| 7 | 78 | 36 / 11 / 26 | 29 / 0 / 19 | 33 / 0 / 38 | 71 | 10 / 47 / 9 | 10 / 47 / 10 | 3 / 0 | 38 / 0 | 17.5 |
| 8 | 87 | 36 / 12 / 32 | 29 / 0 / 26 | 40 / 0 / 44 | 83 | 12 / 54 / 12 | 12 / 54 / 12 | 4 / 0 | 46 / 0 | 17.5 |

## lesson only, 14-day gap

lesson, 20% missed, practice gap, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 43 / 19 / 11 | 27 / 6 / 0 | 16 / 13 / 11 | 0 | 4 / 4 / 3 | 4 / 4 / 3 | 0 / 0 | 12 / 0 | 17 |
| 2 | 42 | 46 / 22 / 17 | 26 / 6 / 3 | 36 / 29 / 25 | 0 | 10 / 10 / 9 | 10 / 10 / 9 | 0 / 0 | 14 / 0 | 17.5 |
| 3 | 63 | 42 / 25 / 24 | 25 / 5 / 5 | 53 / 49 / 44 | 0 | 15 / 15 / 15 | 15 / 15 / 15 | 0 / 0 | 14 / 0 | 17.5 |
| 4 | 63 | 4 / 3 / 8 | 0 / 0 / 0 | 57 / 52 / 52 | 0 | 22 / 22 / 22 | 22 / 22 / 22 | 0 / 0 | 0 / 0 | 0 |
| 5 | 63 | 1 / 0 / 0 | 0 / 0 / 0 | 58 / 52 / 52 | 0 | 29 / 29 / 29 | 29 / 29 / 29 | 0 / 0 | 0 / 0 | 0 |
| 6 | 84 | 40 / 27 / 12 | 24 / 8 / 3 | 74 / 71 / 61 | 0 | 35 / 35 / 34 | 35 / 35 / 34 | 0 / 0 | 14 / 0 | 17.5 |
| 7 | 105 | 41 / 25 / 22 | 26 / 6 / 3 | 89 / 90 / 80 | 0 | 40 / 40 / 40 | 40 / 40 / 40 | 0 / 0 | 14 / 0 | 17.5 |
| 8 | 126 | 41 / 24 / 20 | 24 / 6 / 5 | 106 / 108 / 95 | 0 | 46 / 45 / 46 | 46 / 45 / 46 | 0 / 0 | 14 / 0 | 17.5 |

## no misses

lesson-and-recall, 0% missed, practice daily, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 40 / 30 / 18 | 39 / 26 / 13 | 1 / 4 / 5 | 0 | 1 / 1 / 2 | 1 / 1 / 2 | 4 / 2 | 57 / 0 | 28.25 |
| 2 | 42 | 57 / 45 / 41 | 45 / 32 / 28 | 13 / 17 / 18 | 0 | 3 / 3 / 3 | 3 / 3 / 3 | 7 / 0 | 84 / 0 | 35 |
| 3 | 63 | 46 / 45 / 40 | 42 / 33 / 30 | 17 / 29 / 28 | 0 | 5 / 5 / 5 | 5 / 5 / 5 | 7 / 0 | 84 / 0 | 35 |
| 4 | 84 | 44 / 45 / 42 | 39 / 34 / 32 | 22 / 40 / 38 | 0 | 7 / 7 / 7 | 7 / 7 / 7 | 7 / 0 | 84 / 0 | 35 |
| 5 | 105 | 48 / 44 / 37 | 37 / 36 / 32 | 33 / 48 / 43 | 0 | 8 / 9 / 9 | 8 / 9 / 9 | 7 / 0 | 84 / 0 | 35 |
| 6 | 126 | 46 / 45 / 41 | 41 / 33 / 31 | 38 / 60 / 53 | 0 | 10 / 10 / 10 | 10 / 10 / 10 | 7 / 0 | 84 / 0 | 35 |
| 7 | 129 | 22 / 31 / 33 | 20 / 31 / 24 | 40 / 60 / 62 | 0 | 12 / 12 / 12 | 12 / 12 / 12 | 7 / 0 | 72 / 0 | 20 |
| 8 | 129 | 20 / 25 / 20 | 21 / 24 / 25 | 39 / 61 / 57 | 0 | 15 / 15 / 15 | 15 / 15 / 15 | 7 / 0 | 70 / 0 | 17.5 |

## 40% missed

lesson-and-recall, 40% missed, practice daily, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 64 / 36 / 17 | 53 / 25 / 9 | 11 / 11 / 8 | 0 | 2 / 2 / 2 | 2 / 2 / 2 | 5 / 2 | 66 / 0 | 30.5 |
| 2 | 42 | 68 / 42 / 37 | 53 / 28 / 24 | 26 / 25 / 21 | 0 | 5 / 4 / 4 | 5 / 4 / 4 | 7 / 0 | 84 / 0 | 35 |
| 3 | 63 | 69 / 50 / 40 | 50 / 30 / 25 | 45 / 45 / 36 | 0 | 7 / 7 / 7 | 7 / 7 / 7 | 7 / 0 | 84 / 0 | 35 |
| 4 | 84 | 60 / 40 / 32 | 49 / 31 / 25 | 56 / 54 / 43 | 0 | 10 / 9 / 10 | 10 / 9 / 10 | 7 / 0 | 84 / 0 | 35 |
| 5 | 105 | 65 / 47 / 40 | 47 / 33 / 25 | 74 / 68 / 58 | 0 | 12 / 12 / 12 | 12 / 12 / 12 | 7 / 0 | 84 / 0 | 35 |
| 6 | 126 | 59 / 50 / 44 | 50 / 32 / 23 | 83 / 86 / 79 | 0 | 14 / 14 / 14 | 14 / 14 / 14 | 7 / 0 | 84 / 0 | 35 |
| 7 | 129 | 34 / 32 / 32 | 30 / 22 / 23 | 87 / 96 / 88 | 0 | 17 / 16 / 17 | 17 / 16 / 17 | 7 / 0 | 72 / 0 | 20 |
| 8 | 129 | 20 / 28 / 31 | 22 / 25 / 23 | 85 / 99 / 96 | 0 | 20 / 20 / 20 | 20 / 20 / 20 | 7 / 0 | 70 / 0 | 17.5 |

## every 2nd day

lesson-and-recall, 20% missed, practice every-2nd-day, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 12 | 23 / 14 / 9 | 22 / 10 / 5 | 1 / 4 / 4 | 0 | 2 / 3 / 3 | 2 / 3 / 3 | 2 / 1 | 25 / 0 | 14.25 |
| 2 | 21 | 30 / 20 / 18 | 20 / 13 / 12 | 11 / 11 / 10 | 0 | 3 / 4 / 4 | 4 / 4 / 4 | 3 / 0 | 36 / 0 | 15 |
| 3 | 33 | 31 / 24 / 22 | 29 / 17 / 14 | 13 / 18 / 18 | 0 | 6 / 7 / 7 | 6 / 7 / 7 | 4 / 0 | 48 / 0 | 20 |
| 4 | 42 | 30 / 25 / 21 | 19 / 14 / 12 | 24 / 29 / 27 | 0 | 9 / 9 / 9 | 9 / 9 / 10 | 3 / 0 | 36 / 0 | 15 |
| 5 | 54 | 29 / 23 / 23 | 24 / 18 / 18 | 29 / 34 / 32 | 0 | 12 / 12 / 12 | 12 / 12 / 12 | 4 / 0 | 48 / 0 | 20 |
| 6 | 63 | 24 / 22 / 20 | 19 / 14 / 12 | 34 / 42 / 40 | 0 | 14 / 14 / 13 | 14 / 14 / 14 | 3 / 0 | 36 / 0 | 15 |
| 7 | 75 | 28 / 24 / 21 | 25 / 19 / 16 | 37 / 47 / 45 | 0 | 17 / 17 / 17 | 17 / 17 / 17 | 4 / 0 | 48 / 0 | 20 |
| 8 | 84 | 33 / 22 / 24 | 18 / 15 / 12 | 52 / 54 / 57 | 0 | 18 / 18 / 17 | 18 / 19 / 18 | 3 / 0 | 36 / 0 | 15 |

## once a week

lesson-and-recall, 20% missed, practice weekly, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3 | 6 / 3 / 3 | 3 / 0 / 0 | 3 / 3 / 3 | 0 | 6 / 5 / 3 | 6 / 5 / 3 | 0 / 0 | 0 / 0 | 2 |
| 2 | 6 | 6 / 5 / 3 | 6 / 2 / 0 | 3 / 6 / 6 | 0 | 6 / 12 / 10 | 7 / 12 / 10 | 0 / 1 | 5 / 0 | 3.25 |
| 3 | 9 | 9 / 4 / 5 | 7 / 2 / 3 | 5 / 8 / 8 | 0 | 6 / 13 / 10 | 7 / 13 / 11 | 1 / 0 | 9 / 0 | 4.25 |
| 4 | 12 | 9 / 9 / 5 | 6 / 5 / 3 | 8 / 12 / 10 | 0 | 13 / 13 / 17 | 13 / 14 / 17 | 1 / 0 | 11 / 0 | 4.75 |
| 5 | 15 | 12 / 6 / 4 | 8 / 4 / 3 | 12 / 14 / 11 | 0 | 13 / 13 / 17 | 14 / 14 / 18 | 1 / 0 | 12 / 0 | 5 |
| 6 | 18 | 9 / 8 / 5 | 6 / 7 / 2 | 15 / 15 / 14 | 0 | 13 / 19 / 20 | 14 / 19 / 20 | 1 / 0 | 12 / 0 | 5 |
| 7 | 21 | 8 / 5 / 11 | 7 / 1 / 7 | 16 / 19 / 18 | 0 | 20 / 20 / 17 | 20 / 20 / 21 | 1 / 0 | 12 / 0 | 5 |
| 8 | 24 | 11 / 5 / 3 | 9 / 6 / 0 | 18 / 18 / 21 | 0 | 25 / 20 / 24 | 25 / 21 / 24 | 1 / 0 | 12 / 0 | 5 |

## 14-day gap

lesson-and-recall, 20% missed, practice gap, Quiet never, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 49 / 37 / 16 | 45 / 26 / 10 | 4 / 11 / 6 | 0 | 2 / 2 / 2 | 2 / 2 / 2 | 4 / 2 | 60 / 0 | 29 |
| 2 | 42 | 64 / 51 / 41 | 48 / 34 / 23 | 20 / 28 / 24 | 0 | 4 / 4 / 4 | 4 / 4 / 4 | 7 / 0 | 84 / 0 | 35 |
| 3 | 63 | 52 / 45 / 34 | 44 / 33 / 28 | 28 / 40 / 30 | 0 | 7 / 7 / 7 | 7 / 7 / 7 | 7 / 0 | 84 / 0 | 35 |
| 4 | 63 | 10 / 6 / 12 | 0 / 0 / 0 | 38 / 46 / 42 | 0 | 13 / 13 / 13 | 13 / 13 / 13 | 0 / 0 | 0 / 0 | 0 |
| 5 | 63 | 7 / 4 / 4 | 0 / 0 / 0 | 45 / 50 / 46 | 0 | 20 / 20 / 20 | 20 / 20 / 20 | 0 / 0 | 0 / 0 | 0 |
| 6 | 84 | 51 / 50 / 35 | 44 / 34 / 27 | 52 / 66 / 54 | 0 | 23 / 23 / 22 | 23 / 23 / 22 | 7 / 0 | 84 / 0 | 35 |
| 7 | 105 | 54 / 33 / 35 | 49 / 33 / 23 | 57 / 66 / 66 | 0 | 12 / 13 / 13 | 23 / 23 / 23 | 7 / 0 | 84 / 0 | 35 |
| 8 | 126 | 54 / 53 / 30 | 38 / 37 / 30 | 73 / 82 / 66 | 0 | 15 / 15 / 15 | 23 / 23 / 23 | 7 / 0 | 84 / 0 | 35 |

## always Quiet

lesson-and-recall, 20% missed, practice daily, Quiet always, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 55 / 16 / 24 | 52 / 0 / 19 | 3 / 0 / 5 | 16 | 1 / 5 / 2 | 1 / 5 / 2 | 4 / 2 | 50 / 0 | 26.5 |
| 2 | 42 | 72 / 22 / 49 | 63 / 0 / 42 | 12 / 0 / 12 | 38 | 2 / 12 / 2 | 2 / 12 / 2 | 7 / 0 | 84 / 0 | 35 |
| 3 | 63 | 71 / 21 / 55 | 64 / 0 / 39 | 19 / 0 / 28 | 59 | 4 / 19 / 4 | 4 / 19 / 4 | 7 / 0 | 84 / 0 | 35 |
| 4 | 84 | 71 / 18 / 49 | 59 / 0 / 44 | 31 / 0 / 33 | 77 | 5 / 26 / 5 | 5 / 26 / 5 | 7 / 0 | 84 / 0 | 35 |
| 5 | 105 | 71 / 25 / 57 | 60 / 0 / 43 | 42 / 0 / 47 | 102 | 6 / 33 / 6 | 6 / 33 / 6 | 7 / 0 | 84 / 0 | 35 |
| 6 | 126 | 65 / 16 / 57 | 57 / 0 / 45 | 50 / 0 / 59 | 118 | 8 / 40 / 8 | 8 / 40 / 8 | 7 / 0 | 84 / 0 | 35 |
| 7 | 129 | 38 / 5 / 43 | 36 / 0 / 39 | 52 / 0 / 63 | 123 | 10 / 47 / 10 | 10 / 47 / 10 | 7 / 0 | 72 / 0 | 20 |
| 8 | 129 | 33 / 5 / 27 | 36 / 0 / 34 | 49 / 0 / 56 | 128 | 13 / 54 / 13 | 13 / 54 / 13 | 7 / 0 | 70 / 0 | 17.5 |

## Quiet every other sitting

lesson-and-recall, 20% missed, practice daily, Quiet alternate, Focus none.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 54 / 28 / 17 | 45 / 24 / 9 | 9 / 4 / 8 | 0 | 1 / 2 / 1 | 2 / 2 / 2 | 4 / 2 | 57 / 0 | 28.25 |
| 2 | 42 | 64 / 45 / 35 | 53 / 25 / 27 | 20 / 0 / 16 | 24 | 4 / 5 / 4 | 4 / 5 / 4 | 7 / 0 | 84 / 0 | 35 |
| 3 | 63 | 56 / 43 / 44 | 47 / 31 / 26 | 29 / 36 / 34 | 0 | 6 / 6 / 6 | 6 / 6 / 6 | 7 / 0 | 84 / 0 | 35 |
| 4 | 84 | 59 / 50 / 35 | 45 / 29 / 31 | 43 / 0 / 38 | 57 | 8 / 9 / 8 | 8 / 9 / 8 | 7 / 0 | 84 / 0 | 35 |
| 5 | 105 | 60 / 37 / 40 | 43 / 35 / 26 | 60 / 59 / 52 | 0 | 10 / 11 / 10 | 10 / 11 / 10 | 7 / 0 | 84 / 0 | 35 |
| 6 | 126 | 59 / 46 / 38 | 48 / 29 / 26 | 71 / 0 / 64 | 76 | 13 / 13 / 13 | 13 / 13 / 13 | 7 / 0 | 84 / 0 | 35 |
| 7 | 129 | 29 / 38 / 35 | 27 / 26 / 22 | 73 / 88 / 77 | 0 | 15 / 16 / 15 | 15 / 16 / 15 | 7 / 0 | 72 / 0 | 20 |
| 8 | 129 | 24 / 19 / 25 | 27 / 23 / 20 | 70 / 0 / 82 | 84 | 18 / 17 / 18 | 18 / 18 / 18 | 7 / 0 | 70 / 0 | 17.5 |

## 10 in Focus

lesson-and-recall, 20% missed, practice daily, Quiet never, Focus 10.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 51 / 36 / 20 | 43 / 27 / 12 | 8 / 9 / 8 | 0 | 2 / 2 / 2 | 2 / 2 / 2 | 5 / 1 | 61 / 0 | 29.25 |
| 2 | 42 | 60 / 47 / 44 | 48 / 28 / 29 | 20 / 28 / 23 | 0 | 5 / 4 / 5 | 5 / 4 / 5 | 7 / 0 | 84 / 0 | 35 |
| 3 | 63 | 53 / 44 / 40 | 45 / 33 / 27 | 28 / 39 / 36 | 0 | 7 / 7 / 7 | 7 / 7 / 7 | 7 / 0 | 84 / 0 | 35 |
| 4 | 84 | 59 / 50 / 42 | 44 / 33 / 28 | 43 / 56 / 50 | 0 | 9 / 9 / 9 | 9 / 9 / 9 | 7 / 0 | 84 / 0 | 35 |
| 5 | 105 | 55 / 44 / 44 | 41 / 34 / 30 | 57 / 66 / 64 | 0 | 11 / 11 / 11 | 11 / 11 / 11 | 7 / 0 | 84 / 0 | 35 |
| 6 | 126 | 55 / 56 / 39 | 44 / 33 / 28 | 68 / 89 / 75 | 0 | 14 / 14 / 14 | 14 / 14 / 14 | 7 / 0 | 84 / 0 | 35 |
| 7 | 129 | 25 / 27 / 34 | 25 / 26 / 24 | 68 / 90 / 85 | 0 | 17 / 17 / 17 | 17 / 17 / 17 | 7 / 0 | 72 / 0 | 20 |
| 8 | 129 | 23 / 26 / 25 | 21 / 26 / 23 | 70 / 90 / 87 | 0 | 19 / 19 / 20 | 19 / 19 / 20 | 7 / 0 | 70 / 0 | 17.5 |

Phrases not in Focus:

| Week | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 44 / 27 / 16 | 37 / 18 / 8 | 7 / 9 / 8 | 0 | 2 / 2 / 2 | 2 / 2 / 2 |
| 2 | 49 / 34 / 31 | 39 / 18 / 21 | 17 / 25 / 18 | 0 | 5 / 4 / 5 | 5 / 4 / 5 |
| 3 | 40 / 34 / 31 | 34 / 27 / 20 | 23 / 32 / 29 | 0 | 7 / 7 / 7 | 7 / 7 / 7 |
| 4 | 54 / 44 / 36 | 38 / 26 / 21 | 39 / 50 / 44 | 0 | 9 / 9 / 9 | 9 / 9 / 9 |
| 5 | 53 / 39 / 37 | 39 / 28 / 25 | 53 / 61 / 56 | 0 | 11 / 11 / 11 | 11 / 11 / 11 |
| 6 | 52 / 52 / 36 | 40 / 31 / 22 | 65 / 82 / 70 | 0 | 14 / 14 / 14 | 14 / 14 / 14 |
| 7 | 22 / 24 / 31 | 25 / 23 / 22 | 62 / 83 / 79 | 0 | 17 / 17 / 17 | 17 / 17 / 17 |
| 8 | 21 / 24 / 22 | 18 / 23 / 22 | 65 / 84 / 79 | 0 | 19 / 19 / 20 | 19 / 19 / 20 |

## 4 min, lesson

lesson, 20% missed, practice daily, Quiet never, Focus none, 4 minutes a day.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 42 | 81 / 36 / 18 | 55 / 11 / 0 | 26 / 25 / 18 | 0 | 4 / 4 / 3 | 4 / 4 / 3 | 0 / 0 | 24 / 0 | 34 |
| 2 | 84 | 87 / 52 / 42 | 50 / 13 / 7 | 63 / 64 / 53 | 0 | 10 / 9 / 9 | 10 / 9 / 9 | 0 / 0 | 28 / 0 | 35 |
| 3 | 126 | 86 / 54 / 44 | 50 / 14 / 6 | 99 / 104 / 91 | 0 | 15 / 15 / 14 | 15 / 15 / 14 | 0 / 0 | 28 / 0 | 35 |
| 4 | 129 | 24 / 44 / 50 | 47 / 46 / 42 | 76 / 102 / 99 | 0 | 16 / 17 / 16 | 16 / 17 / 16 | 13 / 0 | 132 / 0 | 35 |
| 5 | 129 | 19 / 51 / 45 | 44 / 52 / 44 | 51 / 101 / 100 | 0 | 16 / 16 / 16 | 16 / 17 / 16 | 14 / 0 | 140 / 0 | 35 |
| 6 | 129 | 22 / 43 / 42 | 32 / 53 / 55 | 41 / 91 / 87 | 0 | 15 / 15 / 15 | 16 / 17 / 16 | 14 / 0 | 140 / 0 | 35 |
| 7 | 129 | 20 / 30 / 26 | 24 / 60 / 56 | 37 / 61 / 57 | 0 | 14 / 13 / 13 | 16 / 17 / 16 | 14 / 0 | 140 / 0 | 35 |
| 8 | 129 | 40 / 38 / 34 | 33 / 59 / 48 | 44 / 40 / 43 | 0 | 10 / 11 / 10 | 16 / 17 / 16 | 14 / 0 | 140 / 0 | 35 |

## 4 min, lesson-and-recall

lesson-and-recall, 20% missed, practice daily, Quiet never, Focus none, 4 minutes a day.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 24 | 57 / 42 / 24 | 49 / 30 / 14 | 8 / 12 / 10 | 0 | 2 / 2 / 2 | 2 / 2 / 2 | 6 / 0 | 69 / 0 | 33.25 |
| 2 | 45 | 65 / 44 / 38 | 52 / 28 / 25 | 21 / 28 / 23 | 0 | 4 / 4 / 4 | 4 / 4 / 4 | 7 / 0 | 84 / 0 | 35 |
| 3 | 66 | 58 / 40 / 41 | 45 / 33 / 27 | 34 / 35 / 37 | 0 | 7 / 7 / 6 | 7 / 7 / 6 | 7 / 0 | 84 / 0 | 35 |
| 4 | 87 | 55 / 53 / 38 | 47 / 30 / 28 | 42 / 58 / 47 | 0 | 9 / 9 / 8 | 9 / 9 / 8 | 7 / 0 | 84 / 0 | 35 |
| 5 | 108 | 51 / 52 / 37 | 38 / 39 / 28 | 55 / 71 / 56 | 0 | 11 / 11 / 11 | 11 / 11 / 11 | 7 / 0 | 84 / 0 | 35 |
| 6 | 129 | 55 / 49 / 40 | 47 / 29 / 29 | 63 / 91 / 67 | 0 | 14 / 13 / 14 | 14 / 13 / 14 | 7 / 0 | 84 / 0 | 35 |
| 7 | 129 | 27 / 48 / 49 | 37 / 64 / 39 | 53 / 75 / 77 | 0 | 13 / 13 / 13 | 14 / 14 / 14 | 14 / 0 | 140 / 0 | 35 |
| 8 | 129 | 31 / 42 / 45 | 39 / 48 / 53 | 45 / 69 / 69 | 0 | 12 / 12 / 12 | 14 / 14 / 14 | 14 / 0 | 140 / 0 | 35 |

## 4 min, recall-first

recall-first, 20% missed, practice daily, Quiet never, Focus none, 4 minutes a day.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 15 | 40 / 38 / 23 | 40 / 38 / 23 | 0 / 0 / 0 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 10 / 0 | 86 / 2 | 32 |
| 2 | 18 | 38 / 29 / 39 | 37 / 29 / 38 | 0 / 0 / 0 | 0 | 0 / 1 / 1 | 1 / 1 / 1 | 18 / 0 | 101 / 26 | 33.75 |
| 3 | 21 | 23 / 29 / 17 | 23 / 29 / 14 | 0 / 0 / 1 | 0 | 1 / 1 / 0 | 1 / 1 / 1 | 20 / 0 | 63 / 57 | 32 |
| 4 | 21 | 35 / 21 / 37 | 34 / 21 / 38 | 0 / 0 / 0 | 0 | 1 / 0 / 1 | 1 / 1 / 1 | 21 / 0 | 93 / 37 | 32.5 |
| 5 | 24 | 33 / 28 / 40 | 33 / 27 / 40 | 0 / 0 / 0 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 20 / 0 | 97 / 26 | 32.75 |
| 6 | 24 | 25 / 16 / 34 | 24 / 16 / 34 | 1 / 0 / 0 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 21 / 0 | 74 / 54 | 32 |
| 7 | 27 | 31 / 28 / 15 | 31 / 26 / 13 | 1 / 2 / 2 | 0 | 1 / 1 / 0 | 1 / 1 / 1 | 19 / 0 | 67 / 51 | 31.5 |
| 8 | 27 | 36 / 34 / 37 | 36 / 35 / 37 | 1 / 1 / 2 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 18 / 0 | 108 / 19 | 31.75 |

## 4 min, adaptive

adaptive, 20% missed, practice daily, Quiet never, Focus none, 4 minutes a day.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 24 | 57 / 46 / 20 | 47 / 30 / 14 | 10 / 16 / 6 | 0 | 2 / 2 / 2 | 2 / 2 / 2 | 6 / 0 | 67 / 0 | 32.75 |
| 2 | 45 | 61 / 40 / 40 | 50 / 32 / 23 | 21 / 24 / 23 | 0 | 4 / 4 / 4 | 4 / 4 / 4 | 7 / 0 | 84 / 0 | 35 |
| 3 | 66 | 56 / 45 / 48 | 47 / 32 / 26 | 30 / 37 / 45 | 0 | 7 / 6 / 6 | 7 / 6 / 6 | 7 / 0 | 84 / 0 | 35 |
| 4 | 87 | 61 / 43 / 39 | 45 / 28 / 32 | 46 / 52 / 52 | 0 | 9 / 9 / 9 | 9 / 9 / 9 | 7 / 0 | 84 / 0 | 35 |
| 5 | 108 | 55 / 49 / 41 | 42 / 34 / 29 | 59 / 67 / 64 | 0 | 11 / 11 / 11 | 11 / 11 / 11 | 7 / 0 | 84 / 0 | 35 |
| 6 | 129 | 57 / 43 / 38 | 45 / 29 / 31 | 71 / 81 / 71 | 0 | 14 / 13 / 13 | 14 / 13 / 13 | 7 / 0 | 84 / 0 | 35 |
| 7 | 129 | 29 / 47 / 43 | 41 / 55 / 44 | 59 / 73 / 70 | 0 | 13 / 13 / 12 | 14 / 14 / 14 | 14 / 0 | 140 / 0 | 35 |
| 8 | 129 | 31 / 46 / 46 | 42 / 48 / 50 | 48 / 71 / 66 | 0 | 11 / 12 / 12 | 14 / 14 / 14 | 14 / 0 | 140 / 0 | 35 |

## 8 min, lesson

lesson, 20% missed, practice daily, Quiet never, Focus none, 8 minutes a day.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 84 | 165 / 79 / 41 | 112 / 20 / 0 | 53 / 59 / 41 | 0 | 4 / 4 / 3 | 4 / 4 / 3 | 0 / 0 | 48 / 0 | 68 |
| 2 | 129 | 114 / 106 / 96 | 98 / 66 / 41 | 69 / 99 / 96 | 0 | 8 / 8 / 7 | 8 / 8 / 7 | 13 / 0 | 160 / 0 | 70 |
| 3 | 129 | 36 / 90 / 89 | 72 / 104 / 104 | 33 / 85 / 81 | 0 | 8 / 8 / 8 | 8 / 8 / 8 | 28 / 0 | 280 / 0 | 70 |
| 4 | 129 | 32 / 68 / 70 | 49 / 117 / 114 | 16 / 36 / 37 | 0 | 5 / 5 / 5 | 8 / 8 / 8 | 28 / 0 | 280 / 0 | 70 |
| 5 | 129 | 49 / 67 / 65 | 64 / 100 / 102 | 1 / 3 / 0 | 0 | 1 / 1 / 1 | 8 / 8 / 8 | 28 / 0 | 266 / 4 | 67.5 |
| 6 | 129 | 108 / 104 / 106 | 101 / 98 / 78 | 8 / 9 / 28 | 0 | 1 / 1 / 1 | 8 / 8 / 8 | 28 / 0 | 277 / 0 | 69.25 |
| 7 | 129 | 46 / 107 / 73 | 53 / 116 / 100 | 1 / 0 / 1 | 0 | 1 / 1 / 1 | 8 / 8 / 8 | 28 / 0 | 269 / 3 | 68 |
| 8 | 129 | 42 / 64 / 55 | 43 / 64 / 56 | 0 / 0 / 0 | 0 | 1 / 1 / 1 | 8 / 8 / 8 | 35 / 0 | 163 / 62 | 56.25 |

## 8 min, lesson-and-recall

lesson-and-recall, 20% missed, practice daily, Quiet never, Focus none, 8 minutes a day.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 48 | 114 / 80 / 51 | 102 / 63 / 27 | 12 / 17 / 24 | 0 | 2 / 2 / 2 | 2 / 2 / 2 | 12 / 0 | 144 / 0 | 68 |
| 2 | 90 | 123 / 96 / 73 | 90 / 61 / 59 | 45 / 52 / 38 | 0 | 4 / 4 / 5 | 4 / 4 / 5 | 14 / 0 | 168 / 0 | 70 |
| 3 | 129 | 106 / 99 / 77 | 94 / 72 / 49 | 57 / 79 / 66 | 0 | 7 / 7 / 7 | 7 / 7 / 7 | 15 / 0 | 176 / 0 | 70 |
| 4 | 129 | 49 / 86 / 102 | 72 / 104 / 104 | 34 / 61 / 64 | 0 | 6 / 6 / 6 | 7 / 7 / 7 | 28 / 0 | 280 / 0 | 70 |
| 5 | 129 | 37 / 76 / 63 | 57 / 114 / 109 | 14 / 23 / 18 | 0 | 4 / 4 / 4 | 7 / 7 / 7 | 28 / 0 | 280 / 0 | 70 |
| 6 | 129 | 47 / 99 / 64 | 60 / 120 / 80 | 1 / 2 / 2 | 0 | 1 / 1 / 1 | 7 / 7 / 7 | 29 / 0 | 260 / 7 | 66.75 |
| 7 | 129 | 60 / 111 / 98 | 59 / 109 / 98 | 2 / 4 / 2 | 0 | 1 / 1 / 1 | 7 / 7 / 7 | 30 / 0 | 266 / 7 | 68.25 |
| 8 | 129 | 51 / 68 / 71 | 53 / 72 / 73 | 0 / 0 / 0 | 0 | 1 / 1 / 1 | 7 / 7 / 7 | 29 / 0 | 198 / 29 | 56.75 |

## 8 min, recall-first

recall-first, 20% missed, practice daily, Quiet never, Focus none, 8 minutes a day.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 27 | 97 / 56 / 48 | 97 / 55 / 47 | 0 / 1 / 1 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 19 / 0 | 172 / 7 | 62.75 |
| 2 | 33 | 57 / 52 / 43 | 55 / 52 / 44 | 1 / 0 / 0 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 33 / 0 | 145 / 80 | 60.25 |
| 3 | 39 | 71 / 63 / 53 | 72 / 63 / 52 | 0 / 0 / 0 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 29 / 0 | 181 / 44 | 60.25 |
| 4 | 45 | 62 / 61 / 33 | 60 / 60 / 31 | 1 / 1 / 0 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 34 / 0 | 145 / 85 | 61.5 |
| 5 | 51 | 71 / 67 / 56 | 71 / 67 / 56 | 0 / 0 / 0 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 31 / 0 | 188 / 36 | 60 |
| 6 | 54 | 54 / 58 / 69 | 53 / 58 / 68 | 0 / 0 / 1 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 35 / 0 | 176 / 56 | 60 |
| 7 | 60 | 54 / 48 / 51 | 54 / 48 / 51 | 0 / 0 / 1 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 34 / 0 | 147 / 76 | 59.75 |
| 8 | 63 | 60 / 45 / 53 | 60 / 43 / 54 | 0 / 2 / 0 | 0 | 1 / 1 / 1 | 1 / 1 / 1 | 36 / 0 | 154 / 78 | 60 |

## 8 min, adaptive

adaptive, 20% missed, practice daily, Quiet never, Focus none, 8 minutes a day.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 48 | 129 / 79 / 50 | 108 / 57 / 27 | 21 / 22 / 23 | 0 | 2 / 2 / 2 | 2 / 2 / 2 | 12 / 0 | 144 / 0 | 68 |
| 2 | 90 | 112 / 87 / 75 | 93 / 60 / 57 | 40 / 49 / 41 | 0 | 4 / 4 / 4 | 4 / 4 / 4 | 14 / 0 | 168 / 0 | 70 |
| 3 | 129 | 111 / 98 / 80 | 93 / 68 / 54 | 58 / 79 / 67 | 0 | 7 / 6 / 6 | 7 / 6 / 6 | 15 / 0 | 176 / 0 | 70 |
| 4 | 129 | 50 / 84 / 94 | 73 / 107 / 100 | 35 / 56 / 61 | 0 | 6 / 6 / 6 | 7 / 7 / 7 | 28 / 0 | 280 / 0 | 70 |
| 5 | 129 | 42 / 54 / 85 | 61 / 96 / 123 | 16 / 14 / 23 | 0 | 4 / 4 / 3 | 7 / 7 / 7 | 28 / 0 | 280 / 0 | 70 |
| 6 | 129 | 81 / 73 / 76 | 93 / 83 / 96 | 4 / 4 / 3 | 0 | 1 / 1 / 1 | 7 / 7 / 7 | 29 / 0 | 272 / 1 | 68.25 |
| 7 | 129 | 75 / 93 / 111 | 78 / 95 / 107 | 1 / 2 / 7 | 0 | 1 / 1 / 1 | 7 / 7 / 7 | 28 / 0 | 280 / 0 | 70 |
| 8 | 129 | 47 / 78 / 69 | 47 / 80 / 75 | 1 / 0 / 1 | 0 | 1 / 1 / 1 | 7 / 7 / 7 | 32 / 0 | 202 / 49 | 62.75 |

## overloaded

lesson, 40% missed, practice daily, Quiet never, Focus 10.

| Week | Introduced | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) | Recalls full / short | Answers due / extra | Modeled minutes |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 21 | 49 / 16 / 8 | 30 / 3 / 0 | 19 / 13 / 8 | 0 | 5 / 4 / 3 | 5 / 4 / 3 | 0 / 0 | 12 / 0 | 17 |
| 2 | 42 | 44 / 20 / 17 | 26 / 7 / 2 | 37 / 26 / 23 | 0 | 10 / 10 / 9 | 10 / 10 / 9 | 0 / 0 | 14 / 0 | 17.5 |
| 3 | 63 | 44 / 20 / 19 | 27 / 4 / 4 | 54 / 42 / 38 | 0 | 16 / 15 / 15 | 16 / 15 / 15 | 0 / 0 | 14 / 0 | 17.5 |
| 4 | 84 | 43 / 23 / 16 | 25 / 7 / 3 | 72 / 58 / 51 | 0 | 21 / 21 / 20 | 21 / 21 / 20 | 0 / 0 | 14 / 0 | 17.5 |
| 5 | 105 | 44 / 18 / 16 | 24 / 7 / 4 | 92 / 69 / 63 | 0 | 26 / 26 / 26 | 26 / 26 / 26 | 0 / 0 | 14 / 0 | 17.5 |
| 6 | 126 | 42 / 26 / 15 | 24 / 8 / 3 | 110 / 87 / 75 | 0 | 32 / 31 / 31 | 32 / 31 / 31 | 0 / 0 | 14 / 0 | 17.5 |
| 7 | 129 | 23 / 23 / 27 | 28 / 18 / 19 | 105 / 92 / 83 | 0 | 33 / 32 / 32 | 33 / 33 / 33 | 6 / 0 | 62 / 0 | 17.5 |
| 8 | 129 | 18 / 23 / 23 | 28 / 22 / 20 | 95 / 93 / 86 | 0 | 31 / 31 / 30 | 33 / 33 / 33 | 7 / 0 | 70 / 0 | 17.5 |

Phrases not in Focus:

| Week | Arrivals | Clears | Backlog | Deferred | Oldest wait (days) | Worst so far (days) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 41 / 11 / 6 | 25 / 1 / 0 | 16 / 10 / 6 | 0 | 5 / 4 / 3 | 5 / 4 / 3 |
| 2 | 36 / 15 / 13 | 22 / 5 / 1 | 30 / 20 / 18 | 0 | 10 / 10 / 9 | 10 / 10 / 9 |
| 3 | 36 / 17 / 16 | 21 / 3 / 3 | 45 / 34 / 31 | 0 | 16 / 15 / 15 | 16 / 15 / 15 |
| 4 | 41 / 22 / 14 | 24 / 6 / 2 | 62 / 50 / 43 | 0 | 21 / 21 / 20 | 21 / 21 / 20 |
| 5 | 43 / 18 / 15 | 23 / 5 / 3 | 82 / 63 / 55 | 0 | 26 / 26 / 26 | 26 / 26 / 26 |
| 6 | 41 / 23 / 14 | 23 / 7 / 2 | 100 / 79 / 67 | 0 | 32 / 31 / 31 | 32 / 31 / 31 |
| 7 | 19 / 20 / 23 | 24 / 15 / 15 | 95 / 84 / 75 | 0 | 33 / 32 / 32 | 33 / 33 / 33 |
| 8 | 17 / 21 / 21 | 24 / 20 / 18 | 88 / 85 / 78 | 0 | 31 / 31 / 30 | 33 / 33 / 33 |

## Exact starting sizes

Computed from the queue rules, not simulated over time. Phrases here never block each other; spare means ten learned phrases that are not due.

| Due phrases | Spare learned | Recall offered | Due | Extra | Opening, 6 checks | Opening, 8 checks | Opening, 10 checks |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 0 | no | none | 0 | 0 | 0 | 0 | 0 |
| 0 | yes | recall | 0 | 6 | 0 | 0 | 0 |
| 1 | no | short | 1 | 0 | 1 | 1 | 0 |
| 1 | yes | recall | 1 | 5 | 1 | 1 | 0 |
| 3 | no | short | 3 | 0 | 3 | 2 | 0 |
| 3 | yes | recall | 3 | 3 | 3 | 2 | 0 |
| 5 | no | short | 5 | 0 | 3 | 2 | 0 |
| 5 | yes | recall | 5 | 1 | 3 | 2 | 0 |
| 6 | no | recall | 6 | 0 | 3 | 2 | 0 |
| 6 | yes | recall | 6 | 0 | 3 | 2 | 0 |
| 10 | no | recall | 10 | 0 | 3 | 2 | 0 |
| 10 | yes | recall | 10 | 0 | 3 | 2 | 0 |
| 31 | no | recall | 10 | 0 | 3 | 2 | 0 |
| 31 | yes | recall | 10 | 0 | 3 | 2 | 0 |
| 60 | no | recall | 10 | 0 | 3 | 2 | 0 |
| 60 | yes | recall | 10 | 0 | 3 | 2 | 0 |

## What this shows and doesn’t

- Due backlog, all Directions, higher at the end of week 8 than of week 4: base (142 to 238); lesson only (201 to 291); adaptive (76 to 171); adaptive, 14-day gap (66 to 122); adaptive, always Quiet (40 to 84); lesson only, 14-day gap (161 to 309); no misses (100 to 157); 40% missed (153 to 280); every 2nd day (80 to 163); once a week (30 to 57); 14-day gap (126 to 221); always Quiet (64 to 105); Quiet every other sitting (81 to 152); 10 in Focus (149 to 247); 4 min, lesson-and-recall (147 to 183); 4 min, adaptive (150 to 185); overloaded (181 to 274).
- Lower at week 8 than at week 4: 4 min, lesson (277 to 127); 8 min, lesson (89 to 0); 8 min, lesson-and-recall (159 to 0); 8 min, adaptive (152 to 2). Their highest week-end backlog: 4 min, lesson 294; 8 min, lesson 264; 8 min, lesson-and-recall 202; 8 min, adaptive 204.
- Under 10 at every week end: recall first (9 of 129 phrases taught); 4 min, recall-first (27 of 129 phrases taught); 8 min, recall-first (63 of 129 phrases taught). Little backlog there goes with few new phrases being taught.
- The longest waits in any scenario: Speak 46 days (lesson only, 14-day gap), Listen 54 days (adaptive, always Quiet), See 46 days (lesson only, 14-day gap).
- 14 of 24 scenarios taught the whole course within 56 days. After that no new phrases arrive, so a late fall in backlog does not mean the same pace of lessons could be kept up.
- Extra practice was at most 40% of review answers (recall first).
- It does not show what anyone remembers, how long real sittings take, how often real learners miss, or what they would choose to do. Misses here do not depend on the wait, so a long wait costs nothing in this model.
