# Lingo Lite

A minimal, offline trainer for the few hundred Korean expressions a traveller actually needs, shown romanized first with audio at normal and slow speed.

This describes the app from v2.0.0, the relaunch (ADRs 0008 and 0009). v1.0.0 opened on Batches, had no Path, showed XP and practice time in Stats, and let the learner mark Expressions as Ignored.

## Language

### Content

**Expression**:
The unit of learning: one Korean word or phrase with its Romanization, Hangul, English meaning and Clips.
_Avoid_: Word, phrase, card, item, vocab

**Heard Expression**:
An Expression the learner only ever hears: a staff question, an instruction, an announcement, a price. It has one Direction, Listen, and no Illustration, and is never offered as a Korean option or echoed.
_Avoid_: Heard line, staff phrase, passive Expression

**Topic**:
A named group of Expressions for one travel situation (e.g. Greetings, Numbers, Food & ordering). Every Expression belongs to exactly one Topic.
_Avoid_: Category, unit, deck, lesson

**Catalog**:
The complete, curated, fixed set of Topics and Expressions shipped with the app. It never changes at runtime.
_Avoid_: Database, dictionary, content

**Language pack**:
One target language's Catalog, Topics, lookup, Conversations and Clips, with its own Progress. Korean is built in and installed with the app. Another pack is downloaded on request and can be chosen only once it is ready offline. An Expression id is local to its pack, so the same id in two packs is two different Expressions.
_Avoid_: Course, locale, language (for the pack itself)

**Catalog order**:
The single curated sequence in which new Expressions are introduced, ordered by usefulness and interleaved across Topics.

**Romanization**:
The pronunciation-first Latin spelling of an Expression, split by syllable with hyphens and following actual sound changes (e.g. *gam-sa-ham-ni-da*, *maek-jju*). It is the primary way an Expression is displayed.
_Avoid_: Transliteration, Revised Romanization (that is a different, official system)

**Hangul**:
The Korean-script form of an Expression, always shown as a subtle secondary line.

**Usage note**:
An optional short hint on when or to whom an Expression is said (e.g. "to staff", "when leaving a shop").

**Illustration**:
A simple single-color line drawing attached to an Expression, drawn to follow the Catalog and never the other way round. Every Expression has one, except Heard Expressions. It is shown at first exposure, after reveal, in the Phrasebook and as the See prompt (with its English meaning), never on a Speak or Listen prompt.
_Avoid_: Image, icon, graphic, picture, visual

**Politeness**:
Every Expression the learner says uses polite *-yo* speech, except fixed set phrases conventionally said in formal *-mnida* form. Casual speech is never taught. Heard Expressions are what staff really say, so they include honorific and formal forms the learner understands but never uses.

### Audio

**Clip**:
A pre-generated audio recording of one Expression in one Voice. Every Expression has a Normal Clip and a Slow Clip per Voice.
_Avoid_: Sound, recording, TTS

**Normal Clip**:
The Expression spoken at natural speed by one Voice.

**Slow Clip**:
The Normal Clip time-stretched to 0.75× speed without changing pitch. It is derived from the Normal Clip, never recorded separately.

**Voice**:
One of exactly two synthetic speakers (one female, one male) used for all Clips. Each playback uses a randomly chosen Voice, except in a Conversation, where each speaker keeps one Voice for the whole run.

### Learning

**Path**:
A Language pack's ordered Lessons. Only the first Lesson not yet passed is open; passed ones can be revisited. Home shows only the next one. The whole Path is one tap away, as “Your path”.
_Avoid_: Course, route, track

**Lesson**:
One short activity on the Path: up to three due reviews, up to three new Expressions, then 6–10 scored checks, at most ten questions in all. It passes at 80% correct on first answers. A pass opens the next Lesson and is never lost. After a miss the learner retries it on a different form, as often as they like.
_Avoid_: Unit, level, Learn session

