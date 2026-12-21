# French pilot: text and recording review packet (Ticket 12)

Status: **draft, unreviewed, no audio.** Nothing here is approved. Prepared December 21, 2026.

- **Text:** a provisional AI draft (`packs-src/fr/draft.ts`) for standard France French in the polite **vous** register. Nobody has checked it, native or otherwise.
- **Region:** fr-FR is a *proposed* baseline for the pilot, not a settled public region decision.
- **Audio:** none. No French Clip exists. The only sound in the private test build is generated tones (`fr-test`, "French draft · test tones"), never French speech.
- **Scope, strictly:** polite repair, payment and navigation. One foundation mini-lesson ("Say these first") and one short Conversation ("Buy and pay at a shop"). No safety, medical, allergy or emergency content. No public launch, no Echo, no other language.
- **Machine-readable table:** `french-pilot-recordings.csv` (same lines, with Clip paths). Regenerate it with `npm run french:packet` after any text change.

## 1. Lines to review (29: 25 to say or show, 4 heard)

Check each line for: natural France French, the vous register, what a shopkeeper or passer-by would really say (heard lines), and whether the English matches. Shown text uses a no-break space before `?`; the voice gets a plain space.

| ID | French | English | Role | Used in | Question for the reviewer |
| --- | --- | --- | --- | --- | --- |
| `hello` | Bonjour. | Hello | Say | Lesson, Conversation, Home | Right all day in shops, or add Bonsoir later? |
| `thank-you` | Merci. | Thank you | Say | Lesson, Conversation | |
| `excuse-me-attention` | Excusez-moi. | Excuse me (to get attention) | Say | Lesson | Natural to call staff and to stop a passer-by? |
| `goodbye` | Au revoir. | Goodbye | Say and staff line | Conversation | |
| `help-me-please` | Vous pouvez m'aider, s'il vous plaît ? | Could you help me, please? | Say | Lesson (say check), Help | Natural everyday request with vous? |
| `pardon` | Pardon ? | Sorry? / Pardon? | Say (Repair) | Lesson, Conversation Repair | Clear as repair (rising tone), not an apology? |
| `once-more` | Vous pouvez répéter, s'il vous plaît ? | Could you say that again? | Say | Lesson, Quick Phrases, Help | |
| `slowly-please` | Plus lentement, s'il vous plaît. | More slowly, please | Say (Repair) | Lesson (listen check), Repair | Or "Vous pouvez parler plus lentement, s'il vous plaît ?" |
| `i-dont-understand` | Je ne comprends pas. | I don't understand | Say | Lesson | |
| `speak-english` | Vous parlez anglais ? | Do you speak English? | Say (Repair) | Lesson, Repair, Help | |
| `write-it-please` | Vous pouvez l'écrire, s'il vous plaît ? | Could you write it down, please? | Say | Lesson, Help | |
| `yes-please` | Oui, s'il vous plaît. | Yes, please | Say | Conversation | |
| `no-thanks` | Non, merci. | No, thank you | Say | Conversation (Free play) | |
| `how-much` | C'est combien ? | How much is it? | Say | Lesson, Conversation | |
| `this-one-please` | Ça, s'il vous plaît. | This one, please | Say | Lesson | Neutral Ça fine to staff, or Celui-ci / Celle-ci? |
| `card-ok` | Je peux payer par carte ? | Can I pay by card? | Say | Lesson, Conversation | |
| `pay-cash` | Je vais payer en espèces. | I'll pay in cash | Say | Lesson, Conversation (Free play) | Or just "En espèces." at the till? |
| `receipt` | Je peux avoir le ticket, s'il vous plaît ? | Can I have the receipt, please? | Say | Lookup | Shop wording: ticket (de caisse) or reçu? |
| `here-you-are` | Voilà. | Here you are | Say | Lesson, Conversation (Free play) | |
| `total-heard` | Ça fait huit euros. | That's eight euros. | Heard | Lesson, Conversation Catch | Real till phrasing? Is huit vs dix-huit a fair Catch? |
| `of-course-heard` | Oui, bien sûr. | Yes, of course. | Heard | Conversation | |
| `receipt-heard` | Vous voulez le ticket ? | Would you like the receipt? | Heard | Conversation | Real staff phrasing? Or "le ticket de caisse"? |
| `bathroom-where` | Où sont les toilettes, s'il vous plaît ? | Where is the restroom? | Say | Lesson, Quick Phrases, Help | |
| `station-where` | Où est la station de métro, s'il vous plaît ? | Where is the metro station? | Say | Lesson, Quick Phrases | Too Paris-centric for a France baseline? Add "la gare"? |
| `where-is-it` | C'est où ? | Where is it? | Say | Lesson | |
| `left` | À gauche. | On the left / to the left | Say | Lesson | One recording for saying and hearing it? |
| `right` | À droite. | On the right / to the right | Say | Lesson | As for left. |
| `go-straight` | Tout droit. | Straight on | Say | Lesson | As for left. |
| `straight-then-left-heard` | C'est tout droit, puis à gauche. | It's straight on, then left. | Heard | Lesson | |

