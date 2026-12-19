# Lingo Lite Travel Essentials: pocket phrasebook first

Status: ready-for-agent

Source baseline: `origin/main` at `2d27f0d2c55451a2b2a44f14626980cd2034167c` (PR #10 merged). At that commit the Catalog holds 342 Expressions across 12 Topics, 95 of them tagged as Heard Expressions, plus 14 Conversation scripts. The Conversation graphs reference 206 distinct Expression IDs, and 190 of those appear in roles other than distractor. These figures come from a read-only audit of the source. They do not describe what is deployed.

## Problem Statement

A traveler who opens Lingo Lite needs one thing quickly: the right phrase, shown large and played aloud, while someone waits in front of them. The app today is built like a course. It has 342 Expressions in 12 Topics and 14 long Conversation scripts. Phrasebook search covers the whole Catalog, so urgent results compete with fixed price lines, duplicate thank-you variants and one-off store policies. Nothing obvious separates what to say or show from what you might hear, so a newcomer can't tell which items matter at a counter, a station or a pharmacy.

Returning Korean learners face the opposite risk. They have Progress: introduced Expressions, due reviews, Focus/Ignore choices, Conversation history, Echo settings and stats. Any reduction must not hide, reset or silently reinterpret that work. The 14 Conversations depend on 206 Expression IDs, so deleting cards first would break practice.

The product also has to stay open to a second language pack. Today Korean assumptions are built into storage keys, audio paths, search and Echo. The service worker also precaches every MP3, about 15 MB, which would not scale to several packs.

## Solution

Make Lingo Lite a pocket phrasebook first and a course second. Validate it privately with real Korean content before any rollout.

- **Quick Phrases first.** Search and a small pinned set of high-value actions are the first thing on screen. That set covers repeat or slow down, restroom, paying, directions and SOS. Help is always one tap away.
- **A 98-Expression Korean core.** These are existing stable IDs, listed below. The list is a candidate baseline and can change after native review and real task tests.
- **Heard Expressions in context.** They appear in "You may hear" sections and are secondary in search. They never act as speaking answers.
- **Start Here.** One obvious link leads to five ordered, optional mini-lessons. It is never a gate.
- **Six Essentials Conversations replace the 14-script default.** They are new versioned Conversation identities that reuse stable Expressions.
- **Practice → Full course.** This keeps every existing Expression, due schedule, all 14 original scripts, recorded assets, Focus/Ignore and stats.
- **A second pack later.** The language-pack boundary is extracted with per-pack storage and per-pack downloads. French is a separate proposed pilot with no public promise.
- **One visual identity in two modes.** The landing page uses the approved departures board: three real split-flap rows with fixed normal and slow controls. Inside the app the design is quiet and accessible, with no flap animation on search, Help, routes or navigation.

The app redesign, the landing treatment, the content cut and the data migration form one cohesive plan. Each can still be reviewed and rolled back independently.

## User Stories

### Fast lookup

1. As a traveler at a counter, I want search to be the first thing I see when I open the app, so that I can find a phrase in seconds.
2. As a traveler, I want about 15–20 pinned high-value actions, with only a few visible before search on a phone, so that the search field stays reachable without scrolling.
3. As a traveler, I want "repeat, please" and "slowly, please" in the first pinned row, so that I can recover when a conversation goes too fast.
4. As a traveler, I want restroom, card payment, directions and SOS among the pinned actions, so that the most common urgent tasks need one tap.
5. As a traveler, I want a result to open a show card with large target-language text, the English meaning and fixed Listen and Slow controls, so that I can hand my phone over or play the phrase aloud.
6. As a traveler, I want show-card controls to stay in the same position every time, so that I can operate them without looking.
7. As a traveler, I want "This one, please" to appear as one result that explains its related forms, so that I don't see three near-identical cards.
8. As a traveler, I want "For here / To go" grouped as one cluster with notes on register and context, so that I pick the right form quickly.
9. As a traveler, I want search to match English meanings, aliases and optional pronunciation aids, so that I can find a phrase however I describe it.
10. As a traveler, I want default search to cover the Essentials core, so that results stay short and relevant.
11. As a traveler whose search finds nothing in the core, I want a "Search all phrases" option whenever the archive has matches, so that I can still reach a rarer phrase.
12. As a traveler who chose to search all phrases, I want the broader scope clearly labelled, so that I know I am outside the essentials.
13. As a traveler, I want broadened results to keep alias grouping and de-duplicated display, so that the full Catalog doesn't flood me with variants.
14. As a traveler using the installed Korean pack, I want audio to play for archive results too, so that rare phrases are still usable aloud.
15. As a traveler, I want Help one tap away from every screen, so that emergency phrases never sit behind a lesson or menu.
16. As a traveler, I want Help to show emergency numbers and safety phrases independently of the pharmacy Conversation, so that safety does not depend on practice content.
17. As a traveler, I want emergency information validated for its locale, with no assumption that the app language says where I am, so that I'm not shown wrong numbers.
18. As a traveler, I want the app to work fully offline once Korean is installed, so that I can use it underground or without roaming.

### Browsing

19. As a traveler, I want Browse to start with a short Basics group, so that courtesy and repair are easy to find.
20. As a traveler, I want Browse grouped by travel situation with short plain labels, so that I can find phrases by what I'm doing.
21. As a traveler, I want an Expression to appear under every situation where it helps, such as "today" in both Time and booking reference, so that I don't have to guess its single home.
22. As a traveler, I want numbers, months and time examples in compact reference lists, so that they are there when needed without cluttering phrase lists.
23. As a traveler in Korea, I want local advice such as T-money in a Korea-specific bonus section, so that it's available without implying every language needs it.

### Heard Expressions

24. As a traveler, I want contextual "You may hear" sections, so that I recognise what staff are likely to say.
25. As a traveler, I want Heard Expressions labelled and placed after say/show results in search, so that I don't try to say a staff line.
26. As a traveler, I want Heard Expressions to have no Show action and no Echo, so that the interface doesn't invite me to perform them.
27. As a learner, I want a Heard Expression never to count as a correct speaking answer, so that practice scoring stays honest.

### Start Here

28. As a new traveler, I want one obvious Start Here link near the top, so that I can choose to learn a little before my trip.
29. As a traveler, I want every Start Here lesson to be optional, so that I can use the phrasebook, Conversations and Help without completing anything.
30. As a learner, I want lesson 1, "Say these first," to cover hello, thank you, excuse me, can you help, repeat and slow down, and to show me how to open a full-screen card.
31. As a learner, I want lesson 2 on numbers, prices and quantities, so that I can understand a total, count people or items, and recognise a platform.
32. As a Korean learner, I want the two number systems taught in the contexts where each appears, so that I'm not handed two long charts.
33. As a learner, I want larger numbers and counters in an expandable reference, so that the lesson stays short.
34. As a learner, I want lesson 3 on days and relative time, ending with working out when a place opens or a reservation is due.
35. As a learner, I want lesson 4 on months and dates, taught by recognising check-in, check-out and booking dates with locale-appropriate labels, date order and audio.
36. As a learner, I want month names as reference rather than twelve forced spaced-repetition cards, with an opt-in if I want to drill them.
37. As a learner, I want lesson 5, "Build a useful sentence," to teach "It's X," "Is there X?", "Where is X?" and "X, please" as separate jobs.
38. As a learner, I want each lesson to take 1–3 minutes, with one practical outcome, 3–6 examples, normal and slow audio, one listen check and one show/say check.

### Practice and Conversations

39. As a learner, I want Practice to offer six short Essentials Conversations, so that I can rehearse the most common trip tasks.
40. As a learner, I want each Conversation's main path to take 45–90 seconds with 3–5 meaningful Turns, so that practice fits a spare minute.
41. As a learner, I want Watch, Guided play and Free play kept in every Essentials Conversation, so that I can observe, follow and improvise.
42. As a learner, I want replay, slow and English Repair to remain ungraded, so that asking for help never costs me.
43. As a learner, I want Guided play to accept only replies that do what the prompt asks, so that a socially plausible opposite answer isn't marked correct.
44. As a learner, I want Free play to accept any socially plausible reply, so that improvising is rewarded.
45. As a learner, I want distractors to be explicit approved choices, so that an archived or reference Expression never shows up as a confusing wrong option.
46. As a learner, I want one meaningful variation per Conversation rather than several arbitrary totals, so that replays teach something.
47. As a learner, I want the pharmacy Conversation to teach communication and never medical advice, with any dosage line marked as fictional, so that I'm not misled.
48. As a learner, I want new review queues to introduce core Expressions first, so that early practice matches what I'll use.
49. As a returning learner, I want an inline due-review shortcut within two taps of opening the app, so that I keep my routine without it displacing Quick Phrases.

### Existing learners and Progress

50. As an existing Korean learner, I want Practice → Full course to keep every Expression I could already introduce, so that my learning path isn't cut.
51. As an existing learner, I want my legacy due schedules to stay due on their original dates, so that my reviews continue.
52. As an existing learner, I want all 14 original Conversations to stay playable under their original IDs, with their whole-conversation runs and schedules intact.
53. As an existing learner, I want my Focus/Ignore choices, Echo settings and stats preserved, so that nothing I did is lost.
54. As an existing learner, I want an Essentials Conversation not to show mastery copied from an original script, so that my progress isn't overstated.
55. As an existing learner, I want the original scripts described as available full-course practice rather than "removed," so that I keep using them.
56. As an existing learner, I want to be told how to reach the full Catalog and due legacy reviews before core becomes the default, so that I'm not surprised.
57. As any user, I want no special account, cohort or opt-in to keep my data, so that preservation is the default for everyone.

### Language and installation

58. As a Korean user, I don't want a mandatory language picker while Korean is the only ready pack, so that starting is fast.
59. As a user, I want "installed and ready offline" kept separate from "selected language," so that I know what works without a connection.
60. As a user, I want the status of other packs shown (not available, downloading, ready, failed), so that I know what to expect.
61. As a user downloading a future pack, I want a ready-offline confirmation only after the download and its checks succeed, so that the message can be trusted.
62. As a user whose download fails, I want a clear offline failure state and a retry, so that I don't end up with a half-working pack.
63. As a user, I don't want the landing page to start downloading Echo or another pack, so that browsing costs no data.
64. As a user switching language, I want each pack's Progress kept separate, so that overlapping IDs never mix.

### Landing and visual design

65. As a visitor, I want the landing page to show three independent split-flap rows demonstrating one real trip scenario with the selected language's own clips.
66. As a visitor, I want fixed normal and slow controls on the board, so that I can hear the demo at either speed.
67. As a visitor using reduced motion or assistive technology, I want static, readable text in place of flap animation.
68. As a visitor, I want languages that aren't available to be non-selectable in production, so that I'm not promised fake content.
69. As a user, I want search results, Help, routes and navigation to have no flap animation, so that urgent tasks are calm and fast.
70. As a user, I want the airport visual style applied quietly to headings and highlights, so that the app feels coherent and stays accessible.
71. As a user, I want every screen to work in portrait iPhone Safari and the installed PWA.

### Owner and content reviewer

72. As the owner, I want a content-only review table listing each Expression's ID, English meaning, Topic, tier, heard flag, Conversation usage and role, proposed destination and rationale, so that I can sign off on the cut before any code ships.
73. As a native reviewer, I want to check receipt and bag staff phrasing, date captions and safety wording before release.
74. As a content author, I want missing travel intents recorded as requirements without invented target-language text, so that only reviewed content is authored.
75. As the owner, I want the Korean pilot and any French pilot shipped separately, so that either can roll back without losing Progress.
76. As the owner, I want the redesign and the landing treatment to roll back independently of migration and content changes.

## Implementation Decisions

### Editorial rules

- An Expression stays in the core if it completes a common task, repairs a breakdown or prevents a serious outcome. Reusable Expressions are preferred over ones tied to a single price, policy, product or city.
- Each item is classified by role: say/show, understand across situations, or hear inside one exercise only.
- Distinct meanings stay separate when they change the outcome. The two Korean goodbyes stay separate. "No meat" is not an allergy statement.
- Classification runs in this order: Core → merged in the UI → Foundations/reference → Conversation-only → Archive. A single ID may appear on several surfaces (core and reference, for example). No ID or reference has to live in exactly one place.
- UI merges use aliases and grouping. They never deduplicate Progress automatically, and they keep every ID and recording that a script needs.
  - The "This one, please" result teaches `this-one`, `this-one-please` and `give-me-please`.
  - The "For here / To go" cluster groups `eat-here`, `for-here`, `to-go` and `take-away`, with register notes.
- Foundations/reference starts from the whole existing `numbers` Topic (32 entries). It adds `three-oclock`, `thirty-minutes`, `morning`, `afternoon`, `evening` and `yesterday` as time/date reference, plus compact place-noun lists. `today` and `tomorrow` stay in the core and are also referenced from these lists.
- Conversation-only items are the non-core IDs that the six new graphs need as lines, answers or approved distractors. Examples include `checkin-from-three-heard`, `size-heard`, `insert-card-heard` and one or two reviewed sample totals such as `price-4500-heard`.
- Archive covers everything else. Source, assets and Full-course access stay, but archived items are not introduced in the default path. The first cuts are:
  - duplicate thank-you variants
  - `keep-up-good-work`, `instalment-heard`, `gift-wrap-heard`, `points-card-heard`
  - most fixed price lines
  - `staying-a-month` and `ticket-to-busan`
- `where-from-heard` lacks the heard flag. Its real role must be checked; it can't be inferred from the suffix.

### Korean core shortlist (98 stable IDs: 88 say/show, 10 Heard)

The labels below are user-facing groupings. Existing Catalog Topics are not renamed.

| Travel task | Count | Candidate IDs |
| --- | ---: | --- |
| Courtesy | 7 | `hello`, `thank-you`, `sorry`, `excuse-me-attention`, `excuse-me-passing`, `goodbye-staying`, `goodbye-leaving` |
| Get unstuck | 16 | `yes`, `no`, `its-okay`, `give-me-please`, `dont-speak-korean`, `speak-english`, `pardon`, `i-dont-understand`, `slowly-please`, `once-more`, `write-it-please`, `there-is`, `there-isnt`, `this-one`, `help-me-please`, `here-you-are` |
| Pay and buy | 8 | `how-much`, `this-one-please`, `card-ok`, `receipt`, `bag-please`, `no-bag`, `pay-cash`, `cash-only-heard` |
| Food and drink | 16 | `water-please`, `bill-please`, `one-person`, `two-people`, `menu-please`, `one-of-this`, `not-spicy`, `is-it-spicy`, `english-menu`, `to-go`, `eat-here`, `no-meat`, `vegetarian-menu`, `wifi-password`, `hot-or-iced-heard`, `for-here-heard` |
| Find places | 12 | `bathroom-where`, `where-is-it`, `left`, `right`, `go-straight`, `station-where`, `how-do-i-get-here`, `which-exit`, `im-lost`, `exit`, `atm-where`, `go-straight-right-heard` |
| Get around | 13 | `to-this-address`, `stop-here`, `subway`, `taxi`, `bus`, `airport`, `how-long`, `which-line`, `where-transfer`, `ticket`, `train-station`, `getting-off`, `where-to-heard` |
| Stay somewhere | 9 | `have-reservation`, `check-in`, `check-out`, `checkout-time`, `keep-luggage`, `passport-heard`, `luggage-tag-heard`, `room-heard`, `checkout-heard` |
| Time | 5 | `today`, `tomorrow`, `now`, `what-time-open`, `what-time-close` |
| Health and safety | 12 | `help`, `pharmacy-where`, `hospital`, `allergy`, `peanut-allergy`, `call-ambulance`, `call-police`, `emergency-119`, `police-112`, `lost-phone`, `lost-wallet`, `allergy-heard` |

The ten Heard Expressions are `cash-only-heard`, `hot-or-iced-heard`, `for-here-heard`, `go-straight-right-heard`, `where-to-heard`, `passport-heard`, `luggage-tag-heard`, `room-heard`, `checkout-heard` and `allergy-heard`. The existing first tier holds only 60 entries and misses `slowly-please`, `call-ambulance` and `which-line`, so the core is a new curated list rather than a reuse of that tier.

### Intents to author later (requirements only)

No target-language examples are invented in this PR. Each item below is a requirement for native-reviewed authoring later:

- "Can you show me on the map?"
- "Where is the ticket machine?"
- "Is this the train to [place]?"
- "I need medical help" / "Please take me to a hospital"
- an "I am allergic to [allergen]" show card covering named, reviewed allergens, with no splicing of unvalidated text or audio

### Disposition of the 14 original Conversations

All 14 originals keep their IDs, graphs, runs, schedules and assets, and stay playable from Practice → Full course. "Archived" means only that a script is not part of the Essentials default.

| Original Conversation | Disposition | Essentials reference |
| --- | --- | --- |
| `convenience-store` | Base. Cut heating, points cards and most price branches. | Buy and pay at a shop |
| `market-stall` | Archived as a full script. Unique cash or listening material is moved into the base. | Buy and pay at a shop |
| `clothes-shop` | Archived as a full script. | Buy and pay at a shop (none reused by default) |
| `restaurant-ordering` | Base. | Order a meal or drink |
| `restaurant-paying` | Archived as a full script. One payment beat is folded in. | Order a meal or drink |
| `cafe` (Café) | Archived as a full script. Becomes a short replay variant or optional preset, keeping here/to go and hot/iced. | Order a meal or drink |
| `subway` | Merged: reusable line, platform and confirm Turns. | Find the right train or exit |
| `asking-the-way` | Merged: reusable exit and direction Turns. | Find the right train or exit |
| `t-money` | Archived as a default Conversation. Becomes an optional Korea-specific bonus. | Korea bonus/reference |
| `taxi` | Base, with chatter cut: show address, confirm destination, understand ETA, ask to stop. | Take a taxi |
| `hotel-check-in` | Base: reservation, ID, room or check-out time. | Check in at a hotel |
| `hotel-check-out` | Archived as a full script. Luggage storage moves to an optional branch or show card. | Check in at a hotel |
| `pharmacy` | Base: one symptom, an allergy check, one instruction to understand. Any dosage line is marked fictional. | Ask for help at a pharmacy |
| `small-talk` | Archived as a default Conversation. Politeness stays in the phrasebook. | None (phrasebook Courtesy) |

### Essentials Conversations

- Each of the six is a new, versioned Conversation identity that reuses existing stable Expressions. Original whole-conversation runs and schedules stay on the original IDs. Nothing implies that mastery transfers.
- A materially changed graph gets a new version with its own schedule.
- Acceptance is defined separately for each mode. Guided play accepts only replies that meet the prompt. The current store "ask them to heat it up" prompt accepts "No," and that is the kind of case to fix. Free play accepts socially plausible alternatives.
- Distractors come from an explicit approved list for each pack.
- Watch, Guided play, Free play and ungraded replay, slow and English Repair are all kept.
- Prototype finding the train/exit first, with the numbers mini-lesson; build paying as the second end-to-end slice.

### Navigation and surfaces

- The home screen is ordered:
  1. Search and pinned Quick Phrases
  2. Help (always one tap)
  3. the Start Here link
  4. Practice
- A returning learner's inline due-review shortcut sits within two taps and never above Quick Phrases.
- Practice contains the Essentials Conversations, the review tools and Full course.
- Search scope is core by default. An explicit "Search all phrases" control appears on results, including the empty-core state when the archive has matches, and it labels the broader scope. Alias grouping, de-dup display and installed-pack audio apply in both scopes.
- Heard Expressions appear in "You may hear" sections and as labelled, secondary results. They have no Show action, no Echo, and are never speaking answers.
- Help holds safety display and emergency information, independent of the pharmacy content.
- The language switcher stays visible. While Korean is the only ready pack there is no mandatory picker. Install/readiness state is shown separately from language choice.

### Language-pack boundary

- Shared intent IDs (such as `pay.card` and `repair.repeat`) are used only for parity reporting.
- Each pack has its own stable Expression and Conversation IDs. Korean IDs are never rewritten.
- A pack owns:
  - target text, an optional pronunciation aid, the English gloss and aliases
  - register notes and say/hear role
  - Topics, scripts and lesson order
  - voice assets and capability flags
- Target language, UI language, location and region are separate concepts. English UI stays for v1.
- Korean-only assumptions move out of the shell: Hangul and romanization formatting, search normalisation, text direction, hard-coded audio paths and Echo.
- Echo stays Korean-only and on-device until another pack's audio, reference and model pass validation.

### Persistence and downloads

- Today the Dexie tables are keyed by bare Expression and Conversation IDs. Either namespace them by pack, preferably with separate storage per pack, or run one deterministic Korean legacy migration.
- Migration carries forward introductions, due cards, Focus/Ignore, Conversation history, Echo settings and stats. Archived Korean items stay reachable, and no data is ever wiped.
- A service-worker upgrade doesn't need to produce a byte-identical database. It must preserve user-visible Progress and support coexistence and rollback.
- Korean offline use must not regress.
- New packs use a per-pack download and cache boundary with versioned assets. A pack is reported ready offline only after a successful download and its checks. Failure states are useful and offer a retry.
- Nothing optional is downloaded from the landing page.

### Visual direction

- **Landing page:** the approved departures board, with three split-flap rows on real independent reels and fixed normal and slow controls. It demonstrates one real trip with the selected language's own clips. The brand is language-neutral, and unavailable languages are not selectable. Static text covers reduced motion and assistive technology. The board is an invitation, not the navigation.
- **In-app:** quiet and accessible, with the thematic style on headings and highlights only. There is no flap animation on search, Help, routes, navigation, urgent phrases or playback.
- Low-risk screen details follow the prototype and the approved visual direction. The product tradeoffs above are settled.

### Sequence and gates

1. **Content review (this spec, then a content-only PR).** A source-generated review table, the 98-ID list, all 14 dispositions and the intent requirements. Counts and reference integrity are validated. No redesign, file removal, audio regeneration or migration. Owner sign-off is required, especially on the six Conversations and what stays available to existing learners.
2. **Prototype.** A private vertical slice with real Korean: landing → find a train/exit phrase → show it and play audio → a short Conversation → the numbers lesson. Compare how quickly new and existing learners find what they need.
3. **Korean Essentials pilot.** Separate views for core, reference, Conversation-only and legacy over the existing Catalog. Validate the train/exit slice with the numbers mini-lesson first, then add the paying slice. Complete the other four Essentials Conversations, the five mini-lessons and the notice for existing learners before core becomes the default. Landing, app shell and migration are separately reviewable changes. The shell merges only after the quick-lookup and offline gates pass.
4. **Pack boundary extraction.**
5. **French pilot (separate, proposed).** Core repair, payment and navigation, one Conversation and one mini-lesson. France French is a proposed baseline, with the regional decision to come later. Native review covers register, real staff phrasing, clinical wording and text-to-audio agreement. No public promise. No Arabic variant or RTL commitment until a locale is confirmed.
6. **Release.** Korean ships first and French separately. Each one rolls back without loss of Progress.

## Testing Decisions

- Good tests check external behavior: what a user sees, hears and keeps. They don't check internal structure. Assertions name Expression IDs, visible labels and preserved Progress, not internal shapes.
- **Top-level acceptance on a real iPhone,** in portrait Safari and the installed PWA:
  - Five time-boxed tasks with unfamiliar users: restroom, card payment, station, repeat, allergy. The target is a useful first result in under ten seconds with no lesson prerequisite.
  - Help is one tap from the app home; an existing learner can reach due review within two taps.
  - The show card works with VoiceOver and large text.
  - Normal and slow clips play in airplane mode.
  - Switching language keeps Progress isolated.
  - Reduced motion shows static landing text.
- **Catalog and domain suites** (extending the existing Catalog and Conversation validation tests as prior art), run for each pack:
  - IDs are stable and unique.
  - The core list resolves to exactly the 98 IDs above, 10 of them Heard.
  - Every graph node is reachable.
  - Say/hear roles are respected: a Heard Expression is never an accepted speaking answer or a Show target.
  - Guided acceptance excludes opposite-meaning replies, and Free play accepts the approved alternatives.
  - Distractors come only from the approved list.
  - Every playable Expression has clips at both speeds.
  - No lesson, reference or archive entry points to a missing ID.
  - All 14 original Conversations still validate and stay reachable from Full course.
- **Search behavior tests:**
  - Default results are core-only.
  - "Search all phrases" appears whenever the archive has matches, including when core results are empty.
  - Scope labels are present.
  - Alias grouping and de-dup display hold in both scopes.
  - Accent and optional-pronunciation matching work.
  - Heard Expressions rank below say/show results.
- **Persistence and download fixtures** (Dexie and service-worker upgrade tests):
  - Start from a populated Korean installation with introductions, due cards, Focus/Ignore, Conversation runs, Echo settings and stats. Upgrade, then assert that all of it is user-visibly intact and that legacy due dates are unchanged.
  - Essentials Conversations start without transferred mastery.
  - Rollback to the previous build keeps the data.
  - A second pack with overlapping local IDs stays isolated.
  - A per-pack download reports ready only after its checks pass. Interrupted downloads show a failure state and recover on retry.
  - Korean offline use does not regress.
  - Loading the landing page triggers no optional download.
- No extra architectural test seam unless implementation proves one necessary.

## Out of Scope

- Any production code, design implementation, ticket, ADR or glossary change in this PR.
- Deleting Expressions, audio, scripts or user data.
- Regenerating audio, or rewriting Korean IDs or spoken text.
- Authoring target-language text for the new intents.
- Shipping French publicly or choosing its final region; choosing an Arabic variant or committing to RTL.
- Echo for any pack other than Korean.
- Non-English UI languages in v1.
- Special accounts, cohorts or opt-in flows to preserve data.
- Medical advice of any kind.
- Any claim that this work is already deployed.

## Further Notes

- The existing ADRs constrain this work and are respected: pronunciation conventions, the flashcard model, checked answers, on-device Echo, and Heard Expressions/Conversations.
- The 98-ID core is a precise candidate baseline. It can be edited after native review and real task tests, as long as reference integrity holds.
- Before release, native review covers receipt and bag staff phrasing, date captions, locale-specific emergency information and `where-from-heard` usage.
- The redesign, the landing treatment, the content cut and the migration are one cohesive spec, delivered as separately reviewable and independently reversible changes.
- Success means a traveler gets a useful phrase in under ten seconds, and an existing learner loses nothing.