**Recall lesson**:
A session of 6–10 review questions with nothing new: due ones first, topped up with practice of phrases already recalled. It earns the daily credit but never passes a Lesson. With fewer than six questions it is a short review, which earns no credit.
_Avoid_: Review session, Focus session

**Direction**:
One way of practising an Expression, with its own schedule. Every Expression has three: Speak, Listen and See, except Heard Expressions, which have only Listen. The Path and the manual activities each keep their own schedules.

**Speak**:
The Direction where the learner sees the English meaning, thinks or says the Korean, then picks it from four Korean options; the app checks the answer. In a Recall lesson, an Expression expected to be remembered for at least 7 days is shown instead, and the learner rates it: "I recalled it" or "I needed help".
_Avoid_: Recall, production

**Listen**:
The Direction where the learner hears a Clip and picks its meaning from four English options; the app checks the answer. On the Path it can first be asked 24 hours after the first correct Speak answer. For a Heard Expression it is there from introduction. A question answered from written text instead of sound never counts as Listen.
_Avoid_: Recognition, comprehension

**See**:
The Direction where the learner sees the Illustration and picks the matching Korean from four options; the app checks the answer. On the Path it can first be asked 72 hours after the first correct Speak answer. In the manual activities the English meaning is shown under the Illustration, because a line drawing alone is too often ambiguous.
_Avoid_: Picture naming, picture card

**Echo**:
An optional step where the learner says an Expression, right after hearing its Clip or from memory on a Speak question, and gets an Echo score. It is not a Direction: it has no schedule, never blocks moving on, and never changes a Grade, a Lesson's result or XP.
_Avoid_: Shadowing, repeat, pronunciation check

**Echo score**:
How close the sounds of one Echo were to the Expression, as a percentage where 100% is as close as the app's own Voices. Each new Echo replaces it.
_Avoid_: Accuracy, match, pronunciation score

