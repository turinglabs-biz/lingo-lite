# Korean Essentials: content-cut review

**Decision requested:** Approve this proposed lookup and curriculum cut before building the train/exit and Numbers prototype. This is a source inventory and a proposed disposition, not native-speaker validation or a promise to ship every existing asset.

## Proposed cut

- Keep 96 lookup Expressions (86 say/show and 10 Heard) and group related forms without adding separate search hits. Greetings, thanks, politeness and repair remain non-negotiable.
- Keep counting, calendar and practical grammar as foundations. Additional foundation content and Conversation-only support do not inflate the lookup list.
- Reuse the six travel outcomes below. Original scripts are editorial source material, not a legacy playlist. Non-core script IDs are retained in the product only if a new graph explicitly needs them; verify reachable nodes, answer roles and audio before shipping.
- A label or code reference confirms only that the content exists in this checkout. Do not treat it as approval of Korean wording, availability on production, or an exact list of new recordings.

- Lookup core: 96
- Not in relaunch by default: 202
- Foundations/reference: 38
- Conversation only (candidate): 4
- Grouped variant only: 2

## Source Conversations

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
| `pharmacy` | Reuse as base: one symptom, an allergy check, one instruction to understand. Any dosage line is marked fictional. | Ask for help at a pharmacy |
| `small-talk` | Omit. Politeness stays in the phrasebook. | None (phrasebook Courtesy) |

## Content and audio to review before release

- **Counting:** author and native-review the missing sequence within 0–20, useful tens through 100 and connective patterns. Decide which Korean number system and counters fit prices, people and times; reuse existing clips where the wording and context fit.
- **Days and months:** cover practical opening, booking and check-in dates, including days of the week and month names. Reuse existing relative time and date Expressions where suitable; new text and both playback speeds need review.
- **Travel gaps:** validate map gestures, finding a ticket machine, checking the train destination, asking for medical help, and named-allergen show cards. Author these in later focused slices. Phrase cards provide language assistance, not medical advice.
- **Pronunciation and roles:** verify register, receipt/bag staff phrasing, the role of `where-from-heard`, and wording/audio alignment. Keep Heard Expressions listen-only and keep emergency phone numbers outside the proposed lookup core.

## Inventory: all 342 existing Expressions

Original usage records current Line, Reply, Catch and Distractor references. A historical reference does not make an omitted item a release requirement.

