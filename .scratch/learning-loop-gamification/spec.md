# Lingo Lite learning loop and Korean travel starter pack

**Status** — Independent final review complete, subject to the implementation acceptance tests below. Jakub resolved [O1, O2, O6 and O7](#recorded-product-decisions-and-release-validation). Implementation is approved ticket by ticket. On 2026-12-30 Jakub approved the release, on condition that the automated checks pass. The new production builds and CI are still being verified.

**Revision, 2027-01-01.** After the first real day, finishing it felt like nothing. Jakub approved a game-like Home and daily finish: an illustrated trip with Flap, a streak and day stamps that progress, and a celebration to remember ([ADR 0013](../../docs/adr/0013-a-game-like-home-and-finish.md)). The Home, Lesson and Finish rows and the visual direction below are changed to match. Learning rules, scoring, reviews, daily credit, freezes, storage, consent, Quiet and offline behaviour are not.

**Revision, 2026-12-30.** For this release Jakub waived the physical iPhone rehearsal and the English copy review ([ADR 0011](../../docs/adr/0011-release-without-iphone-rehearsal-or-english-review.md)). Neither was performed. This overrides every requirement below for either before this release, including in M15, M16, the storage rules and R14. The automated safety checks are not waived.

**Revision, 2026-12-29.** Jakub removed Ignore from the relaunched app (O8) and approved a practical validation gate for a mainly single-user app (O9). See [the decisions](#recorded-product-decisions-and-release-validation) and [the changed sequence](#sequential-plan). The learning path, 80% rule, daily credit, multilingual behaviour, and offline and reset safety are unchanged.

Jakub’s latest brainstorm governs this revision. The [29 earlier ticket files](issues/) are superseded and non-executable. The December 25 approval applies only to the [spec and sequence recorded at `e8742d4`](https://github.com/turinglabs-biz/lingo-lite/tree/e8742d4/.scratch/learning-loop-gamification). Historical ticket contents and approval comments are retained. The comparison baseline cited by that spec is `717ad2a`. The R-prefixed sequence below is a proposal in this document only.

## Problem Statement

I have a few minutes before my train. I want to open Lingo Lite, practise something I can use on the trip, and clearly see when I’m done. Today a Batch can be long, reviews can crowd out new material, and finishing an activity tells me little about what I remembered or can use.

I also need to learn without disturbing anyone, retrieve a phrase in the middle of practice and come back where I left off. When I switch languages or travel, I expect my daily effort to count once and each language to remember its own place.

## Solution

**In plain language.** Do one short lesson each day. Start with a few things worth remembering, learn up to three useful Expressions, and use them in a mix of short challenges. Get a clear finish and credit for showing up even on a tough day. Get at least 80% right on your first answers to the app-checked questions in a path attempt to open the next lesson. On active recall checks, think or say the answer before choosing. A separate self-rating can guide review scheduling. If you miss the threshold, review what went wrong and take a fresh short retest whenever you’re ready. Extra lessons are always voluntary.

The path leads through basic travel tasks in one language at a time. Tap the language flag and name to switch. Your lessons and reviews stay with their language. Your streak, calendar and lifetime achievements follow you. Quiet mode works across the app. After the last lesson, Continue offers bounded recall when reviews are due. When caught up, you can choose a full recall lesson and earn daily credit. The Korean starter pack covers the core travel tasks, with lower-priority phrases available in reference.

## User Stories

1. As a new learner, I want one Continue action with a useful first objective, so that I can start in seconds.
2. As a returning learner, I want my unfinished lesson or retest at the top, so that I can pick up where I left off.
3. As a traveller, I want small ordered milestones, so that I can see what I can study next and how far I have come.
4. As a traveller with an immediate need, I want direct Help and Phrasebook access offline, so that a locked lesson never blocks communication.
5. As a beginner, I want to meet new Expressions with meaning and pronunciation before being tested, so that the test feels fair.
6. As a busy learner, I want a few important reviews and room for new material, so that a backlog does not take over.
7. As a learner trying to remember, I want to think or speak before seeing choices or the answer, so that I practise retrieving it from memory.
8. As a learner without a foreign keyboard, I want the app to check my choices for lesson passes and to use my honest self-rating where appropriate to schedule review.
9. As a quiet learner, I want equally challenging silent work, so that I can keep learning in public or when audio fails.
10. As a learner who makes a mistake, I want to see why and what to try next, so that a miss teaches me something.
11. As a learner who falls below 80%, I want a fresh balanced retry, so that I can demonstrate improvement without memorising a sequence.
12. As a learner who passes with mistakes, I want to move on, so that I can keep making progress while still reviewing weak material.
13. As a learner with limited time, I want a clear end and one daily goal, so that I can leave after a full lesson.
14. As a motivated learner, I want to choose extra practice and earn daily credit when I complete a full meaningful recall lesson while caught up.
15. As a learner who has already passed a lesson, I want to revisit it, so that I can refresh an immediate travel skill.
16. As a first-day learner, I want my first finish celebrated even if I fall short of the pass mark, so that daily effort feels worthwhile.
17. As a learner returning after absence, I want an honest streak and a straightforward next step, so that I can restart without pressure.
18. As a learner with an earned freeze, I want it to protect a missed day automatically, so that I can miss practice without having to manage a shop.
19. As a traveller crossing dates, I want one stable calendar across languages, so that changing timezone or reopening the app does not rewrite my history.
20. As a learner tracking progress, I want to distinguish lesson passes, delayed recall, and estimated retention, so that achievements tell me something specific.
21. As a path finisher, I want a small daily recall lesson or a truthful caught-up message, so that I know what remains.
22. As a multilingual learner, I want the language picker one tap away, so that I can change packs and return to each saved place.
23. As an offline learner, I want content and answers to survive a restart, so that I can finish without a connection.
24. As a learner whose selected pack is unavailable, I want a clear recovery action, so that I can get back to that pack or explicitly choose another.
25. As a VoiceOver or reduced-motion user, I want equivalent progress, feedback and celebration, so that I receive the same information and can finish independently.
26. As an existing learner, I want advance notice that the one-time relaunch permanently deletes my previous learning history on this device and keeps my settings and downloads, so that I know what will happen before I continue.
27. As a product owner, I want matched learning and usability evidence, so that shorter sessions can be assessed for retention as well as completion.
28. As a traveller, I want the core path to cover the exchanges I will actually need and ready access to already published phrases and activities, including material outside the path.

## Implementation Decisions

### Product vocabulary and boundaries

| Concept | Meaning |
| --- | --- |
| Language pack and path | A pack provides stable pack-local IDs, its own ordered lessons, content revision, Catalog, prompt variants and audio capabilities. A path is an ordered set of small travel outcomes. The first unpassed published lesson is the sole unlocked forward lesson. |
| Lesson, challenge and attempt | A lesson is one bounded start-to-finish activity. A challenge is one question or contextual decision with an answer. Teaching, correction, playback, reveal, transitions and saving are interactions outside the challenge count. An attempt has a fixed plan and one first graded response per challenge. A retest has a new attempt and its own score. |
| Completed, passed and reviewed | Completion means finishing all required meaningful decisions in a full saved attempt. Passing requires at least 80% on the first app-checked responses within a path attempt or retest. Recall lessons complete without a path pass. Reviewing a passed lesson leaves the pass intact. |
| Direction and Grade | Speak, Listen and See remain separate scheduling Directions. The active recall prompt can supply Speak scheduling evidence from an eligible checked answer or an honest self-rating. A score-bearing contextual decision or quiet equivalent supplies an Expression Grade only when it independently matches a Direction in the evidence table. |
| Lifetime vs current evidence | Lifetime achievements record specific earned outcomes across packs. Mastery and due schedules are per pack and can change. Path completion describes passing the published path, not mastery or fluency. |

### Surfaces and visual design

Use the existing static PWA shell, routes, bundled typography, storage and offline distribution. The public welcome experience, entry/deep links, installed launch and no-account privacy stay in place. No new dependencies, remote learner records or analytics. Build on local pack storage, existing FSRS and the established offline asset boundary. Device means this browser storage or installed app storage context. Separate devices and independent storage contexts do not share progress.

| Surface | Learner sees and can do |
| --- | --- |
| App header | Flag plus visible language name, with an accessible name such as “Language, Korean”. One tap opens the picker. Quiet is a shared setting available during a lesson and across packs. Help remains one tap away. |
| Home | The place of the next lesson as a drawing with Flap in it, the lesson’s title, one line on what Continue opens, and one primary action, always “Continue”: a paused attempt, a retry, a due review or the next lesson. Under it the streak, this week’s day stamps and the days to the next freeze. Show “Daily goal complete” and the day’s stamp only after the qualifying finish is saved. The stamp shows that day’s finish again, as often as wanted. It reads what was saved and counts, earns and claims nothing. |
| Your path | One tap from Home, not on it. The lessons as stops with their places, each passed, next, in progress, retry available, locked and unavailable in text. Tap a passed lesson to revisit. A locked lesson shows its title and prerequisite. Due reviews, Focus, Conversations and discarding a paused attempt are here too. |
| Lesson | Close or pause, challenge progress such as “3 of 8”, prompt, answers and feedback. In teaching show the Expression, meaning, Romanization first and secondary Hangul by default, Illustration where eligible and labelled Normal and Slow clips. A persistent route back from Help and Phrasebook restores the same prompt, reveal or feedback. |
| First finish of the day | Its own screen, in order: praise in the language on split flaps, Flap, “Daily goal complete”, the streak turning to its new number, today’s stamp on the week, the days to a freeze or the freeze earned, achievements, then the lesson’s outcome and score. “Done for today” is the main action, going on is the second. About 2.6 seconds, and any tap or key skips to the end without pressing what is under it. The pass mark changes the outcome line, never the celebration of the day. |
| Any other finish | One outcome headline, the score where applicable, the next action and “Done for now”, with a small gesture from Flap and a plain “Daily goal complete”. Show actual due work remaining, including limitations. Never launch another lesson automatically. |
| Calendar and achievements | Shared current and longest streak, daily goal status, freeze balance out of five and lifetime achievements with pack attribution where relevant. Connect actual streak membership across rows with a gutter connector and date labels. Use an icy-blue fill, a visible contrasting border, a snowflake and a “Streak frozen” label on frozen dates. The border and label must remain distinguishable from nearby practice cells and across forced-color and large-text layouts. Use separate shapes/text for practised, missed, today pending, future and outside-month cells. Show a past month’s saved decisions and carry the connection across adjacent month views. |

Keep the travel identity: cobalt on ice for text and controls, as on the landing’s board. Drawings, the streak, day stamps and the verdict on an answer have colours of their own (persimmon, jade and night, `src/path/game/game.css`), always with a shape or text beside them. A correct answer fills the progress bar, brings Flap and a few paper flaps, and sounds two notes. Without motion every screen shows its finished state at once. Nothing moves by itself for more than five seconds. Quiet silences the notes. Use the bundled Onest for prompts, choices and feedback and Barlow Semi Condensed for short travel headings. Left-align the objective, prompt and answer stack. On narrow screens the next action sits within reach and flows below feedback at large text sizes. Keep illustrations tied to Expression meaning. Draft palette for contrast testing: ink `#172B46`, ice `#F3F8FC`, cobalt `#1749A6`, frozen `#D9EEFC`, success `#17634D` and correction `#963D27`. Animate the progress mark at answer commit and the path at a new pass. Give the first qualifying finish each day the strongest daily-goal treatment, with a static equivalent. Show simultaneous outcomes together without stacking popups. Use text plus shape and maintain keyboard focus, touch targets, contrast and VoiceOver announcements once per result. Honor system reduced motion and effects preferences. Quiet is app-wide across packs, Help, Phrasebook, reference, Conversations and lesson results. It suppresses audible and haptic feedback, autoplay and automatic mic offers. Explicit Normal and Slow playback remains available wherever a validated clip can be played. Quiet leaves OS volume alone. Haptics are optional, and every result and control works with effects off. Example copy and tokens are design proposals for testing.

### Starting, answering and finishing

A typical full lesson takes **2–4 minutes** and presents **6–10 challenges**, including bounded due recall when eligible and **up to three new Expressions**. Duration is a design target. Replay, deliberate advance and accessibility time remain under learner control. A fresh lesson has a saved plan with approved quiet alternatives, choices and scoring roles. A path lesson, retest or revisit has 6–10 required app-checked scored path checks, fixed by its selected form. The saved plan reserves a compatible substitution for each affected slot. Add up to three eligible opening due reviews only within the remaining room under ten total challenges. For example, an eight-check form leaves room for two due reviews. Opening due reviews stay outside the score and never displace a required check. Decide the sound path before exposing answer-bearing material. On a fresh install Korean Continue goes directly to the first objective. No survey or placement.

| Phase | Control and feedback | Outcome |
| --- | --- | --- |
| Remember | Show a few due challenges first, with no phase when none are eligible. | Independent genuine attempts can grade their Direction. |
| Teach | Show each new Expression in context with meaning, eligible Illustration and optional Normal/Slow. “Next” advances. | Exposure alone creates no pass, score or daily credit. |
| Test and apply | Present recognition, listening or a quiet analogue, active recall, and useful contextual decisions. | Count each designated path check once in the score. Progress includes all required challenges. Path active recall uses an app-checked answer after the think-or-say step. Self-rated recall contributes only to scheduling when eligible. |
| Finish | After final feedback, “See results” saves the full finish. From the result choose next lesson, retry, extra recall where actionable or “Done for now”. | Publish result, daily credit and earned awards from durable records. |

| Prompt or event | First response and path pass evidence | Expression FSRS evidence |
| --- | --- | --- |
| Opening due recall or standalone recall, including optional and top-up practice | Record its first response for progress and feedback. It can contribute to a qualifying full lesson for daily credit. | Use the matching Direction rule and eligibility at the time of response. Learned-item optional and top-up recall can grade an eligible Direction before its next due date. Count it as due work cleared only if it was in the due queue and is no longer due. |
| App-checked recognition | An authored path check counts once. Use an unambiguous meaning, Illustration or situation cue. Treat a known defective or ambiguous authored check as an unavailable slot and recover with a compatible alternative. Learner-requested answer help uses the assistance rule below. | Use See for an eligible Expression prompted by its Illustration and checked against accepted answers. Text meaning recognition alone supplies no Direction. For Speak use the think-or-say step before options become visible. |
| Listen | An authored path check counts once if validated Normal or Slow playback is completed sufficiently to hear the assessed cue before the first check. Replay and either speed are legitimate. Failed playback before a check uses the planned quiet equivalent. Transcript-assisted work gets no independently correct Listen result. | Genuine independent first responses after successful playback grade Listen only, including for Heard Expressions. Failed playback, transcript or written substitution produces no Listen Grade or listening achievement. |
| Active recall | Show the intent, then prompt “Think or say it” before options or reveal. In a scored path slot, the app checks the first selected answer after think-or-say. Deliberate reveal with self-rating is a scheduling-only flow outside the path score and unlock. | Designate one scheduling evidence source per slot before exposure. An independent checked Speak response can supply Speak Good or Again. For an explicit self-rating flow, capture the first honest “I recalled it” or “I needed help” after the planned reveal, following the unaided think-or-say step. Map that rating to Speak Good or Again only if no earlier help compromised recall. Use one scheduling Grade per slot and collect self-ratings before any checked feedback that would compromise the recall evidence. Label checked selection as recognition after recall and self-rating as self-reported. |
| Contextual decision or quiet equivalent | An authored path check counts once in its actual modality, with comparable difficulty and approved plausible alternatives. A silent form may assess reading or inference. An audio failure after an answer was committed leaves that first result intact. | Apply Speak or See only if the independent first response meets that Direction’s rule. A contextual choice, branch completion or reading check does not by itself grade a card. Quiet leaves Listen due or deferred. A Heard Expression stays in comprehension and never becomes a learner Reply or gets a Speak or See Grade. |
| Help, correction, replay of an answer or ambiguous independence | Assistance on the current answer counts as zero independently correct for the affected scored slot. Teaching, check feedback, corrections and repeat checks never add a scored slot or overwrite the first response. Opening reference pauses the run. When the app cannot rule out seeing the current answer during that visit, mark the slot assisted. A planned active-recall reveal is recorded separately from help. | Assisted or indeterminate responses and correction repeats supply no independent Grade. An eligible first independent miss can give Again. An eligible first independent success can give Good. Record exposure separately. |

After an answer, lock it, explain why it fits or what to try next, then wait for “Next”. Offer manual playback. Record score, Direction evidence and exposure separately. A path check before that Direction is eligible counts for path scoring only. Create no FSRS card or Grade for that Direction from that check, and do not replay the response as a Grade after eligibility. Heard Listen is exempt from the added delay and can grade at introduction after genuine independent playback evidence. No mandatory typing, microphone or speech recognition. Speech and Echo are optional. Authored equivalents must avoid ambiguous distractors, shared Illustration giveaways, sibling answer leaks and answer-bearing accessibility labels.

**Progression.** Pass at exact ratio ≥80%, comparing integers before rendering a percentage. Use all designated required app-checked path slots in the denominator, including applied checks and valid silent equivalents. Credit only the first independently correct app-checked response to each slot in that attempt. Assisted slots stay in the denominator and earn zero. Opening due work, self-ratings, teaching and corrections are outside it. A failed full attempt shows “Lesson complete”, “Next lesson unlocks at 80%” and “Review and retry”, with “Done for now”. A retest explains misses outside scoring and uses a separate form under the same scored-check and total-challenge limits. A revisit reports its own result and preserves the existing pass and successor. It does not create a pending retest or lock a successor.

**Retest availability.** Each required lesson publishes a primary assessment and at least two equivalent retest forms per supported mode, including silent. Each form covers every required skill and includes meaningful variants or contexts for missed skills plus a balanced sample of the rest. Forms can be assembled from a reusable question pool if the resulting forms are checked for coverage, equivalent difficulty, distinct variants and answer leaks before use, then fixed when selected for the attempt. Reorder checks and distractors where safe, keep answer-leak constraints, and rotate to a different form from the previous full attempt. After the third overall attempt (initial plus two retests), forms may repeat in rotation. A third retry and subsequent retries remain available regardless of previous scores. Mode switches use approved equivalent slots and preserve committed answers. Never exhaust forms, impose a wait or accumulate bonus questions to reach a pass. Insufficient checked equivalent forms are a publication blocker. Runtime loss or invalidation of a required compatible form is a recoverable content error, with retry download, pause or discard and an explicit explanation. It never removes required checks or fabricates a pass.

**Daily goal.** One full meaningful lesson earns one daily credit across languages regardless of score. Valid path lessons, full retests, full revisits, full due recall lessons and full optional recall lessons chosen while caught up can earn it. Pausing, quitting early, reading, corrections alone, Watch, reference, short drills and unadapted legacy activities cannot. A learner who quits can resume or explicitly discard after seeing the consequence. Started work can have recorded valid first Grades, but confers no finish, reward or unlock until it qualifies. A repeat finish can show a newly earned pass or milestone without repeating the daily celebration. Every first finish of a date says “Daily goal complete”. The first-ever one also shows the achievement “First practice day”.

**Worked first lesson.** With no reviews due, teach Hello, Could you help me, please?, and Thank you. An eight-challenge draft uses two recognition checks (match the greeting to its intent and choose the polite request for the scene), two listening checks (recognize a greeting and distinguish thanks from a request, using the authored silent equivalents if needed), two active recall checks (think or say the request and thanks from their meanings, then select an app-checked answer), and two applied decisions (respond to the greeting and thank the person after they help). Sequence the items so adjacent prompts do not hand the learner the next answer. Example at “6 of 8”: “They’ve helped you. What do you say?” After a miss show “Use Thank you after someone helps you”, then the answer and optional playback. If six of eight first checks were independently correct, show “Daily goal complete”, “6 of 8 correct”, and “7 of 8 needed to pass this lesson”, with “Review and retry” and “Done for now”. All eight slots in this example are app-checked path checks using published content.

### Recommendation, scheduling and path coverage

Use the same recommendation from Home and the finish screen. Resolve a valid saved run first. Then offer its pending retest, or the first unlocked lesson. If its content is blocked, explain why and offer actionable review or reference explicitly, keeping the locked suffix. After all lessons pass, offer due recall only as the primary learning action. Extra due review and Focus remain discoverable within two taps, with accurate active-pack counts. An extra activity that qualifies as a daily lesson meets the same full-lesson contract.

**R07A override (Jakub, 2026-12-29).** Before a ready new path lesson, Continue offers one recall-only lesson if at least six genuinely due questions can be selected in the active pack after applying content and sound eligibility and deduplicating phrases and Illustration siblings. Spare practice questions cannot trigger this recommendation. The detour has 6–10 due questions and no teaching. Save which path lesson it precedes. Once that review has a saved finish, including a finish shortened by content withdrawal, offer the new path lesson even when reviews remain due. A pause resumes the same attempt, and a discard does not use the turn. Voluntary review does not use the turn. Share the recommendation across Home and the result, describe the next activity, and recheck when tapped in the transaction that opens the attempt. Resume, retests, blocked and completed path behavior, scoring and daily credit follow the rules above.

Keep per-Direction FSRS, separate Conversation schedules and independent pack histories. After the first successful eligible Speak Grade, trial **Listen no earlier than 24 elapsed hours** and **See no earlier than 72 elapsed hours** after unlock. Heard Listen starts at introduction under its own rules. These are candidate earliest eligibility delays for simulation and private validation, not specific FSRS due dates or learner-facing promises. Retain the current ordinary and Focus targets as comparison inputs. Age overdue work into selection so non-Focus and See cannot starve. Hide not-yet-due, withheld and inaccessible items from the eligible optional due count. Show deferred audio separately. Avoid sibling answer leaks. Record counts from the actual saved queue, including misses still due. Replan on a new start and keep the current run fixed.

**Review budget.** Select at most three due challenges for a mixed path lesson, subject to the room left by its fixed scored form. Cap a standalone recall lesson at ten challenges. With one to five eligible due, present those first and top up to six only with meaningful, validated learned-item retrieval clearly labelled as extra practice. Otherwise offer the exact questions as short review without full-lesson credit. At zero show “Caught up” and offer an optional recall lesson if a full meaningful set of 6–10 learned-item challenges is feasible. A saved full finish qualifies for the same daily credit as due recall, even with no due items or a low score. A sparse set can be offered as a short review. Avoid padding with duplicate questions, fresh teaching or answer exposure. Show separate limitations when sound or content is unavailable. Use simulation and observed use to compare arrivals, clears, oldest wait by Direction, backlog trends, path space, and matched delayed outcomes. These limits bound a chosen start, while optional starts, lapses, unlocks and modality availability change actual work. Make no exact per-day workload or learning-equivalence claim.

**No Ignore (O8).** The relaunched app has no Ignore: no control, mark, dimming, count or exclusion. Every published Expression can be taught, reviewed and offered as a choice under the other rules here. Focus stays. Withheld content stays excluded everywhere. The live app keeps Ignore and its marks unchanged until the approved relaunch. The code is removed at the R12 cutover, because every push to `main` releases and an earlier removal would bring ignored phrases back in the live app.

| Order in Korean travel starter pack | Outcome and retained coverage evidence |
| --- | --- |
| Greet someone and ask for help | Split the previous four-Expression first encounter. Proposed first lesson uses Hello, Could you help me, please?, and Thank you. Retrieve and use all three in a compact greeting/request/thanks exchange. Teach getting attention (“Excuse me!”) separately and contrast with apology. |
| Recover politely | Ask for repetition or slower speech, then cover please, apology, polite forms and leave-taking. |
| Use numbers and counters | Build 0–20, useful tens to 100 and larger amounts. Contrast Sino-Korean exits/prices/minutes with native Korean people/things/hours. Check 11, 21, exit six, two people and three o’clock. |
| Understand opening times | Use weekdays, yesterday, today, tomorrow and times of day. Identify Saturday in context. |
| Confirm booking dates | Read month formation, exceptions and year–month–day order. Distinguish July 15 arrival from July 18 departure. |
| Build practical sentences | Distinguish “It’s X”, “Is there X?”, “Where is X?” and “X, please” using party size, English menu, restroom and water. |
| Order food or drinks | Order one, respond to here or to go, recognise the total and thank. |
| Buy and pay at a shop | Catch 4,500 won, ask about card payment and switch to cash when required. |
| Find the train or exit | Ask for the station, follow straight then right, find an exit and use Repair. |
| Take a taxi | Give a destination, confirm it, recognise twenty minutes and request a stop. |
| Check in at a hotel | Confirm reservation, understand a passport request, room or check-in time, luggage and check-out. |
| Ask for everyday pharmacy help | Find the pharmacy, request help, give a simple symptom, ask for repetition and answer “Since yesterday” using the existing Expression. |

The required course is a practically complete travel core. Size it from the coverage map, real travel tasks, assessment coverage and observed lesson load. Each row can contain several lessons sized to the lesson contract, with no preset lesson count. Lower-priority phrases stay directly accessible as reference. Keep all existing content allowed by the publication rules accessible during review, validation and after the relaunch. Before accepting content, map each required syllabus outcome to its teaching interaction, scored checks and both retest forms in both modes. Label scheduled Expressions, applied decisions and reference-only extras. Cover each approved branch and meaningful alternative and identify gaps by mode, skill and source revision. Keep the five foundations before the six situations in the syllabus sequence and keep complete tables and optional drills independently reachable. Reuse IDs and exact approved assets across situations with one introduction record per Expression. A specific check must be taught before scoring it. Check all reachable variants and meaningful alternatives, including cash-only. Provide a standard and silent assessment for every required skill. A later pack supplies its own sequence and capabilities. Public copy says “Korean travel starter pack” or equivalent. Korean is the only public pack. Test with two pack fixtures, with deliberately colliding local IDs and distinct path IDs/order and capabilities. Reuse the private Lab pattern. No French content work.

Keep Phrasebook search, quick and pinned phrases, aliases, clusters, readable show cards, reference numbers/date tables, Help, Topics and optional Conversations reachable without unlocking path lessons. Preserve Guided play, Watch and Free play as manual Conversation modes where already published. A contextual path check may reuse an approved exchange without running or grading the separate Conversation. No automatic Free replay, whole-Conversation debt or stamp requirement in Continue. An approved update may append new lessons using stable IDs. Count already passed lessons, announce new lessons and resume from the first appended one once no higher-priority saved attempt needs completing. Keep the prior earned completion milestone with its pack edition. Unavailable required material does not complete the current edition.

**R09 scope approval (Jakub, 2026-12-29).** Korean edition 1 comprises 29 short lessons, 83 taught phrases (80 after the first lesson), and 12 phrases built and checked from taught material. The other 45 of the 140 mapped phrases stay accessible through reference or manual activities. The coverage and syllabus maps govern this cut, including the narrower number, date, and pharmacy outcomes. The 21 taught phrases outside the old course can join path reviews under the same direction, due-date, and Quiet rules. D2 checks a new written booking and uses the existing July 15 and 18 clips in new scenes plus an existing month clip. H2 can reuse the published Numbers clip “Take exit 6”. Retests reuse approved recordings. This approval covers the private implementation checkpoint, with the existing physical-device and release gates.

**Publication constraints.** Preserve pronunciation-first Romanization, polite learner forms, natural staff register, Heard restrictions, Illustrations for ordinary Expressions, and published two-Voice Normal and pitch-preserving 0.75× Slow Clips. Conversations keep the same Voice per speaker. Use exact approved source revisions and audio provenance. At content acceptance and again on the final release candidate, reverify the published source revision and each shipped Clip’s SHA-256 against the pinned publication and provenance records, in both speeds and both Voices. A mismatch blocks the affected material pending verified assets or a new publication decision. ADR 0006 covers the pinned 48 AI-drafted lines and 192 Clips within that decision. Changed material needs its own publication evidence. Public pharmacy content is limited to everyday communication, with no medical advice or native-review claim. Keep the original pharmacy script, retired scripts, allergy, emergency and urgent calls, medicine requests, instructions, dosage and side effects withheld across all visible and scheduled work, including options, stale resume and rewards. Any future extension follows the recorded exact-text and both-speed/both-Voice review process and owner exclusions. Preserve unrelated paths and publication gates.

### Meaningful rewards and recall

Separate what the learner did, what they passed, what they remembered after a delay, and what the model expects. Finish feedback can say “You can ask for help” only with qualifying evidence limited to the exercise. On a miss use “You practised asking for help”. A quiet result may say “You read and responded to the shop exchange”. Distinct lifetime awards use pack-qualified evidence and durable award IDs. A repeated mistake, review, language switch or content extension cannot revoke a valid earned award. No artificial XP economy, Stars treadmill or leaderboard in the new loop.

O5 retains the prior evidence model for optional situation stamps and delayed awards. Fixture thresholds are not launch commitments. A stamp would require a finished Free play branch with every applicable decision independently correct, successful required playback and no skip, transcript or substitution. Repeat and slow Repair remain legitimate. No silent listening or fluency claims. Delayed evidence would require a trustworthy earlier observation and new first independent deciding attempt after a measured gap since any meaningful exposure, including another Direction, teaching, correction, Watch or answer replay. Record the prior instant before that exposure is updated. Require genuine Heard Listen playback. Same-sitting retries, assisted answers, contextual guesses and missing timestamps cannot earn delayed credit. Keep seven-day modelled “Learned” distinct from observed recall and let model estimates decline. Any learner-facing lifetime “Phrases learned” based on the estimate must explain how it is counted.

### Language switching, offline and durable outcomes

- One header tap exposes installed, downloadable, downloading and unavailable pack states with names and status. Tapping a ready pack saves the current pause boundary, changes the selected pack and restores the destination pack’s Home or Resume action. Persist the active choice only after validation. If a target pack is unavailable, offer retry or “Stay in [current pack]”. A finished download of a target that the learner has since cancelled cannot change selection. If the saved active pack fails at startup, keep its selection and name in recovery until the learner retries successfully or explicitly chooses another validated pack. No fallback silently changes or clears the selection. An interrupted or unverified download cannot select a pack. Selection never resets a path, queue or shared award.
- Record plan revision, challenge and alternative IDs, chosen order, any response, playback evidence, reveals, assistance, branch, progress, retest link and feedback boundary with pack and run identity. Save each Grade and next boundary atomically at the per-pack boundary. If the last durable step was feedback, restore feedback. If it was unanswered, restore the same prompt and choices. If intentionally revealed, restore the same revealed state and pending response. A blocked run can pause or be explicitly discarded with no finish. For content invalidation, revalidate eligibility before rendering. Keep valid prior independent evidence, replace only an unanswered compatible slot or explicitly restart the smallest invalidated attempt without a false finish. Restricted old content never reappears.
- A failed save shows “Couldn’t save” and “Retry save”. Retry the same operation. A stale tab must refresh to the durable step on conflict. Concurrent responses use one committed answer per slot and the same result on replay. Distinct runs can finish on the same captured day, with one shared day credit. Do not rely on an in-memory lock or cross-database atomic writes.
- Finish once per run in the pack store. Publish a durable finish record keyed by pack, run and launch epoch, with captured local date and instant. Reconcile it idempotently into shared local Stats and award records. Serialize shared day/freeze reconciliation at an IndexedDB transaction boundary or equivalent existing local seam. Recover a published finish before the next recommendation or calendar result. A pending date holds calendar and reward reconciliation only and leaves the saved lesson result available. A crash between progress and shared aggregation must neither lose a day nor count it twice. Claim transient celebration once across tabs and show the saved static outcome on reopened results. Only count actual active practice time, preserving the existing exclusion for inactivity more than 60 seconds where that metric is displayed.

### Shared dates, streak and freezes

**Capture and identity (O3).** At commit of a qualifying finish save its local civil date, instant, timezone ID when available and offset. A retry or late import uses the original captured date. Starting before midnight does not change it. Use civil calendar arithmetic for dates, including DST and month/year boundaries, and elapsed instants for scheduling. Share one practice date across packs in the same storage and epoch, including uninstalled packs. Retain the original metadata and deduplicate by epoch and date, plus an idempotency key for each finish. A date seen twice can earn at most one daily credit and one celebration.

**What to derive.** Derive calendar practice and streak lengths from accepted practice dates and settled exceptions. A practised date adds one, a frozen or confirmed skipped date bridges an active streak and adds zero, and an ordinary missed date without a usable freeze ends it. The next practice starts at one. Current streak is as of the open local date. An open date without practice remains pending. Save earned awards independently and keep the recorded longest from decreasing. Deriving everything from sorted practice dates is simple but insufficient: a past finish recovered offline or after eastbound travel can change when a seventh active date appears, whether inventory was at cap, or which freeze was available at settlement. Replaying everything could take back a grant or award already shown. Keep the date projection derivable and journal applied grants, forfeitures, spends and corrections. That adds a small shared reconciliation journal and makes past grant order track what was durably reconciled, rather than a reconstruction of perfect historical order.

**Settlement invariants.**

1. On foreground, visible midnight or finish, recover committed pending finishes across packs before presenting new shared results. Serialize shared reconciliation. For the same inputs use saved journal order, and within a new recovered batch use a stable order by captured date, instant and finish ID. Process accepted dates and ordinary elapsed gaps in civil-date order when first observed together, so an earlier earned freeze may cover a later gap. Never close the current date as missed. Persist the settlement frontier and operations so a stale tab, reload or backward date cannot spend or grant twice.
2. Compare consecutive credible local observations in elapsed order, using offsets expressed as local time minus UTC. For a forward civil-date gap, classify intervening dates as “Skipped during travel” only if the offset increased and the positive elapsed interval is under 24 hours. Each skipped date bridges the streak with zero practice days and no freeze spend. Other forward gaps without a concrete contradiction use ordinary missed-day rules, including a long offline absence or a missing offset. Eastbound travel can repeat a date. An already practised date is a duplicate, and an earlier uncredited date can earn credit even if shown as missed or frozen. Hold settlement only on concrete contradictory evidence, such as a device instant moving backward between live observations taken in known order. A late import with an older captured instant is normal. Keep the affected finish pending, defer spend across the affected gap, and continue accepting independently validated dates. Preserve practice access, passes and earned outcomes. Show “Check your device date” when needed and reconcile once consistent evidence resolves the contradiction.
3. A late accepted qualifying date becomes Practised even if previously missed or frozen. Update the streak projection from recorded dates. Keep valid earned passes, longest and awarded milestones. A freeze spent on that same date is reversed once with a journal entry. Restore it up to the five-freeze cap and record a return at cap as such. Never replay settled dates to revoke valid grants or retroactively spend later grants on different missed dates. Previously forfeited grants stay forfeited. Late practice can mend a break once the gap contains genuine practice, but does not confer free protection for other dates.
4. **Freeze inventory (O4).** Earn one freeze per seven cumulative distinct active practice dates since the launch epoch or explicit reset. Carry the remainder across streak breaks and count each newly accepted practice date once, including a late date. At balance five, forfeit that seventh-day grant. It cannot bank or be claimed after a spend. Spend one per genuine missed date with an active streak and a freeze earned and available before that date was settled, from an earlier practice date. Consecutive use is allowed. At zero inventory mark the date missed and end the run. With no active streak, spend nothing on further empty dates. Inventory stays available for a future streak. Frozen, travel-skipped, duplicate and missed dates supply no progress toward a grant.

**Examples.** Starting with zero inventory and no spends, days 7, 14, 21 and 28 earn freezes. Active day 34 has four stored and active day 35 earns the fifth. At active day 42, five still held means that grant is forfeited. If spends had emptied inventory before active day 35, day 34 has zero and day 35 earns one. With two freezes and an active streak, two consecutive missed dates spend both and add zero practice days. With one freeze, the first is frozen, the second is missed, and the next finish starts at one. If Friday is practised, Saturday frozen, then Sunday and Monday practised, the connector crosses into the next week and the streak adds three practice days across those four dates. A second Friday finish in another pack adds nothing.

### One-time launch reset

At the separately approved relaunch, delete legacy learning history immediately as part of the one-time on-device transition to **learning-loop-v1**. The first launch of the approved shell on each existing storage context presents the notice and performs deletion after acknowledgement, before any new study. Acknowledgement starts deletion in that launch, with no grace period or retained copy. New installs initialize the new epoch directly. The epoch is independent of app, schema and pack content versions. This specification authorizes no deletion. Use only disposable data for implementation verification.

Show an accessible one-time notice even on an offline upgrade. Suggested copy — “To start the new learning path, Lingo Lite will permanently delete your previous learning history on this device. This includes lesson and review progress, Conversation history, XP and Stars, streaks and achievements across your languages. Phrases you ignored will appear again. Your settings, Focus phrases, saved reference preferences and downloads will stay. Deleted history cannot be restored.” Offer “Continue to the new path” to acknowledge and “Open reference” to defer. Persist the acknowledgement for retries. Keep Help and Phrasebook usable with locally available assets throughout the transition.

| Scope | Release behaviour |
| --- | --- |
| Per-pack learning history | Delete all rows in the legacy `introductions`, `cards`, `answers`, `sessions`, `stars`, `foundations`, `conversationCards` and `conversationRuns` stores where present, including withheld items, incomplete sessions and packs with no installed assets. Cover Korean’s `lingo-lite` database and legacy `lingo-lite.pack.<id>` databases. Delete any persisted legacy learning-owned route progress, pending attempts, scheduling/retention evidence or practice history identified in the release inventory. |
| Shared learning history | Delete persisted legacy shared aggregates, pending finish/reward work, day and streak history, freezes and achievement records wherever present. Legacy practice time, XP, mastery counts and other derived Stats start empty by removal of their inputs and any persisted caches. Keep no archival copy of deleted learning history and do not backfill credit from it. |
| Ignored marks (O8) | Delete the `ignored` store in every pack in the same step, and name it in the deletion manifest. Do not copy, archive or convert the marks. Before acknowledgement they are untouched, so a withdrawn release leaves them intact. |
| Protected records | Preserve `settings` and `focus` records in every pack, the entry flag, selected pack, download registry, validated content and audio caches, Echo assets and settings, privacy/accessibility preferences and saved reference preferences. Focus remains a curation choice. Clearing origin storage, whole pack databases or downloads is outside the deletion scope. |

**Versioned and atomic before study.** Use a durable transition record for the target epoch with acknowledgement, the verified deletion manifest, per-store-group completion and a final Ready marker. Inventory persisted storage independently of the installed pack list, including dormant packs, and cover legacy stores and names that an old shell can reopen or recreate. Apply each database’s deletion and writer fence atomically at its supported transaction/schema boundary. Clear shared legacy records with the same transactional discipline. Across databases, keep study, legacy results and new Stats gated until every required deletion and fence is durably verified and the shared Ready marker is committed. This is one learner-visible cutover, with resumable work across databases. If a durable step has already completed, repeating it cannot clear new-epoch data. If a legacy namespace can appear after Ready, it must already be fenced, with its absence of legacy history established before Ready. Missing installed assets never exempt a pack from the manifest.

**Old writers and offline recovery.** Require the storage boundary to reject writes from open legacy tabs, stale cached shells and delayed jobs, including legacy attempts to recreate deleted stores. An epoch check in new code alone cannot constrain older code. Dexie 4.4.6 can reopen unversioned and recreate deleted stores, so a database version bump alone is insufficient. R01 must prove a durable fence against the shipped old shell on disposable storage before R02 begins. R12 verifies the complete production cutover. Validate a durable compatibility fence using the actual shipped shells and storage schemas, including stale connections during upgrade. A blocked upgrade, unavailable storage, failed deletion or unverifiable fence keeps study gated. Show the reason, ask the learner to close older Lingo Lite tabs when needed, and offer “Retry” plus offline reference. Resume the same transition after retry or restart. The local transition requires no network after the compatible shell is available. If only an incompatible cached shell is available after the fence, it must be unable to study or write and recovery may require reconnecting to load a compatible shell. Before final release, prove dormant-store discovery and fencing on the supported Safari and installed PWA surfaces. An unproven fence or incomplete inventory blocks release.

**Rollback and later releases.** Before deletion begins, the release can be withdrawn with legacy history intact. After any deletion commits, the deleted data is unrecoverable, even if the global Ready marker has yet to commit. A post-cutover rollback must use a compatible recovery build that keeps the fence, protects new-epoch records and can offer reference while study is gated. Never roll back to a writer that can recreate legacy records or assume deleted history exists. Later launches, pack reinstalls, app and content updates and retries do not trigger another automatic reset. Final release approval must explicitly acknowledge the irreversible loss and the verified recovery limits.

### Manual Reset Progress

The existing confirmed Settings action clears current learning progress in every pack, including dormant packs, and shared practice dates, streaks, freezes and achievements. Preserve its existing clearing of Focus. Settings, saved reference preferences, pack selection and downloads remain available. Clear saved attempts and all pending finish or reward work in scope, including finishes awaiting date settlement and finishes committed in a pack but still awaiting shared reconciliation. Fence stale tabs or retries so they cannot restore cleared progress. Keep the launch epoch Ready marker and legacy writer fence in place. After successful reset, open the selected pack at its fresh Home and first objective if validated, or show named-pack recovery if unavailable. A failed or interrupted reset gates study until recovery completes.

**Startup routing.** Resolve the launch transition or an interrupted manual reset before restoring a study route, deep link or Stats. Once Ready, preserve the normal entry and deep-link guards, validate the selected pack and show its Home or eligible Resume action. An existing selection with missing assets routes to named-pack recovery. After either deletion flow, a cleared run cannot resume and a stale link to it routes to fresh Home once the pack is validated.

## Learner Journeys and UML

### Lesson activity and visible feedback

```mermaid
flowchart TD
    Start([Open learning app]) --> H["Study ready: named pack, goal, core path and one primary action"]
    H --> R{"Saved attempt or retry?"}
    R -->|Saved| Resume{"Saved boundary"}
    H -->|At any path stage| Library["Help, Phrasebook and published reference or manual activities"]
    H -->|Choose passed lesson| Prompt
    R -->|Failed and finished| Fix["Read explanations and start next equivalent retest form"]
    R -->|Neither| P{"Forward lesson available?"}
    P -->|Yes| Plan["Continue: start short lesson with bounded due recall"]
    P -->|Blocked| Explain["Explain blockage and offer available review or reference"]
    Explain -->|Choose reference| Stop
    P -->|Path passed| D{"Eligible due reviews?"}
    Explain -->|Choose available review| Recall
    D -->|Yes| Recall["Review due phrases within the cap"]
    D -->|No| Caught["Caught up: show deferred audio or blocked work separately"]
    Caught --> Optional["Choose a full optional recall lesson if feasible or Done for now"]
    Plan --> Teach["Fix 6–10 scored checks, fit up to three due reviews within ten total, teach up to three Expressions"]
    Teach --> Prompt["Present opening due review, then teaching and scored checks in order"]
    Fix --> Prompt
    Resume -->|Unanswered| Prompt
    Resume -->|Revealed| Revealed["Show saved answer reveal and wait for the pending response"]
    Resume -->|Saved feedback| Feedback
    Resume -->|Blocked| Blocked["Recover content, pause or discard"]
    Recall --> Prompt
    Optional -->|Start full recall| Prompt
    Optional -->|Done for now| Stop
    Prompt --> Mode{"Challenge type and access"}
    Mode -->|Recognition or context| Pick["Tap a choice and Check"]
    Mode -->|Audio available| Listen["Play or replay Normal or Slow, choose meaning or reply and Check"]
    Mode -->|Quiet or playback failed before response| Silent{"Compatible silent equivalent?"}
    Silent -->|Yes| Quiet["Use independent silent equivalent"]
    Silent -->|No| Blocked
    Blocked -->|Recover compatible content| Prompt
    Blocked -->|Pause| Stop
    Blocked -->|Discard without a finish| Stop
    Mode -->|No compatible slot| Blocked
    Mode -->|Active recall| Think["Think or say the Expression before options or planned reveal"]
    Quiet --> Pick
    Quiet --> Think
    Think -->|App-checked path or recall prompt| Pick
    Think -->|Scheduling-only self-rating| Reveal["Reveal the expected answer and accepted equivalents"]
    Reveal --> Revealed
    Pick --> Save["Commit first response and separate score and Direction evidence"]
    Listen --> Save
    Revealed --> Save
    Save --> Feedback["Show result and explanation, then wait for Next"]
    Feedback --> More{"Choose Next or See results"}
    More -->|Next| Prompt
    More -->|See results| Result["Save result and show daily credit if the finish qualifies"]
    Result --> Outcome{"Attempt type and result"}
    Result -.->|Date unresolved| DateStatus["Show saved finish and pending date status"]
    Outcome -->|Forward or retest at least 80 percent| Pass["Save pass and unlock next lesson or complete path"]
    Outcome -->|Forward or retest below 80 percent| Fail["Show score, threshold and Review and retry"]
    Outcome -->|Revisit at any score| Revisit["Show revisit score and preserve original pass and unlock"]
    Outcome -->|Full due or optional recall| Remaining["Show daily credit status and remaining review work"]
    Outcome -->|Short review| Short["Show review result"]
    Short --> Stop
    Pass --> Stop["Done for now or voluntary next action"]
    Fail --> Stop
    Revisit --> Stop
    Remaining --> Stop
```

### Attempt and path state

```mermaid
stateDiagram-v2
    state "Attempt lifecycle" as Run {
        [*] --> Planned
        Planned --> PromptReady : Start saved plan
        PromptReady --> Revealed : Intentional active recall reveal
        PromptReady --> AnswerSaved : Check choice
        Revealed --> AnswerSaved : Record self-rating and grade scheduling if eligible
        AnswerSaved --> Feedback : Durable response with eligible Grade and score evidence
        Feedback --> PromptReady : Next challenge
        Feedback --> Finishing : See results after final challenge
        Finishing --> Finished : Commit full finish, reconcile when date evidence permits
        Finishing --> Finishing : Retry same save after failure
        PromptReady --> Paused : Close, Help, Phrasebook or switch
        Revealed --> Paused : Retain assistance and reveal state
        Feedback --> Paused : Retain committed result
        Paused --> PromptReady : Resume unanswered prompt
        Paused --> Revealed : Resume intentional reveal
        Paused --> Feedback : Resume saved feedback
        Paused --> Blocked : Resume still blocked
        Paused --> Discarded : Explicitly discard
        PromptReady --> Blocked : No valid assessment remains
        Blocked --> PromptReady : Restore compatible unanswered slot
        Revealed --> Blocked : Content no longer valid
        Blocked --> Paused : Save blocked boundary
        Blocked --> Discarded : Explicitly discard
        Finished --> [*]
        Discarded --> [*]
    }
    state "Path lesson lifecycle" as Lesson {
        [*] --> Locked
        Locked --> Available : Previous lesson passed or first lesson
        Available --> InProgress : Start
        InProgress --> NeedsRetry : Full finish below 80 percent
        InProgress --> Passed : Full finish at least 80 percent
        InProgress --> Available : Discard first attempt
        NeedsRetry --> Retesting : Read corrections and start fresh form
        Retesting --> NeedsRetry : Below threshold or discard
        Retesting --> Passed : Full retest at least 80 percent
        Passed --> Passed : Revisit at any score, lapse or discard
    }
```

### Offline persistence, repeated writes and reward

```mermaid
sequenceDiagram
    actor L as Learner
    participant A as Active tab
    participant B as Other tab
    participant P as Pack Progress database
    participant S as Shared local ledger
    L->>A: Start or resume while offline after epoch Ready
    A->>P: Read saved run and current revision
    P-->>A: Prompt, revealed answer or feedback boundary
    L->>A: Check answer or submit self-grade
    A->>P: Commit keyed slot, path score if app-checked, eligible Grade and feedback boundary
    alt Save fails
        P-->>A: No committed result or acknowledgement lost
        A-->>L: Couldn’t save. Retry save.
        L->>A: Retry same response
        A->>P: Reuse keyed operation, return prior result if committed
    end
    B->>P: Submit stale response for same slot
    P-->>B: Existing committed result, refresh view
    P-->>A: Durable first response
    A-->>L: Feedback once and manual Next
    L->>A: See results after full lesson
    A->>P: Finalize keyed run and durable finish with captured date
    Note over A,S: Reload recovers committed pending finish before rendering shared result
    A->>S: Reconcile qualifying full finish, including opted-in recall
    alt First qualifying finish reconciled for its captured date
        S-->>A: Daily credit and any updated streak, freeze or award
        A-->>L: Saved outcome and daily celebration if claimed by this tab
    else Date still pending
        S-->>A: Finish saved, date evidence pending
        A-->>L: Saved lesson outcome and date status
    else Repeat captured date or reopen result
        S-->>A: Saved outcomes, no new daily credit
        A-->>L: Saved summary and available next action
    end
```

### Language and resume scenario

```mermaid
flowchart TD
    K["Current pack prompt, reveal, feedback or Home"] --> H["Tap current pack flag and name"]
    H --> List["Picker: named languages and readiness"]
    List --> State{"Target pack ready and validated?"}
    State -->|Yes| Save["Save current pack pause boundary, then explicitly switch"]
    Save --> Open["Open selected pack Home with its own path and review counts"]
    Open --> Resume["Resume its saved boundary or choose Continue"]
    Resume --> Global["Shared Quiet, goal, calendar, streak and achievements"]
    State -->|Download needed and online| Download["Download and verify target pack"]
    Download -->|Verified| Save
    Download -->|Interrupted or failed| Recovery
    State -->|Offline, missing files or invalid| Recovery["Target unavailable: retry or stay in current pack"]
    Recovery -->|Stay| K
    Recovery -->|Retry| State
    Save -->|Pause save failed| K
    Open -->|Restart offline with missing assets| Active["Keep the affected pack selected and show recovery"]
    Active -->|Recover affected pack| Open
    Active -->|Explicitly choose another pack| List
    Open -->|Switch via header| List
    K -->|Help or Phrasebook offline| Ref["Use search, quick phrase or show card"]
    Ref -->|Back| K
```

### Streak and freeze settlement activity

```mermaid
flowchart TD
    Start([Foreground, visible midnight or saved finish]) --> Pending["Recover qualifying finishes and their captured dates"]
    Pending --> Trust{"Concrete contradictory clock evidence?"}
    Trust -->|Yes| Clock["Keep affected finish and earned outcomes, hold settlement across the affected gap"]
    Trust -->|No| Prior{"Next date, gap or finish to reconcile?"}
    Prior -->|New accepted practice date| Mark["Mark Practised once; reverse a spend on this date once, up to cap"]
    Prior -->|Already counted| Repeat["Keep saved daily credit"]
    Prior -->|Forward gap| Gap{"Offset increased and elapsed time greater than zero and under 24 hours?"}
    Gap -->|Yes| Travel["Record travel bridge, add zero days and spend no freeze"]
    Gap -->|No| Freeze{"Active streak and eligible freeze?"}
    Freeze -->|Yes| Ice["Mark Streak frozen, use one freeze and add zero days"]
    Freeze -->|No| Miss["Mark Missed and end current run if active"]
    Mark --> Earn{"Each seventh cumulative practice date?"}
    Earn -->|Yes, room available| Stock["Grant one freeze"]
    Earn -->|Yes, already at five| Forfeit["Record forfeiture"]
    Earn -->|No| Prior
    Stock --> Prior
    Forfeit --> Prior
    Repeat --> Prior
    Travel --> Prior
    Ice --> Prior
    Miss --> Prior
    Prior -->|None| Calendar["Derive streak and calendar; leave open unpractised date pending"]
    Clock -->|Other independently verified dates| Prior
    Clock -->|Nothing else resolved| Calendar
```

### Pass, retry and completed path scenario

```mermaid
flowchart LR
    A["First day: ask for help, 5 of 8 correct"] --> B["Daily goal complete; 80 percent required to unlock"]
    B --> C["Done for now; Home's Continue opens the retry"]
    C --> D["Review why; start next equivalent retest form"]
    D -->|Still below threshold| C
    D -->|Compatible form unavailable| Blocked["Retry download, pause or discard without a finish"]
    Blocked -->|Recovered| D
    Blocked -->|Pause or discard| C
    D -->|Pass| E["7 of 8 correct; pass saved; original 5 of 8 stays"]
    E --> F["Next lesson opens; daily credit already recorded"]
    F -->|Revisit scores below threshold| EKeep["Keep the pass and next lesson; show revisit score"]
    EKeep --> F
    F -->|Complete remaining core outcomes| G["Last required lesson passed; path completion celebration"]
    G --> H["Return: up to one bounded recall lesson per chosen start"]
    H -->|Eligible work remains and learner chooses another start| H
    H -->|No eligible due work left| I["Caught up; choose a full optional recall lesson if available"]
    I -->|Full meaningful finish| Credit["Daily credit if this date is still uncredited"]
    I -->|Done for now| J["Pack update appends lessons; earned completion persists"]
    Credit --> J
    J --> F
```

### One-time launch transition

```mermaid
flowchart TD
    Open([Open approved release shell]) --> Epoch{"Launch epoch status"}
    Epoch -->|Ready| Reset{"Manual reset incomplete?"}
    Reset -->|Yes| Manual["Keep study gated and resume the confirmed manual reset"]
    Manual -->|Still blocked| ManualHelp["Explain failure and offer retry or available reference"]
    ManualHelp -->|Retry or reopen| Reset
    ManualHelp -->|Open reference| Reference
    Manual -->|Complete| Pack
    Reset -->|No| Pack{"Selected pack validated?"}
    Pack -->|Yes| Study["Apply route guards and allow Home, eligible Resume and Stats"]
    Pack -->|No| Named["Show named-pack recovery"]
    Named -->|Repair or explicitly switch| Pack
    Epoch -->|New install| Fresh["Initialize empty new epoch"]
    Fresh --> Ready["Commit Ready for learning-loop-v1"]
    Epoch -->|Existing install or interrupted transition| Notice{"Notice acknowledged?"}
    Notice -->|No| Explain["Explain permanent deletion and protected settings and downloads"]
    Explain -->|Open reference| Reference["Use available Help or Phrasebook"]
    Reference -->|Return to new path| Epoch
    Explain -->|Acknowledge| Delete["Delete legacy learning records and apply writer fences at each storage boundary"]
    Notice -->|Yes| Delete
    Delete --> Verify{"All deletions and fences verified?"}
    Verify -->|Yes| Ready
    Verify -->|Blocked or interrupted| Recovery["Keep study gated; explain failure and offer retry or available reference"]
    Recovery -->|Retry or reopen| Epoch
    Recovery -->|Open reference| Reference
    Ready --> Reset
```

## Recorded Product Decisions and Release Validation

| Resolved ID | Approved behaviour |
| --- | --- |
| O1 | The 80% unlock uses first app-checked answers in each path attempt. In an active recall check, think or speak before choosing. Honest self-rating can supply eligible scheduling evidence only. |
| O2 | A full meaningful optional recall lesson while caught up earns daily credit under the same saved-finish rule as due recall. |
| O6 | Permanently delete legacy learning history at the approved one-time relaunch, after the notice and before new study. Preserve protected settings and downloads. |
| O7 | Build a practically complete travel core from real coverage and lesson load. Lower-priority phrases stay in reference and existing allowed published content remains accessible. |
| O8 (2026-12-29) | “Because we removed phrases and kept only essential ones I would think we can remove ignoring option alltogether.” Remove Ignore from the relaunched app. Existing marks stay untouched until the separately approved relaunch, which deletes them with the old history, so those phrases reappear. Focus and unrelated settings are protected. |
| O9 (2026-12-29) | “Yes this is mainly app for me.” Use the practical gate below in place of the unfamiliar-tester and matched-retention gates. |

### Validation gate (O9)

| Check | When | Blocks |
| --- | --- | --- |
| Automated suite and browser scenarios in Chromium and Playwright WebKit | Every ticket | That ticket |
| R03: Jakub’s first iPhone smoke, in Safari and installed | Deferred by Jakub past R09 | Intermediate device evidence remains open. R14 is required before release. |
| Small pilot with one to three willing people | If convenient, before R14 | Nothing. Reported as observations. |
| R14: iPhone rehearsal of the exact release candidate, old app to new, on disposable data, in Safari and installed | Before release, and again after any later app change | Waived by Jakub for this release on 2026-12-30; not performed ([ADR 0011](../../docs/adr/0011-release-without-iphone-rehearsal-or-english-review.md)). |
| R15: look back at retention | About eight weeks after launch | Nothing |

None of these supports a claim that people learn as much as, or more than, with the old app. The private rehearsal cannot prove the live server, so after release Jakub opens the live notice and checks that reference works before acknowledging it.

### Implementation validation and remaining recovery design

- **O3** fixes civil-date identity and settlement. Apply the offset and elapsed-time heuristic to forward gaps. For concrete clock contradictions, keep the finish and earned outcomes, show the pending status and accept corroborating evidence when available. Validate the device-date recovery interaction before release. Automatic date reassignment or retroactive loss of earned credit is outside the approved behaviour.
- **O4** fixes the freeze inventory rules. Validate journal order, concurrent settlement and returning a freeze at cap.
- **O5** keeps the required daily, path, streak and freeze achievements. Situation stamps and delayed awards are optional evidence cases. The earlier 48-hour and 30-day thresholds and 1/10/25/50/100 Expression milestones are fixture candidates only. Any optional launch award, additional threshold or wording that implies unaided recall needs evidence and separate approval if proposed.
- Direction delays, aging and top-up selection require private validation within the fixed challenge limits. Verify the course map and checked forms, learner access to published material, and actual deletion and fencing on disposable storage. These are implementation and release gates.

## Testing Decisions

Use existing public workflow and browser tests first, plus controlled clocks, seeded variants, fixture histories and disposable storage for hard-to-stage cases. Verify durable results on reopen through the database and service worker. Assertions target learner-visible actions, evidence and persisted outcomes, without tying tests to component structure or exact FSRS intervals. The ordinary automated suite, production build and affected browser/offline and Catalog/audio/publication checks are future implementation gates. Real-device portrait iPhone Safari and installed PWA acceptance includes airplane restart, audio retry and both speeds, VoiceOver, keyboard navigation where available, large text with reachable controls, manual advance, reduced motion and effects off. Verify visible keyboard focus, feedback announced once, no clipped controls, readable frozen badge and equivalent static celebrations with no haptics. Reuse these criteria in the R03 smoke, for what exists by then, and in the R14 rehearsal.

| Case | Exercise and expected outcome | Plan ID |
| --- | --- | --- |
| M01 | With an empty Korean fixture, start through normal entry or installed launch, finish 6–10 challenges with ≤3 newly taught Expressions, including recall and application, and get saved daily credit, one celebration and an explicit exit. Record time against the 2–4 minute target on Jakub’s iPhone at R03. | R02, R03 |
| M02 | Verify exact 80% with 8/10, a 7/8 pass, a 6/8 fail and the six-check boundary (5/6 passes and 4/6 fails). Reject a five-check form. With ample eligible debt, verify 6, 8 and 10 scored checks allow at most 3, 2 and 0 due reviews respectively. Keep the denominator fixed in both modes. Test every evidence-table category with first app-checked responses as the only unlock evidence. On active recall checks, verify choices appear after think-or-say. A positive self-rating may grade scheduling when eligible and cannot improve a failing path score or unlock a lesson. Test due work outside the denominator, first hits and misses by Direction, help, double submit, no pass from exposure or rounding and quiet substitution before versus after commit. Verify path correctness before Direction eligibility creates neither a card nor a Grade, with Heard Listen eligible at introduction after valid playback. | R02, R04, R05, R07 |
| M03 | Fail a full lesson, earn daily credit and keep the successor locked. Pause and resume a retest. Validate the first Korean primary form and two equivalent retest forms in both audio-capable and silent modes before expanding content. Exercise both retest forms, then complete a third retry and start another with safe variation. Assert required syllabus coverage and misses represented in each form, no pool depletion and no changed failed score. Pass and unlock exactly one lesson. Revisit below threshold and preserve the pass, unlocked successor and forward recommendation. | R04 |
| M04 | Use 0, 1, 3, 5, 6, 10 and 31+ eligible due in mixed and recall modes. Verify cap, reserved path space, accurate eligible/deferred counts, small-queue top-ups without padding, aging and non-Focus and See coverage. Check Listen just before and at the candidate 24 hours, See just before and at 72 hours and Heard Listen at introduction. Verify optional and top-up recall grade only eligible independent evidence in the matched Direction and never inflate due work cleared or path score. Use equal-time short/long simulations across frequency, quiet, Focus and misses. Compare arrivals, clears, oldest wait, long-run backlog and delayed first correctness by Direction. | R07, R14 |
| M05 | Deny microphone, disable audio, fail playback mid-prompt and use Quiet across two packs and manual surfaces. No autoplay, automatic mic offers or feedback sounds/haptics. Manual Normal and Slow playback still works where available. A valid silent substitution preserves difficulty and full lesson credit, with no false Listen Grade or award. Restore audio within review budget. Heard never becomes a learner Reply. | R05, R06 |
| M06 | Pause or force close before answer, after reveal, after answer commit, on feedback and before final result. Relaunch installed offline and resume the exact boundary. Induce write failure and retry. Block an unanswered assessment through invalidated assets, recover compatibly, and separately pause and discard with no completion. | R05 |
| M07 | Finish the same run in two tabs and two distinct runs in different packs on the same captured date. Crash after per-pack finish commit and before shared reconciliation. One finish per run, one qualifying day, one balance update and one transient daily celebration. Keep every legitimate finish and recover durable outcomes after reopen. | R02, R05, R08 |
| M08 | Switch between private fixture packs sharing local IDs. Advance one and miss in the other. Check independent schedules and path, selected pack, global Quiet and shared dates. Interrupt a target download, stay in the current pack and retry. Evict the selected pack’s validated assets and restart offline. Recovery retains its name and selection until repair or an explicit validated switch. | R06 |
| M09 | Finish across midnight, DST and month/year rollover. Verify that a forward civil-date gap with an increased offset and positive elapsed time under 24 hours gets the labelled zero-day bridge. At 24 hours or more, with no offset increase, or with missing offset, settle a forward gap as ordinary missed days absent a concrete contradiction. Test eastbound repetition, including a duplicate and an earlier uncredited date. Check elapsed spacing, late imports and that a credible long offline absence settles normally. For a live backward clock observation, verify pending status, preserved access and earned outcomes, no freeze spend across the affected gap, independent date acceptance and idempotent recovery on corroboration. Practised replacements for missed/frozen dates retain valid credit and award history. | R08 |
| M10 | Check six to seven active dates, day 34 with four freezes and day 35 earning the fifth, day 35 after prior spends with zero earning one, and day 42 forfeiting a grant at cap. Verify counter remainder across breaks, consecutive spends, no increment on protected dates, zero stock and restart, late return once and return-at-cap. Check visual and VoiceOver labels, border and week/month connectors at large text. | R08 |
| M11 | Pass the final lesson quietly with zero situation stamps. At high debt Continue offers bounded recall, then shows truthful Caught up with audio deferred if applicable. With zero eligible due, finish a full 6–10-challenge optional recall lesson on an uncredited date and earn daily and streak credit even with misses. Repeat in another pack on that date and verify no duplicate credit. Verify short review, padded practice, reference and quitting early give no credit. Verify an appended lesson preserves the prior edition award. | R10 |
| M12 | Validate that the required syllabus covers the travel objectives, with a teaching-to-assessment map for every skill, exact approved variants, Replies, Catches, alternatives and forms in all supported modes and six situations. Verify lesson count follows coverage and load. On a fresh locked path, verify lower-priority phrases are in reference and all existing allowed published content remains accessible via its reference or manual routes. With old Ignored marks present, no preview or relaunched screen shows Ignore, and lessons, choices, queues and counts are the same as without them. Test locked deep links, return from Help/Phrasebook and manual Conversations. No withheld phrase through stale attempts, choices, counts, Help, awards or queue. Reverify publication revision and Clip hashes against the approved records on the release candidate, and verify that mismatches block publication. | R04, R07, R09, R11 |
| M13 | Use only disposable fixtures with every legacy store, protected records and dormant pack storage absent from the current registry. Verify the notice and defer route, then inspect physical deletion, Ignored marks included, and protected records directly. Interrupt before acknowledgement, before and after each store-group commit and before Ready. Reopen offline and retry through blocked connections and injected storage failures. Exercise open old tabs, older cached shells and delayed writes before and after Ready, including attempted recreation and reinstall of a dormant pack. Verify study stays gated until Ready, no legacy history returns, and new progress survives concurrent retry, relaunch and later updates. Prove withdrawal before deletion and compatible recovery after partial and full deletion. Deleted history remains unrecoverable. Exercise startup from normal entry, installed launch and stale study or Stats deep links before Ready, during recovery and after Ready, including an unavailable selected pack. | R12 |
| M14 | Using optional O5 evidence fixtures, compare first attempts just below and at delay thresholds, intervening exposure, help, correction, missing timestamps, repeated recall and lapse. Approved award evidence is unique and pack qualified. Keep checked recognition, unaided recall, model estimate and path pass distinct. | R10, R14 |
| M15 | On each required iPhone surface test lookup from ready Home for restroom, card payment, station and repeat. Jakub gets the correct usable show card within ten seconds for each task. Any pilot results are reported beside it (O9). Check aliases, clustered results, Heard ranking, fixed playback controls and the excluded allergy task. | R03, R11, R14 |
| M16 | On a real iPhone, Jakub starts, finishes, checks the saved daily credit and stops. Use the first-slice accessibility checks and document barriers. Watching one to three other people is optional (O9). Repeat key journeys with browser and installed real-device conditions in final acceptance. | R03 (intermediate run deferred), R14 |
| M17 | Prove on disposable storage before R02 that the actual shipped old shell cannot write or recreate legacy stores after the proposed fence, including with a previously open tab, stale offline shell and Dexie 4.4.6 unversioned reopen. Exercise the dormant namespace case and verify the protected records remain available. Record the result and block R02 if the fence is unproven. | R01 |
| M18 | Cancel manual Reset Progress, then confirm it on disposable new-epoch fixtures spanning multiple packs and shared state. Include active attempts and pending finishes both before shared import and during date settlement. Verify the reset clears all scoped progress and curation, preserves the Ready marker, fence, selected pack, settings and downloads, and prevents stale retry or reconciliation from bringing progress back. Interrupt and retry, then verify fresh Home or named-pack recovery on startup, with cleared-run links routed to fresh Home once validated. | R12, R14 |

## Sequential Plan

**Sequencing adjustment (Jakub, 2026-12-28).** Implementation is approved ticket by ticket. R01 is split into R01A (old-writer fence proof), R01B (baseline) and R01C (first-lesson and coverage map), in that order. The human first-use baseline moves from R01 to the R03 pilot. It is observed against the exact frozen pre-change build (`v1.0.0`, commit `0361806`) and must be captured before any expansion beyond the first slice, so before R04. R01B still delivers the baseline plan and the automated objective baseline, with human results left blank. No observation may be inferred or invented. The real-device and human evidence gates in R03, R12 and R14 are unchanged, as is the separate final release approval. R02 stays blocked until the R01A proof passes.

**Sequencing adjustment (Jakub, 2026-12-29).** This replaces the human-evidence parts of the adjustment above. R02A is added, to isolate the preview’s storage and remove Ignore from it. R02 is accepted once R02A passes. R04–R08 may proceed without R03, which is now Jakub’s own iPhone smoke and is due before R09. The frozen `v1.0.0` build can be rebuilt from git, so waiting loses no baseline. R15 is added after launch. The separate final release approval is unchanged.

**R07A checkpoint (Jakub, 2026-12-29).** Approve adaptive pacing before R09 and authorize Sol for this checkpoint while Claude's quota is unavailable. Defer the intermediate R03 physical smoke past the R09 gate. This leaves real iPhone, timing and accessibility evidence open. R14 still requires the physical Safari and installed upgrade and offline rehearsal on the exact release candidate, with disposable data, and separate release approval.

The R-prefixed IDs below are unique to this proposed revision. The archived 01–29 sequence remains reserved for historical references and carries no execution authority. R-prefixed tickets in [issues/](issues/) are minted as they are reached. After fresh authorization, work stays private and unreleased through every slice. Final readiness is a recommendation, with one separately approved release covering the full change and any launch-epoch transition. Each revised implementation ticket must cite this spec and explicitly identify and override the previous rules it supersedes in its scope, including any conflicting ADR, context or archived ticket wording. These ticket-level overrides govern until R13 records the new decisions and updates the context glossary. Verify those references and overrides before accepting each ticket.

| Plan ID and predecessor | Proposed deliverable and acceptance criteria |
| --- | --- |
| R01. Pin comparison and coverage. First. | Capture the comparable Batch, review, Conversation and lookup baseline privately, as a plan and automated objective counts. Real first-use observation on target devices follows at the R03 pilot (see the sequencing adjustment above). Freeze evaluation windows and margin. Map the first Korean lesson from published teaching to the primary form and two checked equivalent retest forms in audio-capable and silent modes. Inventory remaining core travel outcomes, publication gaps, dependencies and access routes for already allowed content. Inventory legacy storage and shipped shells and pass the disposable-storage old-writer feasibility proof in M17 before R02. An unproven fence blocks R02. |
| R02. Finish the first lesson with daily credit. After R01. | Fresh Korean Continue leads to a saved finish with 6–10 fixed scored checks, up to three due reviews within the ten-challenge total, up to three new Expressions, think-or-say before app-checked options on active recall checks, meaningful feedback, explicit exit and durable, once-per-captured-date daily credit across scores. Persist a shared day/finish identity before showing celebration. Use the first-lesson coverage map and current published assets. This slice depends on daily credit working for the R03 pilot. Validate the first Korean primary form in both modes for this slice and verify the two retest forms in both modes through R04 before accepting any further path content. M01, M02 and first-slice M07. |
| R02A. Isolate the preview and drop Ignore. Within R02. | The private preview keeps everything it stores under its own names, never reads or changes the live app’s data, and starts only on a private address. It has no Ignore. The default build behaves as before, Ignore included. Preview progress is disposable and is not carried into launch. |
| R03. Smoke-test on Jakub’s iPhone. Intermediate run deferred. | In portrait Safari and installed: a full lesson with sound and in silent, both speeds, offline restart, daily credit, Help and back, the four lookups, largest text and a short VoiceOver pass. Rehearse the private HTTPS route first. Fix or record each barrier. An optional small pilot can follow. M01, M15, M16. |
| R04. Unlock and retry without limits. After R02. | Enforce exact ≥80% on first app-checked responses per attempt, no unlock from self-rating, one successor and locked deep links. Provide equivalent rotating retests, required-skill explanations and revisits that preserve a prior pass. M02, M03 and required-path part of M12. |
| R05. Support Quiet and durable offline resume. After R04. | Use one shared Quiet setting across packs and manual surfaces, and verify approved silent substitutions. Restore unanswered, revealed and feedback boundaries, including after content failure or restart. Preserve real evidence, allow pause/discard, and deduplicate saves and finishes across tabs. M05–M07 for per-run outcomes. |
| R06. Switch packs from the header. After R05. | Validate selected-pack recovery and explicit switches using two private fixtures. Preserve pack-local progress and global Quiet, day identity and achievements. M05 and M08. |
| R07. Bound review and measure debt. After R06. | Use common recommendation rules, accurate queue labels, caps and candidate 24h/72h direction unlock delays. Verify aging, sparse top-ups and workload through simulation and observation. Keep eligible self-ratings separate from the path score. M02, M04 and optional-work part of M12. |
| R08. Settle shared streaks and freezes. After R07. | Build on R02 daily identity and credit for civil-date rollover, stable cross-tab reconciliation, freeze journal and accessible calendar. Validate travel skips, ordinary missed-day settlement and recovery from contradictory device dates. Preserve valid earned credit on late reconciliation. M07, M09 and M10. |
| R07A. Pace new path lessons. After R06–R08. | Recommend up to one genuinely due recall-only activity before a new lesson. Save and recheck the choice per pack. Compare workload at matched time budgets. M02, M04 and M06. |
| R09. Cover the Korean travel core. After R07A. | Finish the required syllabus with the slices below, sizing lessons from actual coverage and load. Verify branch, publication and mode coverage, and keep lower-priority reference and all existing allowed published content reachable. M12. |
| R10. Finish the path and return for recall. After R09. | Celebrate scoped achievements, retain prior edition awards, offer bounded recall and truthful Caught up. Let learners choose a full optional recall lesson while caught up and earn daily credit once per date. Exercise optional O5 evidence on fixtures. M11 and M14. |
| R11. Verify trip lookup and manual activities. After R10. | From any revised lesson, open Help or Phrasebook, find a usable show card and resume exactly. Preserve Topic reference and approved Conversation modes. Verify access, safety and measured lookup. M12 and M15. |
| R12. Validate the launch transition. After R11. | On disposable fixtures only, prove the exact deletion manifest, notice, versioned atomic cutover before study, old-writer fencing, offline and multi-tab recovery, protected records and the rollback limits of partial or completed deletion. Verify startup routing and the separate manual reset, including pending finishes. Move Focus, Settings and the manual activities to the new databases, because the fence empties the old ones, and reconcile their layout with R01A’s proof. Delete Ignore from the code, leave it out of the new schema and take it off the proof’s protected list. A failed or unproven cutover blocks release. M13 and M18. |
| R13. Record the decisions and reconcile the glossary. After R12. | Append ADRs covering changed grading, scheduling/rewards, captured dates, the reset epoch, the removal of Ignore and the validation gate. Keep accepted ADRs as historical evidence. Update glossary terms for Lesson, Batch, Grade, Direction, Focus, Streak and Stats to match validated behavior, remove Ignored, and link the decisions. |
| R14. Decide release readiness. After R13. | Run final regression, including M04 and M14–M18. Reverify the publication revision and shipped Clip hashes on the release candidate. Run the iPhone rehearsal: install `v1.0.0` with made-up history, a Focus phrase, an Ignored phrase and a changed setting, serve the candidate at the same private address, then defer, acknowledge, interrupt, reopen offline, study, switch fixture packs and reset. Record iOS version, commit and build hash. Fix and repeat any failed workload, accessibility, offline or transition result. Keep every change unreleased until Jakub approves the single final release and explicitly accepts the irreversible deletion and verified rollback limits. |
| R15. Look back after launch. About eight weeks later. | Review on-device totals, review backlog and Jakub’s own recall. Describe what happened, with no claim of learning equivalence. |

### R09 curriculum slices

All R09 slices precede Korean path completion. R10 and R11 were exercised early on fixtures and rechecked with the Korean edition. Each slice delivers accessible teaching, path checks and approved quiet and retest forms, with the syllabus map showing what is mandatory and what remains reference or optional. Split lessons where needed to fit the same contract.

| Slice and predecessor | Acceptance scenario |
| --- | --- |
| R09A. Recover politely. After R08. | Pass checks for repetition and slower speech. Distinguish attention from apology, use appropriate courtesy and unlock Numbers. |
| R09B. Use numbers and counters. After R09A. | Build 11 and 21 and choose correct systems for exit six, two people, three o’clock and price or duration. Published reference tables remain available from the start. |
| R09C. Understand opening days. After R09B. | Use relative days and answer the Saturday opening-time check in both modes. Keep comprehension separate from Speak evidence. |
| R09D. Confirm booking dates. After R09C. | Distinguish July 15 arrival and July 18 departure in an unseen written booking and in new scenes using existing date clips. Include another recorded month and keep complete month examples in reference. |
| R09E. Build useful sentences. After R09D. | Distinguish identification, availability, location and request with party size, English menu, restroom and water. Pass to open the first situation. |
| R09F. Order food or drinks. After R09E. | Order one item, handle both here/to go prompts, identify the total and thank. Reuse earlier counters with one introduction per Expression. |
| R09G. Pay at a shop. After R09F. | Catch 4,500 won and handle card and cash-only outcomes. Explanations identify which payment response fits the branch. |
| R09H. Find the train or exit. After R09G. | Ask for the station, follow straight then right and identify exit 6 using its approved Numbers clip. Practise requests for repetition and slower speech. |
| R09I. Take a taxi. After R09H. | Confirm a destination, interpret twenty minutes and request a stop. A fresh learner can look up the destination without unlocking this lesson. |
| R09J. Check in. After R09I. | Distinguish reservation and passport prompts, room or check-in time, luggage and check-out in both modes. |
| R09K. Ask for everyday pharmacy help. After R09J. | Ask for help, understand the basic symptom and since-when exchange, choose the approved since-yesterday Expression and finish without restricted content exposed through any branch or replay. |

## Further Notes

### Research and evidence retained

O9 makes the comparison targets and the five-point margin below background, not release gates.

- The earlier baseline described 15 exposures, 15 introductory checks and 30 mandatory attempts in a 15-Expression Batch, before retries. The earlier baseline also identified immediate eligibility for additional Directions after a Batch. Measure actual arrivals in the comparison. Start Here used separate checks and Home estimated Batches from introductions. The earlier faster simulated routes consumed 40–50% more screens and omitted Conversations. That result supports measuring workload and retrieval directly.
- The supplied research summary of Roediger and Karpicke on delayed testing and Kim and Webb on second-language spacing supports assessing later recall. The Nakata and Webb set-size comparison does not fix a lesson length. ADRs 0002/0003 record the advantage of checked options and their recognition trade-off. Keep See available as an independently scheduled modality. Compare observed unaided recall with checked recognition when evaluating learning outcomes.
- The prior synthesis of Sailer and Homner reported variable motivational effects, and the summary of Silverman and Barasch flagged a cost to highlighting streak breaks. Use specific achievements, a low-pressure return and clear finish. Company examples and gym studies were design inputs, with uncertain transfer to Korean travellers.
- Use consented, private observation. Compare equal active time with the original loop and staged changes to set size, mandatory repetitions, due prioritization and independent recall. Include quiet days, Focus, missed work, retries, frequency variation, long gaps, fast and slow learners, Conversations and voluntary extras. Report active and elapsed time, completions, oldest due by Direction, arrivals versus clears, modal starvation, contextual Replies/Catches and delayed unaided outcomes. The earlier comparison targets were four of five discovering Continue unaided and reaching the first practical exchange in about three minutes, median 2–3 minutes and ≥85% of starts finished. Keep the 2–4 minute experience target and report learners who take longer. Count resumed runs once, unfinished separately, and compare matched observation windows. Focus on first independent correctness at matched delays of at least two days by Direction, plus a voluntary recall probe before choices and early versus weeks 5–8 where practical.
- Preserve the prior proposed non-deterioration margin of five absolute percentage points for matched first independent correctness by deciding Direction. Treat uncertainty spanning that loss as inconclusive. Small samples and simulation inform iteration. They cannot establish real-world fluency or learning equivalence. Investigate sustained debt, recognition-only gains, recurring failures, inaccessible audio and avoided returns. Collect no raw learner answers, recordings, sensitive phrase content or lookup queries for evaluation.
- Existing code supports static React/Vite and a service worker, Dexie pack databases, checked versioned download caches, local FSRS, and a cross-pack Stats aggregation seam. Current pack selection is stored separately from pack history, and boot can fall back to Korean. Current Stats and reset aggregate legacy activity. Those describe the baseline; the header, loss recovery, qualifying finish, and versioned reset rules above describe the new design.

### Resolutions of earlier requirements

| Earlier rule or draft | Current authority |
| --- | --- |
| 3–4 new Expressions, pressure bands allowing six opening reviews, multi-sitting objectives, shortening and extra immediate retries | Up to three new Expressions inside one 6–10-challenge lesson. Recall is bounded, explanations sit outside scoring, and a repeat attempt is a fresh balanced retest. Partial work resumes without a finish. |
| Open all future lessons or jump to taxi from zero | Only previously passed or currently unlocked path lessons can start. Reference, Help and manual activities continue to serve immediate travel needs. |
| Participation advances the route, Guided checkpoint required, embedded Free or stamp opportunities in Continue | Participation earns the daily goal after a full lesson. A pass at ≥80% advances the route. Applied checks can use published exchanges. Stamps and entire Conversations never gate or divert Continue. |
| App-checked choices only under ADR 0003 | Path active recall uses think-or-speak before an app-checked choice. Planned reveal with honest self-rating can supply scheduling evidence only. Keep lifetime claims scoped to the supporting evidence. |
| Shortened sitting, old review/focus or Conversation session counts for the streak, with rolling seven-calendar-day grace | A full meaningful lesson earns one daily credit. One earned freeze per seven active days, five stored maximum, auto-use for missed dates. Use captured dates, derive practice continuity and journal inventory changes under O3/O4. |
| Continue alternates checkpoints or Free after path finish | After path completion, Continue offers bounded eligible recall. A full optional recall lesson chosen while caught up earns daily credit. |
| Keep trustworthy legacy learning rows in active use and avoid reset notice | One release-approved epoch permanently deletes scoped legacy learning history after notice and before new study. Preserve protected settings and downloads. |
| Fixed core or full-catalog lesson quota | Size the required core by practical travel outcomes and coverage. Keep lower-priority phrases in reference and existing allowed published content accessible. |
| Korean-first recommendation with future packs as a separate exercise | Korean ships publicly first and two private pack fixtures prove isolation and shared lifetime state at launch. No French content now. |

R13 owns append-only decision records and glossary reconciliation. Keep ADR 0001 pronunciation, ADR 0004 optional local Echo, ADR 0005 Conversation role/scheduling boundaries, ADR 0006 publication scope and ADR 0007 pack isolation where compatible.

## Out of Scope

Application code, data changes, migrations, executing a reset, prototype work, ADR or glossary edits, issuing tickets, commit/push and deployment are outside this specification revision. Product scope excludes French content, public additional packs, new dependencies, accounts or sync, location collection, mandatory microphone or foreign-script typing, compulsory timers, points grinding, purchases, and broader safety publication or fluency certification.