**Grade**:
What one answer does to a Direction's schedule: Missed or Got it. On the Path only a first answer in the Direction's own way of asking gives one, and an answer after opening Help gives none. The learner's own rating of a review gives a Grade too, but never counts towards passing a Lesson. Options never include an Expression that shares the answer's Illustration.
_Avoid_: Score (that is a Lesson's result)

**Batch**:
The next 15 new Expressions of the manual activities: up to 5 not-yet-introduced Focus Expressions picked at random, then the rest in Catalog order. It is not part of the Path. Home no longer offers it; Topic Batches remain.

**Topic Batch**:
The next 15 new Expressions of one Topic the learner picks, chosen like a Batch but from that Topic only, with no Numbers cap. Its Expressions are introduced and reviewed exactly like a Batch's.
_Avoid_: Topic lesson, topic session

**Learn session**:
A manual session introducing one Topic Batch: first exposure with audio, one listen-and-pick check, then repeated Speak attempts (Listen attempts for Heard Expressions). It earns no daily credit and doesn't affect the Path.
_Avoid_: Lesson

**Manual activity**:
Anything the learner can open without the Path: Learn sessions, Conversations and Start Here. Each keeps its own Progress, and none earns the daily credit.
_Avoid_: Legacy activity, extra lesson

**Conversation**:
A scripted exchange in one everyday travel situation (a convenience store, a café, a taxi), in which the learner plays themself and the other person speaks with the app's Voices. It is a Manual activity: it earns no daily credit and never changes an Expression's schedule. A Conversation has its own schedule instead: whole exchanges come back by spaced repetition.
_Avoid_: Scenario, dialogue, role-play, scene, simulation

**Turn**:
One step of a Conversation: a Line, a Reply or a Catch.

**Line**:
A Turn where the other person says an Expression, usually a Heard Expression. It plays as audio with the text hidden until the learner asks for it.

**Reply**:
A Turn where the learner says something, always an Expression they say (never a Heard one). It is checked like Speak: say it aloud, then pick it from four options. Several Replies may be accepted, each leading on in its own way; after a miss, the intended one is shown and the Conversation carries on.

**Catch**:
A Turn where the learner picks what they understood from a Line (a price, a time, an instruction) from four English options. A miss shows the right answer and replays the Line.
_Avoid_: Comprehension check, quiz

**Variant**:
One of several ways the other person may take at a point in a Conversation (asking about a bag or not; a different total), chosen at random each run, so a Conversation can't be memorised as one sequence.

**Repair**:
Asking the other person to repeat (네?), slow down (천천히 말해 주세요) or switch to English (영어 하세요?), always available under the latest Line. The learner says it, and the other person repeats the Line, repeats it slowly, or its text appears. It is never a mistake and never graded.

**Watch**:
Going through a Conversation once with every Line and intended Reply visible, text and all, to see what happens before playing it. Nothing is graded and it isn't a session.

**Guided play**:
Playing a Conversation with an English intent at each Reply saying what to say. The first finished Guided run puts the Conversation in its schedule; later Guided runs are practice and change nothing.

**Free play**:
Playing a Conversation without intents; up to two of the four options may be accepted, each leading its own way. Every finished Free run grades the Conversation: a Clean run counts as Good, anything else as Missed.

**Clean run**:
A finished run with no Missed Reply or Catch and no text shown. Repair is allowed.

**Fluent**:
A Conversation expected to be remembered for at least 7 days.
_Avoid_: Mastered, completed

**Learned**:
An Expression whose Speak Direction (Listen, for a Heard Expression) is expected to be remembered for at least 7 days.
_Avoid_: Known, mastered

**Focus**:
A mark the learner puts on an Expression they want to practise harder. All of a Focus Expression's Directions are scheduled for higher recall. When due they are asked as if they were 48 hours older, so they come sooner but never hold back the rest for good. They can also be practised on demand. Focus survives the relaunch, and Reset Progress clears it.
_Avoid_: Star, favourite, bookmark, pin

### Progress

**Progress**:
Everything the app remembers about the learner. It lives only on the device, and losing it (e.g. by clearing browser data) is accepted.
_Avoid_: Account, profile, save

**Daily credit**:
What one full Lesson or Recall lesson earns for the day it was finished, whatever its score. There is one per date, shared by every Language pack.
_Avoid_: Daily goal points, session count

**Streak**:
The practice days in an unbroken run, across every Language pack. A practice day is a date with the Daily credit. A Freeze or a date skipped by flying east keeps the run going but adds nothing to it. Today breaks nothing while it is still open.

**Freeze**:
Protection for one missed day, spent automatically while there is a Streak to protect. Every seventh practice day earns one, and up to five are held.
_Avoid_: Streak repair, day off

**Day stamp**:
The mark of a practice day, on Home's week and on its picture. Today's opens that day's first finish again, which earns nothing more.

**Flap**:
The character on Home, at an answer and at a finish: the app's icon with a face. It reacts, and never says anything that isn't also in text.
_Avoid_: Mascot, avatar

**Achievement**:
Something earned once and never taken back: the first practice day, the first Freeze, or a completed Path. It says what was done, never what was learned.
_Avoid_: Badge, trophy, Stars

**Stats**:
The calendar with the Streak, its longest run, the Freezes held and the Achievements, shared by every Language pack.

**Stars**:
A Topic's 0–3 rating from Learn sessions: one when every Expression in it has been introduced, two at 80% Learned, three at 100% Learned. Stars never drop once earned, and the Path doesn't change them.

**XP**:
Points from Manual activities: 1 per answer, 2 when an Expression becomes Learned, 5 per finished session. The Path has none, and neither Stats nor a session's summary shows them.

**Reset Progress**:
The learner's own choice in Settings to clear all Progress and Focus, in every Language pack. Settings and downloads stay. It is not the relaunch, which happens once and keeps Focus.

### Reference

**Phrasebook**:
A browsable, searchable view of the whole Catalog for use on the trip, with playback and a large-text view to show to other people. Using it never changes Progress, except for putting Expressions in Focus or taking them out.
_Avoid_: Dictionary, reference mode
