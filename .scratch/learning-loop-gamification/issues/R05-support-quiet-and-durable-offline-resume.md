# R05: Support Quiet and durable offline resume

**Spec:** [Sequential Plan R05](../spec.md#sequential-plan), M05, M06, M07 (per run), the resume part of M03

**What to build:** A lesson can be paused or force-closed anywhere, offline too, and continues at the same step with nothing counted twice. One Quiet setting for the whole app and every language.

**Blocked by:** R04 (done)

**Status:** done, 2026-12-29. [Evidence](../evidence/R05/README.md)

**First run** (2026-12-29, by root, reported; the session that wrote this couldn't open its log)

- 395 of 395 unit tests, the default build and the preview build passed. 52 of 54 browser scenarios passed.
- `sound` failed in both browsers, at the prompt check after Next. Cause, from the code: Next now saves the step before the next question appears, and the check read the prompt at once, so it saw the previous question. The app was right. The check now waits for the question, then compares the whole prompt as before, and the step number too.
- The final code then passed everything, the nine default suites included.

**Scoped overrides**

- R02's "Can’t listen now" for one lesson is replaced: it now turns Quiet on (Jakub, 2026-12-29).
- Still a private slice (`LINGO_LOOP=1`), new preview databases only. No release or destructive action.

**Choices made here**

- The attempt saves its step and, per question, whether Help or other phrases were opened, the choices were shown, the recording was heard, or the Korean was written. These marks are only ever added.
- Nothing is shown until its mark is in the database. If that fails, or takes over 3 seconds for Help and other phrases, they stay closed, with "Retry save". This replaces the first version, which opened them anyway and kept a copy in localStorage. With no unanswered question waiting, there is nothing to save and they open as usual.
- Phrases on screen in **any** tab cost the question that waits or arrives meanwhile. A tab showing phrases says so in localStorage. The lesson reads that in the same transaction that shows or answers a question.
- A tab in the background costs nothing. When it comes back with phrases open, it stays covered until its use is saved.
- The review before a retry counts as phrases for other tabs, because it shows answers.
- One open attempt per language. Continue, Retry and Revisit wait until it is finished or discarded.
- Opening Help, Phrasebook, Topics, Conversations or the Echo lab while paused costs the waiting question. Settings and closing the app don't.
- Quiet has its own button inside Help and on full-screen cards, where the page behind can't be reached.
- A question with a withheld option is replaced by the same skill's check from another approved form. With no replacement, it blocks without counting as answered. A due review is skipped.
- A question written once stays written. In Quiet a manual Listen question gives no Grade, and a Conversation run is saved without changing its schedule.
- A replay that fails after the recording was heard changes nothing. R02 said so, but its code turned the question into its written form.
- Attempts left half done by an older preview can't be resumed. Their answers stay.

**Out of scope:** The language header (R06). Credit for finishes in two languages on one date (R06: only Korean has lessons). Review limits (R07).

**Acceptance criteria**

"Browser" means `npm run test:loop:browser`, in Chromium and Playwright WebKit. Ticked only after a green run of the final code.

- [x] Killed offline at every kind of step, the same step returns, with one answer, Grade, finish and credited day in total. *Browser: `resumeEverywhere`*
- [x] Help on the screen when the app is killed still costs the question. *Browser: `resumeEverywhere`, `oneRun`*
- [x] While a mark can't be saved, no phrase, written Korean or recall choice appears. *Browser: `failedSaves`, `otherTab`*
- [x] Phrases in another tab cost the waiting or arriving question, and no other. *Browser: `otherTab`, `otherTabReview`; unit*
- [x] A paused retest keeps its form and order of choices. *Browser: `resumeRetest`*
- [x] A tab that is behind catches up. A discarded attempt takes no answer, finish or credit. *Browser: `staleTab`, `leaveAndRoutes`*
- [x] Looking phrases up while paused costs only the waiting question. *Browser: `pausedReference`*
- [x] Refused saves retry once each. *Browser: `failedSaves`, `retrySave`*
- [x] Withheld content is replaced or blocks, then recovers, pauses and discards with no finish. *Browser: `blockedContent`; unit*
- [x] Two finishes credited at once give one day and one celebration. *Browser: `twoRuns`*
- [x] In Quiet nothing plays by itself in lessons, Learn, Start Here, Conversations or Watch. Play still works. *Browser: `quietLesson`, `quietEverywhere`; unit*
- [x] In Quiet a lesson earns the same score, and reading grades no Listen. *Browser: `quietLesson`, `quietTwoPacks`*
- [x] No microphone is offered in Learn, Start Here or a Conversation in Quiet, and Learn does offer it with Quiet off. *Browser: `quietEverywhere`, with Echo on and its model held at loading; unit*
- [x] Quiet works inside Help and on full-screen cards, and nothing covers it. *Browser: `quietFullScreen`*
- [x] Quiet and the paused Korean lesson survive Korean → Lab → Korean. *Browser: `quietTwoPacks`*
- [x] Pause, Resume, Discard and Quiet work by keyboard, and the header fits at 320 px and, on a 390 px screen, at 200% text. *Browser: `keyboardLargeText`*
- [x] The default build has no Quiet and still plays by itself. *Browser: `flagOff`; the nine default suites*

**Known limits**

- If the browser refuses localStorage, a tab with phrases open can't announce itself. It still marks each new question itself, within about a second.
- A tab killed with phrases open can cost a question that appears in the next 3 seconds.
- The app can't see another app, device or browser profile.
- If the phone dies at the instant Quiet is switched, that switch can be lost.
- Start Here's own listening check still needs a pressed Listen. It earns no daily credit.
- The written check is equally hard by design (same choices and skill), not measured on people.
- A lesson can't start on a plain-http network address: `crypto.randomUUID` needs https or localhost. This was so before R05, and matters for the device check in R03.

**Needs a real device (R03, R14)**

- iPhone Safari and the installed app: force-close, coming back from the background, and whether the cover shows before the old picture does.
- The silent switch and other audio.
- VoiceOver on Quiet, the "Couldn’t save" notice and resumed steps.
- A real microphone and the loaded speech model. The browser test only shows whether the button appears.