| Expression ID | English meaning | Topic | Role | Proposed use | Rationale | Original script use |
| --- | --- | --- | --- | --- | --- | --- |
| `hello` | Hello | Greetings & courtesy | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply); taxi (Line); hotel-check-in (Reply) |
| `thank-you` | Thank you | Greetings & courtesy | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply); cafe (Reply); restaurant-paying (Reply); subway (Reply); taxi (Reply); hotel-check-in (Reply); t-money (Reply); asking-the-way (Reply); market-stall (Reply); small-talk (Reply); pharmacy (Reply) |
| `sorry` | I'm sorry | Greetings & courtesy | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `excuse-me-attention` | Excuse me! (to get attention) | Greetings & courtesy | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply); restaurant-paying (Reply); subway (Reply); asking-the-way (Reply) |
| `goodbye-leaving` | Goodbye (to someone who is leaving) | Greetings & courtesy | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Line, Distractor); restaurant-paying (Line, Distractor); taxi (Line, Distractor); t-money (Line, Distractor); pharmacy (Line, Distractor); hotel-check-out (Line, Distractor) |
| `goodbye-staying` | Goodbye (when you leave, e.g. a shop) | Greetings & courtesy | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Distractor, Reply); restaurant-paying (Reply); t-money (Reply); pharmacy (Reply); hotel-check-out (Reply) |
| `thank-you-2` | Thank you (also common) | Greetings & courtesy | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `excuse-me-passing` | Excuse me (let me through) / One moment | Greetings & courtesy | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Distractor); restaurant-paying (Distractor); subway (Distractor); asking-the-way (Distractor); clothes-shop (Line) |
| `welcome-heard` | Welcome! | Greetings & courtesy | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line); cafe (Line); t-money (Line); market-stall (Line); pharmacy (Line) |
| `sorry-light` | Sorry (lighter) | Greetings & courtesy | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `not-at-all` | Not at all / It's nothing | Greetings & courtesy | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `youre-welcome` | You're welcome | Greetings & courtesy | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `thanks-for-help` | Thank you for your help | Greetings & courtesy | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | asking-the-way (Reply) |
| `hello-formal-heard` | Hello (very formal) | Greetings & courtesy | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | hotel-check-in (Line) |
| `see-you-again` | See you again | Greetings & courtesy | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `have-a-nice-day` | Have a nice day | Greetings & courtesy | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `keep-up-good-work` | (said when leaving someone at work) | Greetings & courtesy | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Reply) |
| `good-night` | Good night | Greetings & courtesy | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `thanks-soft` | Thanks (softer) | Greetings & courtesy | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `yes` | Yes | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply); cafe (Reply); restaurant-ordering (Reply); restaurant-paying (Reply); taxi (Reply); hotel-check-in (Reply); clothes-shop (Reply); small-talk (Reply); hotel-check-out (Reply) |
| `no` | No | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply); clothes-shop (Distractor); pharmacy (Reply); hotel-check-out (Reply) |
| `its-okay` | It's okay / No, thanks | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply); cafe (Reply); restaurant-ordering (Reply); taxi (Reply); asking-the-way (Reply); clothes-shop (Reply) |
| `give-me-please` | … please (give me) | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `dont-speak-korean` | I can't speak Korean | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | small-talk (Distractor) |
| `speak-english` | Do you speak English? | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `this-one` | This (one) | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Distractor) |
| `pardon` | Sorry? / Pardon? | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | asking-the-way (Line) |
| `i-dont-understand` | I don't understand | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `i-dont-know` | I don't know / I'm not sure | Basics & survival | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `slowly-please` | Please speak slowly | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `once-more` | Could you say that again? | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `got-it` | I understand / Got it | Basics & survival | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Reply) |
| `good` | Good / Sounds good | Basics & survival | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | market-stall (Reply) |
| `that-one` | That (one over there) | Basics & survival | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `there-is` | There is / I have | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Distractor) |
| `there-isnt` | There isn't / I don't have | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply); pharmacy (Reply) |
| `is-it-possible` | Is it possible? / Can I? | Basics & survival | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `not-possible` | It's not possible / Not allowed | Basics & survival | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `dont-need` | I don't need it | Basics & survival | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `a-little-korean` | I speak a little Korean | Basics & survival | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `write-it-please` | Please write it here | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `just-a-moment` | Just a moment | Basics & survival | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line) |
| `what-is-this` | What is this? | Basics & survival | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Distractor); clothes-shop (Distractor); market-stall (Reply, Distractor) |
| `help-me-please` | Could you help me, please? | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `really` | Really? | Basics & survival | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `here-you-are` | Here you are / Here it is | Basics & survival | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Line); hotel-check-in (Reply); clothes-shop (Reply); hotel-check-out (Reply) |
| `sino-1` | one (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-2` | two (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-3` | three (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-1` | one (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-2` | two (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `won` | won (currency) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-1000` | thousand | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-10000` | ten thousand | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-4` | four (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-5` | five (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-3` | three (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-6` | six (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-7` | seven (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-8` | eight (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-9` | nine (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-10` | ten (Sino-Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `sino-100` | hundred | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-4` | four (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-5` | five (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-6` | six (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-7` | seven (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-8` | eight (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-9` | nine (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `native-10` | ten (native Korean) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | t-money (Distractor) |
| `counter-one` | one (before a counter word) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `counter-two` | two (before a counter word) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `counter-three` | three (before a counter word) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `counter-four` | four (before a counter word) | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `price-1000` | 1,000 won | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `price-10000` | 10,000 won | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | t-money (Reply) |
| `price-50000` | 50,000 won | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | t-money (Reply) |
| `zero` | zero | Numbers | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `how-much` | How much is it? | Money & shopping | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | clothes-shop (Reply); market-stall (Distractor, Reply) |
| `this-one-please` | This one, please | Money & shopping | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply) |
| `card-ok` | Can I pay by card? | Money & shopping | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply); taxi (Reply); t-money (Reply); market-stall (Reply) |
| `too-expensive` | It's too expensive | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Distractor); clothes-shop (Distractor) |
| `receipt` | Receipt, please | Money & shopping | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Distractor, Reply); cafe (Reply); taxi (Reply) |
| `bag-please` | A bag, please | Money & shopping | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply) |
| `no-bag` | I don't need a bag | Money & shopping | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply) |
| `just-looking` | I'm just looking | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Reply) |
| `ill-take-this` | I'll take this one | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Distractor, Reply) |
| `where-pay` | Where do I pay? | Money & shopping | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `pay-cash` | I'll pay in cash | Money & shopping | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Reply); taxi (Reply); t-money (Reply); market-stall (Reply) |
| `cash` | cash | Money & shopping | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `discount` | Could you give me a discount? | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | market-stall (Reply) |
| `another-colour` | Do you have another colour? | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Distractor, Reply) |
| `bigger-one` | Do you have a bigger one? | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Reply, Distractor) |
| `try-on` | Can I try it on? | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Reply) |
| `tax-refund` | Can I get a tax refund? | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Reply) |
| `looking-for-heard` | Looking for anything in particular? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Line) |
| `fitting-room-heard` | Sure, the fitting room is over there. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Line) |
| `sold-out-heard` | Sorry, that size is sold out. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Line, Catch) |
| `this-colour-heard` | How about this colour? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Line) |
| `passport-have-heard` | Do you have your passport? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Line) |
| `instalment-heard` | In a single payment? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Line) |
| `gift-wrap-heard` | Shall I gift-wrap it? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Line) |
| `cheap` | It's cheap | Money & shopping | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `throw-it-away` | Please throw it away | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Reply); cafe (Reply) |
| `need-bag-heard` | Do you need a bag? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line) |
| `receipt-heard` | Would you like the receipt? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line); cafe (Line); taxi (Line) |
| `insert-card-heard` | Please insert your card. | Money & shopping | Heard / Listen | Conversation only (candidate) | Reuse only if it resolves a Turn in an approved short script. | convenience-store (Line); cafe (Line) |
| `points-card-heard` | Do you have a points card? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line) |
| `change-heard` | Here's your change. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line); taxi (Line) |
| `bag-price-heard` | Bags are 100 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line, Catch) |
| `price-2000-heard` | That's 2,000 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `price-3200-heard` | That's 3,200 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line, Catch) |
| `price-3500-heard` | That's 3,500 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `price-4000-heard` | That's 4,000 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Line, Catch); market-stall (Line) |
| `price-4500-heard` | That's 4,500 won. | Money & shopping | Heard / Listen | Conversation only (candidate) | Reuse only if it resolves a Turn in an approved short script. | convenience-store (Line, Catch); cafe (Line, Catch) |
| `price-5000-heard` | That's 5,000 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Line) |
| `price-5500-heard` | That's 5,500 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Line, Catch) |
| `price-6800-heard` | That's 6,800 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line, Catch) |
| `price-11500-heard` | That's 11,500 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-paying (Line, Catch) |
| `price-12000-heard` | That's 12,000 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Line, Catch) |
| `price-23000-heard` | That's 23,000 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-paying (Line, Catch) |
| `price-35000-heard` | That's 35,000 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Line, Catch) |
| `two-of-them` | Two of them, please | Money & shopping | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Distractor); market-stall (Reply) |
| `what-can-i-get-heard` | What can I get you? | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | market-stall (Line) |
| `hotteok-heard` | It's hotteok. It's sweet. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | market-stall (Line, Catch) |
| `each-price-heard` | 2,000 won each. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | market-stall (Line, Catch) |
| `two-for-heard` | All right, two for 3,500 won. | Money & shopping | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | market-stall (Line, Catch) |
| `cash-only-heard` | Sorry, cash only. | Money & shopping | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | market-stall (Line) |
| `water-please` | Water, please | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply) |
| `bill-please` | The bill, please | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-paying (Reply); t-money (Distractor) |
| `delicious` | It's delicious | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `one-person` | Just one person | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `two-people` | Two people | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply); market-stall (Distractor) |
| `menu-please` | The menu, please | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply); restaurant-paying (Distractor) |
| `how-many-heard` | How many people? | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line) |
| `one-of-this` | One of this, please | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply) |
| `not-spicy` | Not spicy, please | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply) |
| `is-it-spicy` | Is it spicy? | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply) |
| `one-more` | One more, please | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Distractor, Reply) |
| `english-menu` | Do you have an English menu? | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | restaurant-ordering (Reply) |
| `what-is-good` | What's good here? | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Reply) |
| `ordering` | I'd like to order | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `more-side-dishes` | More side dishes, please | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Reply) |
| `to-go` | To go, please | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | convenience-store (Distractor); cafe (Reply); clothes-shop (Distractor) |
| `before-meal` | Thank you for the food (before eating) | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-paying (Distractor); market-stall (Reply) |
| `after-meal` | Thank you for the meal (after eating) | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-paying (Reply); market-stall (Distractor) |
| `beer` | beer | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `no-meat` | Without meat, please | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `vegetarian-menu` | Do you have vegetarian dishes? | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `eat-here` | I'll eat here | Food & ordering | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | cafe (Reply) |
| `chopsticks` | chopsticks | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `spoon` | spoon | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `tissue` | tissue / napkin | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `that-one-please` | I'll have that one, please | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Reply) |
| `pay-separately` | We'll pay separately | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-paying (Reply) |
| `sit-here-heard` | Please sit over here. | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line) |
| `no-english-menu-heard` | Sorry, we don't have an English menu. | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line) |
| `popular-heard` | The kimchi stew is the most popular. | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line, Catch) |
| `spicy-heard` | Shall I make it spicy? | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line) |
| `little-spicy-heard` | It's a little spicy. | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line) |
| `water-self-heard` | Water is self-service. | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line, Catch) |
| `sides-self-heard` | Side dishes are self-service. | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line) |
| `yes-sir-heard` | Yes? (to a customer) | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line); restaurant-paying (Line) |
| `bring-some-heard` | Sure, I'll bring some. | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-ordering (Line) |
| `pay-counter-heard` | Please pay at the counter. | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-paying (Line, Catch) |
| `together-heard` | All together? | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | restaurant-paying (Line) |
| `soju` | soju | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `rice` | rice / meal | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `pork-belly` | pork belly (Korean BBQ) | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `good-restaurant-nearby` | Is there a good restaurant nearby? | Food & ordering | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `hungry` | I'm hungry | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Distractor); small-talk (Distractor) |
| `heat-it-up` | Please heat it up | Food & ordering | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Reply) |
| `heat-up-heard` | Shall I heat it up? | Food & ordering | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | convenience-store (Line) |
| `iced-americano` | One iced americano, please | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Reply) |
| `for-here-heard` | For here? | Café & drinks | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | cafe (Line) |
| `for-here` | For here | Café & drinks | Say/show | Grouped variant only | Retain audio in the For here / To go result; no standalone hit. | cafe (Reply) |
| `take-away` | To go (I will take it) | Café & drinks | Say/show | Grouped variant only | Retain audio in the For here / To go result; no standalone hit. | cafe (Reply) |
| `wifi-password` | What's the Wi-Fi password? | Café & drinks | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | cafe (Reply) |
| `one-cup` | one cup / one glass | Café & drinks | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `hot-one` | a hot one | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Reply) |
| `iced` | iced | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Reply) |
| `latte` | café latte | Café & drinks | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `large-size` | Large size, please | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Reply) |
| `less-sweet` | Less sweet, please | Café & drinks | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `green-tea` | green tea | Café & drinks | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `milk` | milk | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Distractor) |
| `power-outlet` | Is there a power outlet? | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Distractor) |
| `bottle-of-water` | a bottle of water | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Distractor) |
| `americano` | One americano, please | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Reply) |
| `regular-size` | Regular size, please | Café & drinks | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Reply) |
| `order-heard` | Would you like to order? | Café & drinks | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Line); restaurant-ordering (Line) |
| `hot-or-iced-heard` | Hot or iced? | Café & drinks | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | cafe (Line) |
| `size-heard` | What size would you like? | Café & drinks | Heard / Listen | Conversation only (candidate) | Reuse only if it resolves a Turn in an approved short script. | cafe (Line) |
| `buzzer-heard` | Please come and collect it when the buzzer goes off. | Café & drinks | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Line, Catch) |
| `wifi-on-receipt-heard` | It's at the bottom of the receipt. | Café & drinks | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Line) |
| `enjoy-heard` | Enjoy! | Café & drinks | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | cafe (Line); market-stall (Line) |
| `bathroom-where` | Where is the bathroom? | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | asking-the-way (Distractor) |
| `where-is-it` | Where is it? | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | small-talk (Distractor) |
| `here` | here | Directions & places | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `left` | left | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `right` | right | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `go-straight` | Go straight on | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | taxi (Distractor) |
| `over-there` | over there | Directions & places | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Reply) |
| `subway-station` | subway station | Directions & places | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `is-it-close` | Is it close? | Directions & places | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | asking-the-way (Reply) |
| `how-do-i-get-here` | How do I get here? | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | subway (Reply); asking-the-way (Reply) |
| `which-exit` | Which exit number? | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | subway (Reply) |
| `convenience-store` | convenience store | Directions & places | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `im-lost` | I'm lost | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `there-near-you` | there (near you) | Directions & places | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `is-it-far` | Is it far? | Directions & places | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Distractor); asking-the-way (Reply) |
| `can-i-walk` | Can I walk there? | Directions & places | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `exit` | exit | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `entrance` | entrance | Directions & places | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `which-floor` | Which floor is it? | Directions & places | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `atm-where` | Where is an ATM? | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | t-money (Reply); market-stall (Reply) |
| `map` | map | Directions & places | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `station-where` | Where is the subway station? | Directions & places | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | asking-the-way (Reply) |
| `go-straight-right-heard` | Go straight, then turn right at the intersection. | Directions & places | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | asking-the-way (Line, Catch) |
| `five-minutes-walk-heard` | No, about five minutes on foot. | Directions & places | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | asking-the-way (Line, Catch) |
| `dont-know-area-heard` | Sorry, I don't really know this area either. | Directions & places | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | asking-the-way (Line) |
| `to-this-address` | Please take me to this address | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | taxi (Reply) |
| `stop-here` | Stop here, please | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | subway (Distractor); taxi (Distractor, Reply) |
| `subway` | subway | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `taxi` | taxi | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `bus` | bus | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `t-money` | T-money card | Transport | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `top-up` | Top it up, please | Transport | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | t-money (Reply) |
| `to-seoul-station` | To Seoul Station, please | Transport | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Reply) |
| `does-bus-go` | Does this bus go to Myeongdong? | Transport | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `how-long` | How long does it take? | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | taxi (Reply) |
| `which-line` | Which subway line is it? | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | subway (Distractor) |
| `where-transfer` | Where do I transfer? | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `airport` | airport | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `this-station-heard` | This station is … | Transport | Heard / Listen | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `go-ahead-heard` | Yes, go ahead. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | subway (Line) |
| `line-four-heard` | Take line 4. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | subway (Line, Catch) |
| `line-four-there-heard` | Line 4 is over there. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | subway (Line) |
| `exit-six-heard` | Take exit 6. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | subway (Line, Catch) |
| `announcement-heard` | This station is Myeongdong. The doors will open on the right. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | subway (Line, Catch) |
| `how-much-top-up-heard` | How much shall I put on it? | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | t-money (Line) |
| `top-up-cash-only-heard` | Top-ups are cash only. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | t-money (Line, Catch) |
| `atm-there-heard` | The ATM is over there. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | t-money (Line); market-stall (Line) |
| `topped-up-heard` | Done. Your balance is 12,000 won. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | t-money (Line, Catch) |
| `ticket` | ticket | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `ticket-to-busan` | One ticket to Busan, please | Transport | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `train-station` | train station | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `getting-off` | I'm getting off | Transport | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `where-to-heard` | Where to? | Transport | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | taxi (Line) |
| `certainly-heard` | Certainly. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Line) |
| `twenty-minutes-heard` | It takes about twenty minutes. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Line, Catch) |
| `traffic-heard` | The traffic's a bit heavy right now. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Line) |
| `drop-off-heard` | Where shall I drop you off? | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Line) |
| `tap-card-heard` | Tap your card here. | Transport | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | taxi (Line) |
| `have-reservation` | I have a reservation | Hotel | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | hotel-check-in (Reply) |
| `check-in` | I'd like to check in | Hotel | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | hotel-check-in (Reply); hotel-check-out (Distractor) |
| `check-out` | I'd like to check out | Hotel | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | hotel-check-in (Distractor); hotel-check-out (Reply) |
| `checkout-time` | What time is check-out? | Hotel | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | hotel-check-in (Distractor, Reply) |
| `keep-luggage` | Could you keep my luggage? | Hotel | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | hotel-check-in (Reply); hotel-check-out (Reply) |
| `more-towels` | More towels, please | Hotel | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `no-hot-water` | There's no hot water | Hotel | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `aircon-broken` | The air conditioning doesn't work | Hotel | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `breakfast-time` | What time is breakfast? | Hotel | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | hotel-check-in (Reply, Distractor) |
| `key-card` | key card | Hotel | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `elevator` | elevator | Hotel | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `reservation-heard` | Do you have a reservation? | Hotel | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | hotel-check-in (Line) |
| `passport-heard` | May I see your passport? | Hotel | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | hotel-check-in (Line) |
| `checkin-from-three-heard` | Check-in is from three o’clock. | Hotel | Heard / Listen | Conversation only (candidate) | Reuse only if it resolves a Turn in an approved short script. | hotel-check-in (Line, Catch) |
| `luggage-tag-heard` | Here's your luggage tag. | Hotel | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | hotel-check-in (Line); hotel-check-out (Line) |
| `room-heard` | Your room is 703, on the 7th floor. | Hotel | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | hotel-check-in (Line, Catch) |
| `breakfast-heard` | Breakfast is on the first floor, from seven to ten. | Hotel | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | hotel-check-in (Line, Catch) |
| `checkout-heard` | Check-out is at eleven. | Hotel | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | hotel-check-in (Line, Catch) |
| `elevator-heard` | The elevator is on the right. | Hotel | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | hotel-check-in (Line) |
| `key-card-heard` | Could I have your key card? | Hotel | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | hotel-check-out (Line) |
| `minibar-heard` | Did you use the minibar? | Hotel | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | hotel-check-out (Line) |
| `back-when-heard` | What time will you come back for it? | Hotel | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | hotel-check-out (Line) |
| `what-time-open` | What time do you open? | Time & days | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `what-time-close` | What time do you close? | Time & days | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `open-now` | Are you open now? | Time & days | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `today` | today | Time & days | Say/show | Lookup core | Also taught in time/date reference using the same ID. | None |
| `tomorrow` | tomorrow | Time & days | Say/show | Lookup core | Also taught in time/date reference using the same ID. | pharmacy (Distractor) |
| `now` | now | Time & days | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `what-time-now` | What time is it now? | Time & days | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `three-oclock` | three o'clock | Time & days | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | hotel-check-out (Reply) |
| `thirty-minutes` | thirty minutes | Time & days | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | small-talk (Distractor); hotel-check-out (Distractor) |
| `yesterday` | yesterday | Time & days | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `morning` | morning | Time & days | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `afternoon` | afternoon / p.m. | Time & days | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `evening` | evening | Time & days | Say/show | Foundations/reference | Source for contextual lessons and expandable reference, outside lookup. | None |
| `weekend` | weekend | Time & days | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `when` | When? | Time & days | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `open-sign` | Open (sign) | Time & days | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `closed-sign` | Closed (sign) | Time & days | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `help` | Help! | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `it-hurts` | It hurts / I'm sick | Health & emergencies | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Reply) |
| `pharmacy-where` | Where is a pharmacy? | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `hospital` | hospital | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `allergy` | I have an allergy | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `call-ambulance` | Call an ambulance! | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `call-police` | Call the police! | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `emergency-119` | 119 (ambulance & fire) | Health & emergencies | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `lost-phone` | I lost my phone | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `headache` | I have a headache | Health & emergencies | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Reply) |
| `stomach-ache` | I have a stomach ache | Health & emergencies | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Reply) |
| `fever` | I have a fever | Health & emergencies | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Reply) |
| `peanut-allergy` | I'm allergic to peanuts | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | pharmacy (Reply) |
| `medicine` | medicine | Health & emergencies | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `cold-medicine` | Cold medicine, please | Health & emergencies | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `lost-wallet` | I lost my wallet | Health & emergencies | Say/show | Lookup core | Travel action, breakdown repair or safety/courtesy. | None |
| `urgent` | It's urgent | Health & emergencies | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `police-112` | 112 (police) | Health & emergencies | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `since-yesterday` | Since yesterday | Health & emergencies | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Reply) |
| `problem-heard` | What seems to be the problem? | Health & emergencies | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Line) |
| `where-hurts-heard` | Where does it hurt? | Health & emergencies | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Line) |
| `since-when-heard` | Since when have you been unwell? | Health & emergencies | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Line) |
| `allergy-heard` | Do you have any allergies? | Health & emergencies | Heard / Listen | Lookup core | Listen-only staff language; never a show card or speaking answer. | pharmacy (Line) |
| `medicine-ok-heard` | This medicine is fine. | Health & emergencies | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Line) |
| `dosage-heard` | Take this three times a day, after meals. | Health & emergencies | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Line, Catch) |
| `drowsy-heard` | It may make you drowsy. | Health & emergencies | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | pharmacy (Line, Catch) |
| `nice-to-meet-you` | Nice to meet you | Small talk | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `cheers` | Cheers! | Small talk | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `where-from-heard` | Where are you from? | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Line) |
| `from-europe` | I'm from Europe | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `im-a-tourist` | I'm a tourist | Small talk | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `first-time-korea` | It's my first time in Korea | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `can-i-take-photo` | Can I take a photo? | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | clothes-shop (Distractor); small-talk (Distractor) |
| `take-our-photo` | Could you take a photo of us? | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `staying-a-month` | I'm staying for a month | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `first-time-heard` | Is this your first time in Korea? | Small talk | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Line) |
| `korean-good-heard` | Your Korean is good! | Small talk | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Line) |
| `how-is-korea-heard` | How do you like Korea? | Small talk | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Line) |
| `how-long-stay-heard` | How long are you in Korea? | Small talk | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Line) |
| `one-more-photo-heard` | One, two, three! I'll take one more. | Small talk | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Line, Catch) |
| `enjoy-trip-heard` | Enjoy your trip! | Small talk | Heard / Listen | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Line) |
| `like-korea` | I really like Korea | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `whats-your-name` | What's your name? | Small talk | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `its-fun` | It's fun | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `its-pretty` | It's pretty | Small talk | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `the-best` | It's the best! | Small talk | Say/show | Not in relaunch by default | Historical source only; revisit only if a short script needs the ID. | small-talk (Reply) |
| `tired` | I'm tired | Small talk | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `its-hot` | It's hot (weather) | Small talk | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
| `its-cold` | It's cold (weather) | Small talk | Say/show | Not in relaunch by default | Outside the proposed lookup and foundation paths; retain source in Git. | None |
