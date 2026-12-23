# Lingo Lite Travel Essentials: pocket phrasebook first

Status: ready-for-agent

Source baseline: `origin/main` at `2d27f0d2c55451a2b2a44f14626980cd2034167c` (PR #10 merged). At that commit the Catalog holds 342 Expressions across 12 Topics, 95 of them tagged as Heard Expressions, plus 14 Conversation scripts. The Conversation graphs reference 206 distinct Expression IDs, and 190 of those appear in roles other than distractor. These figures come from a read-only audit of the source. They do not describe what is deployed.

## Problem Statement

A traveler who opens Lingo Lite needs one thing quickly: the right phrase, shown large and played aloud, while someone waits in front of them. The app today is built like a course. It has 342 Expressions in 12 Topics and 14 long Conversation scripts. Phrasebook search covers the whole Catalog, so urgent results compete with fixed price lines, duplicate thank-you variants and one-off store policies. Nothing obvious separates what to say or show from what you might hear, so a newcomer can't tell which items matter at a counter, a station or a pharmacy.

This is a content and visual relaunch, not a rebuild of the signed-in app. All users get the same updated content, categories and learning order in the existing layout. There is no legacy progress migration. The 14 Conversations depend on 206 Expression IDs, so the content cut must keep reference integrity for the six new Conversations and for the Expressions they reuse.

The product also has to stay open to a second language pack. Today Korean assumptions are built into storage keys, audio paths, search and Echo. The service worker also precaches every MP3, about 15 MB, which would not scale to several packs.

## Solution

Give Lingo Lite two complementary paths: a phrasebook grouped by situation for immediate lookup, and a guided course that teaches shared foundations first and builds toward travel situations. Validate both privately with real Korean content before rollout.

- **Quick Phrases first.** Search and a small pinned set of high-value actions are the first thing on screen. That set covers repeat or slow down, restroom, paying, directions and help. Help is always one tap away.
- **A 96-Expression Korean core.** These are existing stable IDs, listed below. The list is a candidate baseline and can change after native review and real task tests.
- **Heard Expressions in context.** They appear in "You may hear" sections and are secondary in search. They never act as speaking answers.
- **Start Here.** Five foundation mini-lessons begin with essential greetings, thanks, politeness and counting. Six short guided travel units then reuse those basics, introduce a few new Expressions and lead into their matching Conversations. The sequence recommends what to learn next; it never gates lookup or independent practice.
- **Six Essentials Conversations replace the 14-script default.** They are new Conversation identities that reuse stable Expressions.
- **A clean content relaunch in the existing app.** One content experience for everyone. There is no migration of earlier Progress, no Full course, no original scripts made playable, no archive search, and no old-user shortcut, banner or cohort.
- **A second pack later.** The language-pack boundary is extracted with per-pack storage and per-pack downloads. French is a separate proposed pilot with no public promise.
- **One visual identity, two surfaces.** Only the public, signed-out landing page uses the departures board. After sign-in, keep the current layout, navigation, interaction patterns, saving and offline behavior. Refresh the app's colors and styling to match the landing; change the content categories and learning order inside the existing screens.

The app redesign, the landing treatment and the content cut form one cohesive plan. Each can still be reviewed and reverted independently.

## User Stories

### Fast lookup

1. As a traveler at a counter, I want search to be the first thing I see when I open the app, so that I can find a phrase in seconds.
2. As a traveler, I want about 15–20 pinned high-value actions, with only a few visible before search on a phone, so that the search field stays reachable without scrolling.
3. As a traveler, I want "repeat, please" and "slowly, please" in the first pinned row, so that I can recover when a conversation goes too fast.
4. As a traveler, I want restroom, card payment, directions and asking for help among the pinned actions, so that the most common urgent tasks need one tap.
5. As a traveler, I want a result to open a show card with large target-language text, the English meaning and fixed Listen and Slow controls, so that I can hand my phone over or play the phrase aloud.
6. As a traveler, I want show-card controls to stay in the same position every time, so that I can operate them without looking.
7. As a traveler, I want "This one, please" to appear as one result that explains its related forms, so that I don't see three near-identical cards.
8. As a traveler, I want "For here / To go" grouped as one cluster with notes on register and context, so that I pick the right form quickly.
9. As a traveler, I want search to match English meanings, aliases and optional pronunciation aids, so that I can find a phrase however I describe it.
10. As a traveler, I want search to cover the Essentials core, so that results stay short and relevant.
11. As a traveler, I want Help one tap away from every screen, so that emergency phrases never sit behind a lesson or menu.
12. As a traveler, I want Help to show practical phrases for asking for assistance independently of the pharmacy Conversation, so that I can use them without entering Practice.
13. As a learner, I want one Stats view and streak for all languages, so that Korean, French and mixed study days all count toward the same progress.
14. As a traveler, I want the app to work fully offline once Korean is installed, so that I can use it underground or without roaming.

### Browsing

15. As a traveler, I want Browse to start with a short Basics group, so that courtesy and repair are easy to find.
16. As a traveler, I want Browse grouped by travel situation with short plain labels, so that I can find phrases by what I'm doing.
17. As a traveler, I want an Expression to appear under every situation where it helps, such as "today" in both Time and booking reference, so that I don't have to guess its single home.
18. As a traveler, I want numbers, months and time examples in compact reference lists, so that they are there when needed without cluttering phrase lists.
19. As a traveler in Korea, I want local advice such as T-money in a Korea-specific bonus section, so that it's available without implying every language needs it.

### Heard Expressions

20. As a traveler, I want contextual "You may hear" sections, so that I recognise what staff are likely to say.
21. As a traveler, I want Heard Expressions labelled and placed after say/show results in search, so that I don't try to say a staff line.
22. As a traveler, I want Heard Expressions to have no Show action and no Echo, so that the interface doesn't invite me to perform them.
23. As a learner, I want a Heard Expression never to count as a correct speaking answer, so that practice scoring stays honest.

### Start Here

24. As a new learner, I want Start Here to guide me from greetings and politeness to numbers, then to travel situations, so that I build on what I already learned.
25. As a traveler, I want every Start Here lesson to be optional, so that I can use the phrasebook, Conversations and Help without completing anything.
26. As a learner, I want lesson 1, "Say these first," to cover hello, thank you, excuse me, can you help, repeat and slow down, and to show me how to open a full-screen card.
27. As a learner, I want a dedicated Numbers section in lesson 2, so that I can learn the number words directly, such as one, two, three, eleven and twenty, before applying them to prices, quantities and platforms.
28. As a Korean learner, I want the two number systems taught in the contexts where each appears, so that I'm not handed two long charts.
29. As a learner, I want larger numbers and counters in an expandable reference, so that the lesson stays short.
30. As a learner, I want lesson 3 on days and relative time, ending with working out when a place opens or a reservation is due.
31. As a learner, I want lesson 4 on months and dates, taught by recognising check-in, check-out and booking dates with locale-appropriate labels, date order and audio.
32. As a learner, I want month names as reference rather than twelve forced spaced-repetition cards, with an opt-in if I want to drill them.
33. As a learner, I want lesson 5, "Build a useful sentence," to teach "It's X," "Is there X?", "Where is X?" and "X, please" as separate jobs.
34. As a learner, I want each lesson to take 1–3 minutes, with one practical outcome, 3–6 examples, normal and slow audio, one listen check and one show/say check.

### Practice and Conversations

35. As a learner, I want Practice to offer six short Essentials Conversations, so that I can rehearse the most common trip tasks.
36. As a learner, I want each Conversation's main path to take 45–90 seconds with 3–5 meaningful Turns, so that practice fits a spare minute.
37. As a learner, I want Watch, Guided play and Free play kept in every Essentials Conversation, so that I can observe, follow and improvise.
38. As a learner, I want replay, slow and English Repair to remain ungraded, so that asking for help never costs me.
39. As a learner, I want Guided play to accept only replies that do what the prompt asks, so that a socially plausible opposite answer isn't marked correct.
40. As a learner, I want Free play to accept any socially plausible reply, so that improvising is rewarded.
41. As a learner, I want distractors to be explicit approved choices, so that an omitted or reference Expression never shows up as a confusing wrong option.
42. As a learner, I want one meaningful variation per Conversation rather than several arbitrary totals, so that replays teach something.
43. As a learner, I want the pharmacy Conversation to teach communication and never medical advice, with any dosage line marked as fictional, so that I'm not misled.
44. As a learner, I want guided study to introduce shared foundation Expressions before scenario-specific Expressions and reuse them in later practice, so that I learn the basics once and apply them in different situations.
45. As a learner with reviews due, I want to find standard reviews under Practice, so that Quick Phrases can stay focused on travel lookup.

### Fresh start

46. As any user, I want the same fresh experience on first open, with no special account, cohort, banner, shortcut or opt-in, so that starting is simple and identical for everyone.

### Language and installation

47. As a Korean user, I don't want a mandatory language picker while Korean is the only ready pack, so that starting is fast.
48. As a user, I want "installed and ready offline" kept separate from "selected language," so that I know what works without a connection.
49. As a user, I want the status of other packs shown (not available, downloading, ready, failed), so that I know what to expect.
50. As a user downloading a future pack, I want a ready-offline confirmation only after the download and its checks succeed, so that the message can be trusted.
51. As a user whose download fails, I want a clear offline failure state and a retry, so that I don't end up with a half-working pack.
52. As a user, I don't want the landing page to start downloading Echo or another pack, so that browsing costs no data.
53. As a user switching language, I want phrase mastery and review queues to stay attached to the right language, while time studied, phrase totals and streaks stay combined.

### Landing and visual design

54. As a signed-out visitor, I want the public landing page to show three independent split-flap rows demonstrating broadly useful phrases, such as Hello, Thank you and Could you help me?, with the selected language's own clips.
55. As a visitor, I want fixed normal and slow controls on the board, so that I can hear the demo at either speed.
56. As a visitor using reduced motion or assistive technology, I want static, readable text in place of flap animation.
57. As a visitor, I want languages that aren't available to be non-selectable in production, so that I'm not promised fake content.
58. As a signed-in user, I want the existing app to open without the board or any flap animation, whether I sign in, reopen an installed app or follow a direct app link.
59. As a signed-in user, I want landing-aligned colors and styling for the controls I already know, with updated categories and guided study order but without relearning the layout, navigation or offline controls.
60. As a user, I want every screen to work in portrait iPhone Safari and the installed PWA.

### Owner and content reviewer

61. As the owner, I want a content-only review table listing each Expression's ID, English meaning, Topic, tier, heard flag, Conversation usage and role, proposed destination and rationale, so that I can sign off on the cut before any code ships.
62. As a native reviewer, I want to check receipt and bag staff phrasing, date captions and safety wording before release.
63. As a content author, I want missing travel intents recorded as requirements without invented target-language text, so that only reviewed content is authored.
64. As the owner, I want the Korean pilot and any French pilot shipped separately, so that either can be reverted independently.
65. As the owner, I want the redesign and the landing treatment to be reverted independently of content changes.

## Implementation Decisions

### Editorial rules

- An Expression stays in the core if it completes a common task, repairs a breakdown or prevents a serious outcome. Reusable Expressions are preferred over ones tied to a single price, policy, product or city.
- Each item is classified by role: say/show, understand across situations, or hear inside one exercise only.
- Distinct meanings stay separate when they change the outcome. The two Korean goodbyes stay separate. "No meat" is not an allergy statement.
- Classification runs in this order: Core → merged in the UI → Foundations/reference → Conversation-only → Omitted. A single ID may appear on several surfaces (core and reference, for example). No ID or reference has to live in exactly one place.
- UI merges use aliases and grouping. They never deduplicate Progress automatically, and they keep every ID and recording that a script needs.
  - The "This one, please" result teaches `this-one`, `this-one-please` and `give-me-please`.
  - The "For here / To go" cluster groups `eat-here`, `for-here`, `to-go` and `take-away`, with register notes and the recording for each form. The two non-core variants, `for-here` and `take-away`, are accessible inside the cluster. Their aliases may resolve to the cluster but never generate standalone search hits or merge progress.
- The dedicated Numbers section is directly reachable from Start Here. Teach the active language’s number words in sequence (0–20, then useful tens through 100 and how to build intermediate numbers), with readable text, normal/slow audio and short recall practice. Use the existing Korean `numbers` Topic (32 entries) as source material, not as the required sequence. Teach Korean number systems by usage, then apply numbers to prices, quantities and time; each future pack owns its own number patterns and examples. It adds `three-oclock`, `thirty-minutes`, `morning`, `afternoon`, `evening` and `yesterday` as time/date reference, plus compact place-noun lists. `today` and `tomorrow` stay in the core and are also referenced from these lists.
- Conversation-only items are the non-core IDs that the six new graphs need as lines, answers or approved distractors. Examples include `checkin-from-three-heard`, `size-heard`, `insert-card-heard` and one or two reviewed sample totals such as `price-4500-heard`.
- Omitted covers everything else. Source and assets stay in the repository for possible reuse, but omitted items are not shown, searched or introduced in the product. The first cuts are:
  - duplicate thank-you variants
  - `keep-up-good-work`, `instalment-heard`, `gift-wrap-heard`, `points-card-heard`
  - most fixed price lines
  - `staying-a-month` and `ticket-to-busan`
- `where-from-heard` lacks the heard flag. Its real role must be checked; it can't be inferred from the suffix.

### Korean core shortlist (96 stable IDs: 86 say/show, 10 Heard)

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
| Health and safety | 10 | `help`, `pharmacy-where`, `hospital`, `allergy`, `peanut-allergy`, `call-ambulance`, `call-police`, `lost-phone`, `lost-wallet`, `allergy-heard` |

The ten Heard Expressions are `cash-only-heard`, `hot-or-iced-heard`, `for-here-heard`, `go-straight-right-heard`, `where-to-heard`, `passport-heard`, `luggage-tag-heard`, `room-heard`, `checkout-heard` and `allergy-heard`. The existing first tier holds only 60 entries and misses `slowly-please`, `call-ambulance` and `which-line`, so the core is a new curated list rather than a reuse of that tier.

In this release, six Health and safety IDs are withheld and deferred: `help`, `allergy`, `peanut-allergy`, `call-ambulance`, `call-police` and `allergy-heard`. See the pharmacy scope under Essentials Conversations and withheld safety content under Navigation and surfaces.

### Intents to author later (requirements only)

No target-language examples are invented in this PR. Each item below is a requirement for native-reviewed authoring later:

- "Can you show me on the map?"
- "Where is the ticket machine?"
- "Is this the train to [place]?"
- "I need medical help" / "Please take me to a hospital"
- an "I am allergic to [allergen]" show card covering named, reviewed allergens, with no splicing of unvalidated text or audio

### Historical editorial mapping of the 14 original Conversations

The 14 original scripts are not part of the relaunched product. This 14-row mapping is kept only as an editorial record for source reuse. "Reuse" means an Essentials Conversation draws on the script's graph, lines or assets. "Omit" means the script is not part of the product. Unique material that is reused from an omitted script is noted.

| Original Conversation | Disposition | Essentials reference |
| --- | --- | --- |
| `convenience-store` | Reuse as base. Cut heating, points cards and most price branches. | Buy and pay at a shop |
| `market-stall` | Omit as a script. Unique cash or listening material is reused in the base. | Buy and pay at a shop |
| `clothes-shop` | Omit. | Buy and pay at a shop (none reused by default) |
| `restaurant-ordering` | Reuse as base. | Order a meal or drink |
| `restaurant-paying` | Omit as a script. One payment beat is reused. | Order a meal or drink |
| `cafe` (Café) | Omit as a script. Here/to go and hot/iced are reused as a short replay variant or optional preset. | Order a meal or drink |
| `subway` | Reuse, merged: reusable line, platform and confirm Turns. | Find the right train or exit |
| `asking-the-way` | Reuse, merged: reusable exit and direction Turns. | Find the right train or exit |
| `t-money` | Omit as a Conversation. Its Korea-specific advice is reused as an optional bonus reference. | Korea bonus/reference |
| `taxi` | Reuse as base, with chatter cut: show address, confirm destination, understand ETA, ask to stop. | Take a taxi |
| `hotel-check-in` | Reuse as base: reservation, ID, room or check-out time. | Check in at a hotel |
| `hotel-check-out` | Omit as a script. Luggage storage is reused as an optional branch or show card. | Check in at a hotel |
| `pharmacy` | Reuse as base, narrowed to basic communication (owner decision, December 20): find a pharmacy, ask for help, describe one symptom and ask staff to repeat. The allergy check, allergy cards, dosage examples and staff medicine instructions are deferred until native text and audio review. The original script stays in the source but is withheld from every list and session. | Ask for help at a pharmacy |
| `small-talk` | Omit. Politeness stays in the phrasebook. | None (phrasebook Courtesy) |

### Essentials Conversations

- Each of the six is a new Conversation identity that reuses existing stable Expressions. Each starts fresh, with no history carried from any earlier script.
- Acceptance is defined separately for each mode. Guided play accepts only replies that meet the prompt. The current store "ask them to heat it up" prompt accepts "No," and that is the kind of case to fix. Free play accepts socially plausible alternatives.
- Distractors come from an explicit approved list for each pack.
- Watch, Guided play, Free play and ungraded replay, slow and English Repair are all kept.
- Prototype finding the train/exit first, with the numbers mini-lesson; build paying as the second end-to-end slice.
- **Pharmacy scope (owner decision, December 20: keep basic pharmacy only).** In this release, the pharmacy unit and Conversation cover finding a pharmacy, asking for help, describing one symptom (and since when) and asking the pharmacist to repeat. They give no advice. The owner accepts this basic slice without a native reviewer. No native review is claimed or recorded for it.
  - **Deferred outside this release:** allergy statements, the allergy check, named-allergen cards, urgent and emergency calls, medicine requests, staff medicine, dosage and side-effect lines, the original `pharmacy` script with its old dosage Catch, and the allergy quick-lookup task under Testing Decisions.
  - Deferred items are not cut, and they cannot block this release. They return in a later release, and only after a native reviewer approves the exact Hangul and has heard both speeds in both Voices.
  - Until then, Help holds everyday assistance cards only. User story 11's emergency phrases and any dosage line under user story 43 wait for that later release.

### Learning progression

- The 96-ID list is the previous editorial baseline, not a fixed launch count or the curriculum inventory. The [essentials-first shortlist](./essentials-first-phrase-proposal.md) proposes general-purpose intents for the revised core; validate the final list by intent and reference integrity after native review. Author missing foundation content, including 11–20, useful tens and months, with native-reviewed wording and normal/slow audio in a later content PR. Keep new foundation-only Expressions outside the lookup shortlist; prefer existing IDs and audio where they already fit.

- Phrasebook Topics and search are lookup tools, not the course order. The default guided course for every language starts with greetings and everyday politeness (hello, thank you, please, excuse me, apologies and basic repair), then teaches counting directly in Numbers. These are required curriculum, not optional filler to cut during curation.
- Teach the foundations in small steps with recall. Introduce days, months and basic sentence patterns in the remaining mini-lessons and bring them back where useful. Then recommend situation-specific study, starting with common tasks such as restaurant and paying, with taxi, hotel and other situations following as short units.
- Each later unit teaches a few new Expressions while reusing relevant ones from the foundations. For example, order for two using a polite request and close with thanks at a restaurant; greet the driver and use a polite request for the destination in a taxi. Reference the same Expression IDs so reuse is reinforcement, not duplicate learning progress or inflated completion counts.
- Passing both lesson checks completes the step and advances the recommendation to the earliest unfinished step. All lessons and Conversations remain directly accessible, and jumping ahead never completes earlier lessons. Allow retries without locking Quick Phrases, Help or Practice.
- Reuse the existing Learn session behavior to introduce and grade Expressions in guided study. Introductory listening checks are separate from graded attempts. Browsing, reference-only content and Conversation plays never create or change Expression review schedules; Conversations keep their own schedules.

### Navigation and surfaces

- Keep the existing signed-in shell, screen layout, top-level navigation, routes, and established interactions. Update categories and ordering **within** the existing surfaces, rather than adopting the private prototype's layout or adding a new home/dashboard.
- Keep existing entry points for lookup, study, practice and reviews. Give high-value Quick Phrases and Help priority in the existing lookup surface; Help remains one tap away. Start Here recommends courtesy and counting before situation-specific study without gating direct access. Surface the Essentials Conversations through the existing practice flow.
- Search covers the Essentials core. Alias grouping, de-dup display and installed-pack audio apply to its results.
- Heard Expressions appear in "You may hear" sections and as labelled, secondary results. They have no Show action, no Echo, and are never speaking answers.
- Help holds show cards for asking for assistance, independent of the pharmacy content. Telephone numbers and destination-specific emergency directories are not part of the Numbers lesson or the relaunched core.
- **Withheld safety content.** Allergy, emergency, medicine and dosage Expressions without a recorded native approval (`src/catalog/withheld.ts`), and any Conversation that uses one (today only the original `pharmacy` script, `src/catalog/publicConversations.ts`), are withheld. No release surface shows them: search, browse, Topic counts and Stars, Batches and Topic Batches, choice and Free-play options, reviews, Focus, the Conversations list and its due count, and the landing page. They stay in the source with their Clips. Stored Progress for them is kept untouched, so a recorded approval restores it as it was.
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
- Korean-only assumptions move to the pack boundary without replacing the existing UI shell: Hangul and romanization formatting, search normalisation, text direction, hard-coded audio paths and Echo.
- Echo stays Korean-only and on-device until another pack's audio, reference and model pass validation.

### Fresh start, persistence and downloads

- The updated content and styling are the same for every user, on the existing app. There is no migration, no versioning of old mastery, no old-user shortcut, banner or cohort, and no fixture of prior stats.
- Previously stored learning state does not affect the relaunched experience, and the app does not proactively delete old data on a device.
- Phrase mastery, review schedules and Conversation state use language-qualified identities so that overlapping local IDs never mix. New learning state starts empty at relaunch.
- One Stats view combines active practice time, **Phrases learned** and one streak across all installed languages. Count each language-qualified Expression once, when it first meets the existing Learned threshold (Speak for ordinary Expressions, Listen for Heard Expressions; expected retention of at least seven days). Lapses, relearning and repeated reviews do not increment the lifetime count. Keep the existing active-practice-time and finished-session streak rules: qualifying sessions in any language count, and a mixed-language day counts once. Switching languages never filters or resets the totals.
- Omit derived legacy totals by default. Existing aggregates may carry forward only if already directly available with no extra work. No migration, new UI, or release dependency; new shared Stats and streak are required.
- Preserve the current Korean install, caching, saving and offline playback flow. New Korean assets must work through it. The preview’s scoped cache is for the isolated prototype only, not a replacement or a reason to require reinstallation.
- New packs use a per-pack download and cache boundary with versioned assets. A pack is reported ready offline only after a successful download and its checks. Failure states are useful and offer a retry.
- Nothing optional is downloaded from the landing page.
- Compatible existing assets (recordings and Expression and Conversation source) are reused where they fit the new core and Conversations.

### Visual direction

- **Signed-out public landing only:** the approved departures board, with three split-flap rows on real independent reels and fixed normal and slow controls. Lead with broadly useful courtesy and help examples, not train-specific phrases, using the selected language's own clips. The brand is language-neutral, and unavailable languages are not selectable. The board is the whole page: one grid of flaps to every edge of the screen, sized from a single flap, with a minimal line on what the app is and nothing below it. The language's destination (for Korean, Seoul: its name in both scripts, the national flag and the local time) turns on the same flaps. Under reduced motion every flap shows its face without turning, and assistive technology gets the real text. The palette is cobalt and ice, no yellow. The board is an invitation, not the navigation.
- **Signed-in app:** retain the shipped layout, navigation and UX. Align colors and styling with the landing page while changing content categories and the learning order inside the current screens. The board and flap animation are never rendered in the signed-in or installed app.
- Use the prototype to validate interactions and content, not as the production shell or offline implementation. The product tradeoffs above are settled.

### Sequence and gates

1. **Content review (this spec, then a content-only PR).** A source-generated review table, the 96-ID list, the 14-row historical mapping and the intent requirements. Counts and reference integrity are validated. No redesign, file removal or audio regeneration. Owner sign-off is required, especially on the six Conversations.
2. **Prototype.** A private vertical slice with real Korean: landing → find a train/exit phrase → show it and play audio → a short Conversation → the numbers lesson. Measure how quickly unfamiliar users find what they need.
3. **Korean Essentials pilot.** Views for core, reference and Conversation-only content, built from the existing Catalog. Omitted content is not shown. Validate the train/exit slice with the numbers mini-lesson first, then add the paying slice. Before making the pilot the default, ship all five foundation mini-lessons and all six guided situation units with their matching Conversations. New foundation text and normal/slow clips must pass native review first. Review the public landing, signed-in styling and content changes separately. Verify quick lookup and offline playback on the existing app before rollout; do not ship the private prototype as the app.
4. **Pack boundary extraction.**
5. **French pilot (separate, proposed).** Core repair, payment and navigation, one Conversation and one mini-lesson. France French is a proposed baseline, with the regional decision to come later. Native review covers register, real staff phrasing, clinical wording and text-to-audio agreement. No public promise. No Arabic variant or RTL commitment until a locale is confirmed.
6. **Release.** Korean ships first and French separately. Each ships and can be reverted independently.

## Testing Decisions

- Good tests check external behavior: what a user sees and hears. They don't check internal structure. Assertions name Expression IDs and visible labels, not internal shapes.
- **Top-level acceptance on a real iPhone,** in portrait Safari and the installed PWA, always from one fresh experience that doesn't rely on any populated previous state:
  - Run the four quick-lookup tasks (restroom, card payment, station, repeat) with five unfamiliar participants. For each task, at least four of five must reach the correct, usable show card in under ten seconds from the ready home screen. Cover both portrait Safari and the installed PWA. The allergy task is deferred outside this release, together with the allergy content (see the pharmacy scope), and it does not block this release. It returns with reviewed allergy content, and with it the rule that any unsafe allergy result blocks release.
  - Help is one tap from every app screen, including active lessons and Conversations. A learner with due reviews can reach them within two taps.
  - First guided study recommends greetings and politeness, then Numbers, before any scenario-specific material. Passing both lesson checks advances the recommendation. Restaurant and taxi units reuse foundation Expressions without creating duplicates. With zero foundation completion, directly open a later lesson, start its Conversation and look up a taxi phrase; none of those actions completes an earlier lesson. Verify that only graded learning affects Expression schedules.
  - The show card works with VoiceOver and large text.
  - Normal and slow clips play in airplane mode.
  - Switching language changes the review queue, not the shared Stats or streak. The Numbers section is directly reachable, shows the current language’s number sequence and plays its audio offline.
  - Signed-out landing shows the board (static under reduced motion); signing in, following an app deep link or opening the installed PWA bypasses it. Verify familiar navigation and existing offline controls after the restyle.
- **Catalog and domain suites** (extending the existing Catalog and Conversation validation tests as prior art), run for each pack:
  - IDs are stable and unique.
  - The Korean core resolves to the approved essentials-first inventory, with say/show and Heard roles validated. The previous 96-ID/10-Heard audit remains a reference, not a release quota. Other packs validate their own inventories.
  - Every graph node is reachable.
  - Say/hear roles are respected: a Heard Expression is never an accepted speaking answer or a Show target.
  - Guided acceptance excludes opposite-meaning replies, and Free play accepts the approved alternatives.
  - Distractors come only from the approved list.
  - Every playable Expression has clips at both speeds.
  - No lesson or reference entry points to a missing ID.
  - Every row of the 14-row historical mapping names a real source Conversation, and every ID reused from it resolves.
- **Search behavior tests:**
  - Results are core-only.
  - Alias grouping and de-dup display hold.
  - Accent and optional-pronunciation matching work.
  - Heard Expressions rank below say/show results.
- **Relaunch and download fixtures** (Dexie and service-worker tests):
  - Start from empty storage: one fresh experience, with every Conversation and review queue starting without history. No test relies on a populated previous installation.
  - A second pack with overlapping local IDs keeps phrase mastery and reviews separate. Korean-only, French-only and mixed study all feed one Stats view; a mixed day counts once toward the streak. Verify additive active practice time and count a phrase once on first reaching Learned, even after a lapse or repeated review.
  - A per-pack download reports ready only after its checks pass. Interrupted downloads show a failure state and recover on retry.
  - The existing installed Korean flow still saves, restores and plays both audio speeds offline after the update, without replacing the installer or requiring reinstallation.
  - Loading the landing page triggers no optional download.
- No migration deliverable and no test for one.
- No extra architectural test seam unless implementation proves one necessary.

## Out of Scope

- Replacing the signed-in shell, navigation, save mechanism or offline installation flow; moving the board into the app; shipping the prototype as production layout. This spec revision does not change application code or deploy anything.
- Migration of earlier Progress, mastery, schedules or stats, and any versioning of old mastery.
- A Full course, any original script made playable, archive search or any other expanded legacy scope.
- Old-user shortcuts, banners, cohorts or notices.
- A prior-stats migration fixture.
- A feature to proactively delete old data on a device.
- Any UI, schema change or rollout work for the optional hours and phrases totals.
- Deleting Expressions, audio or scripts from the repository.
- Regenerating existing audio or rewriting existing Korean IDs or spoken text.
- Authoring new target-language text or recording its clips in this spec-only PR. Native-reviewed content production is a later release dependency.
- Shipping French publicly or choosing its final region; choosing an Arabic variant or committing to RTL.
- Echo for any pack other than Korean.
- Non-English UI languages in v1.
- Special accounts, cohorts or opt-in flows.
- Medical advice of any kind.
- Any claim that this work is already deployed.

## Further Notes

- The existing ADRs constrain this work and are respected: pronunciation conventions, the flashcard model, checked answers, on-device Echo, and Heard Expressions/Conversations.
- The 96-ID core was the previous candidate baseline. Prefer broadly useful general expressions even if they need new native-reviewed text or audio; preserve reference integrity when approving the revised inventory.
- Before release, native review covers receipt and bag staff phrasing, date captions and `where-from-heard` usage.
- The redesign, the landing treatment and the content cut are one cohesive spec, delivered as separately reviewable and independently reversible changes.
- Success means a traveler gets a useful phrase in under ten seconds, from one fresh experience that is the same for everyone.