23 of these ids are also Korean ids for the same job (`hello`, `once-more`, `card-ok`, `bathroom-where`, `receipt-heard`, …). That is on purpose: each language keeps its own Progress, so they never mix.

## 2. Mini-lesson: "Say these first"

Goal: greet first, then ask for help, pay and find your way, in the vous form.

- **Examples:** Bonjour · Merci · Excusez-moi · Vous pouvez m'aider… · Vous pouvez répéter… · Plus lentement…
- **Groups:** If you don't catch it (Pardon ?, Je ne comprends pas, Vous parlez anglais ?, Vous pouvez l'écrire… ?) · Paying (Ça…, C'est combien ?, Je peux payer par carte ?, Je vais payer en espèces, Voilà, Ça fait huit euros) · Finding your way (Où sont les toilettes… ?, Où est la station de métro… ?, C'est où ?, À gauche, À droite, Tout droit, C'est tout droit, puis à gauche).
- **Checks:** hear "Plus lentement, s'il vous plaît." and pick its meaning; then say and pick "Vous pouvez m'aider, s'il vous plaît ?" (prompt: "Ask someone for help politely").
- **Hints to check:** "Nobody minds. Pardon ? with a rising tone is the quickest." · "Ask with Où est… or Où sont…, then listen for à gauche, à droite and tout droit."

## 3. Conversation: "Buy and pay at a shop" (the shopkeeper)

Main path, as Guided play runs it (5 to 6 meaningful Turns):

1. **You:** Bonjour. · **Shopkeeper:** Bonjour.
2. **You** (point at the item): C'est combien ? · **Shopkeeper:** Ça fait huit euros.
3. **Catch:** How much is it? → €8 (wrong: €18, €80, €10)
4. **You:** Je peux payer par carte ? · **Shopkeeper:** Oui, bien sûr.
5. *One variation, at random:* **Shopkeeper:** Vous voulez le ticket ? · **You:** Oui, s'il vous plaît. (Free play also takes "Non, merci.")
6. **You:** Merci. · **Shopkeeper:** Au revoir.

Free play also accepts paying cash at step 4 ("Je vais payer en espèces." then "Voilà."). Repair under every Line: Pardon ? · Plus lentement, s'il vous plaît. · Vous parlez anglais ?

Please check: is this exchange true to a small French shop? Is "Oui, bien sûr." the natural answer to "Je peux payer par carte ?"?

## 4. Recording plan (existing TTS pipeline, not run)

`npm run french:plan` prints every job; nothing has been sent or generated.

- 29 lines × 2 Voices (female, male) = 58 Normal Clips from the TTS service the Korean Clips used (OpenRouter `audio/speech`, MP3, mono 24 kHz), then 58 Slow Clips at 0.75× with ffmpeg: **116 Clips** under `packs-src/fr/audio/`.
- The voice reads exactly the shown French text (no-break spaces made plain). No digits or symbols, so the voice never guesses a reading.
- **French Voices are not chosen.** Before any generation the owner picks two French voices in a voice test (as `scripts/voice-test.ts` did for Korean) and records them in `FRENCH_VOICES` (`scripts/french-pack.ts`). A generate step that writes `packs-src/fr/audio-provenance.json` (model, voice, exact input, tempo, SHA-256 per Clip) is a separate, explicit, paid step, still to be added on the pattern of `scripts/foundation-audio.ts --generate`.
- The automated checks (`npm run french:check`, using the Korean audio checks) cover format, length, silence, clipping and the Slow/Normal ratio. They can't tell a wrong or unnatural reading: **someone has to listen to all 116 Clips.**
- A human recording works too: the same paths and provenance, with `source: 'human recording'`.

## 5. Decisions needed from the owner

1. **Text review:** a named native French reviewer checks the lines above, **or** you accept the AI draft without native review (as ADR 0006 did for Korean). Either is recorded honestly. A native review is never claimed without a name.
2. **Region:** keep fr-FR (standard France French) as the pilot baseline, or name another.
3. **Voices:** pick two French TTS voices (or human speakers), and approve one paid generation run of 58 requests plus retries.
4. **Listening:** who listens to all 116 Clips at both speeds before approval.
5. **Release:** none planned. External release checks (iPhone Safari and the installed PWA, VoiceOver, airplane mode, five-person timing) are still to do, and so is any decision to show French outside a private build.

## 6. Sign-off (fill in packs-src/fr/approval.ts, not here)

`npm run french:check` prints the revision to approve once all 116 Clips are in place. The approval records: owner, date, region, register `vous`, how the text was checked (a named native reviewer, or `owner-accepted-without-native-review`), the audio source and who listened, and that revision. Until then `npm run build:packs:french` refuses.
