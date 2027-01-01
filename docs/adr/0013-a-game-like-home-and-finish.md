# A game-like Home and finish, drawn in code

Status: accepted (direction approved by Jakub, 2027-01-01). Not released. It changes how ADR 0008 looks and none of its rules.

After the first real day on v2.1.0, the finish went unnoticed: one line in a box that grew by 6% for 0.4 seconds, with the streak and the achievement left on other screens. Home was 29 rows of text.

**Home shows today, not the Path.** A drawing of where the next Lesson happens, one Continue, the Streak, this week's stamps and the days to the next Freeze. The list of Lessons, reviews, Focus, Conversations and discarding an attempt are one tap away, on Your path.

**The day's first finish has its own screen.** It lasts about 2.6 seconds and any tap or key ends it. Later finishes that day stay small, so the first one keeps its meaning. A missed pass mark doesn't dim it: the day is earned by finishing (ADR 0008).

**It can be seen again.** A celebration is still claimed once, before it shows, so two tabs never both celebrate. That also means a phone that closes the app in that moment loses it. The stamp on Home therefore opens the same screen again from what was saved. It writes nothing, and needed no new field or schema version.

**Flap** is the app's icon with a face. It reacts and never speaks: everything it shows is also said in text.

**Drawn in code.** Flap and ten places are inline SVG and the motion is CSS. There is no new dependency and no image or sound file, and it all works offline. The two typefaces already shipped for the landing are now used by the app as well, and are in its offline copy (about 50 kB).

**Colours.** Cobalt and ice stay the colours of text and controls. Persimmon, jade and night are added for drawings, the Streak and the verdict on an answer, always with a shape or words. They live in `src/path/game/game.css`, apart from the palette the landing shares.

**Motion is an addition.** The stylesheet describes the finished picture, and all motion sits in one `prefers-reduced-motion: no-preference` block. None of it lasts more than five seconds or repeats without end. A test checks this.

**Other languages.** Each Lesson of a pack may name its place, and a pack its own praise. Without them it gets a neutral trip and "Well done", never a Korean street or Korean words.

## Considered options

- **A bigger box and confetti on the old result.** The cheapest, but the Streak, stamp and Freeze would still be somewhere else.
- **Lottie, Rive or a canvas library.** Richer motion for a new dependency, more to download, and a second way to handle reduced motion.
- **Replaying the celebration by itself after an interruption.** It needs a new saved state, and can surprise someone who already saw it.

## Consequences

- Home says "Continue" for a paused attempt and a retry too, and the line above it says which. "Resume lesson" and "Retry lesson" are gone from Home.
- A new Korean Lesson needs a place in `src/path/game/scenes.ts`. A test fails without one.
- Haptics are left out: iPhone web apps have no supported way to do them.
- How it feels on a real iPhone, including sound and VoiceOver, has not been checked.
