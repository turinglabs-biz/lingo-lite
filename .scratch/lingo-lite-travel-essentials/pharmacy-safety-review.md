# Ticket 08: pharmacy and Help wording for native review

**Status (December 20): not reviewed and not approved.** No native Korean speaker has checked any line below. Nobody has listened to the audio for this review. This is an editorial checklist. It does not record a review. No approval is recorded anywhere: `nativeApprovals` in `src/catalog/withheld.ts` (re-exported by `src/foundations/safety.ts`) is empty, and a unit test fails if an entry appears without a matching change to the test.

**Owner decision (December 20): keep basic pharmacy only.** Section A ships in the unit and Conversation, still pending its own review. Everything in section B is withheld from every release surface, and so is the original `pharmacy` script (section C). ADR 0006 covers only the 48 Start Here lines. It does not cover this content.

Everything here is an existing Catalog Expression with existing Clips. The Clips were made by the project's TTS Voices through `npm run audio`. Ticket 08 made no new Korean text, no new audio and no TTS call.

## How to review

For each line, a native speaker of Korean as used in South Korea checks the following:

1. The Hangul is natural and polite for a traveller at a pharmacy counter or on the street.
2. The English meaning is accurate. Flag any line that could be read as a diagnosis, a treatment or an instruction.
3. The romanization follows ADR 0001.
4. Four Clips: normal and slow, in `female` and `male`. Check the reading, intelligibility and clipping, and that the slow Clip matches the text.

Record the reviewer, the ISO date, the exact approved Hangul and a verdict per item: approve, change (give the new wording) or reject. Approving text does not approve audio. Changed text needs new Clips, and someone must listen to those again.

## A. In the new unit and Conversation, published as part of Ticket 08

These are everyday communication lines. They are in Start Here 9 (*Ask for help at a pharmacy*) and in the Essentials Conversation `ko-pharmacy-help`. Ticket 08 still requires native review of this wording and audio before release (Ticket 10).

| id | Hangul | Romanization | English | Where | Check |
| --- | --- | --- | --- | --- | --- |
| `pharmacy-where` | 약국 어디예요? | yak-kkuk eo-di-e-yo? | Where is a pharmacy? | unit example, lookup | Natural to a passer-by? Is 약국이 어디예요? preferable? |
| `help-me-please` | 좀 도와주세요 | jom do-wa-ju-se-yo | Could you help me, please? | unit, Conversation reply | It must read as an everyday request, not an emergency. |
| `excuse-me-attention` | 저기요 | jeo-gi-yo | Excuse me! (to get attention) | unit, Free-play reply | Is it polite enough with a pharmacist? |
| `headache` | 머리가 아파요 | meo-ri-ga a-pa-yo | I have a headache | unit check, Conversation | It must only describe the symptom. |
| `stomach-ache` | 배가 아파요 | bae-ga a-pa-yo | I have a stomach ache | unit group, distractor | |
| `fever` | 열이 나요 | yeo-ri na-yo | I have a fever | unit group, distractor | |
| `it-hurts` | 아파요 | a-pa-yo | It hurts / I'm sick | unit group, Free-play reply | Is the double gloss accurate? The hint says the word is vague. |
| `since-yesterday` | 어제부터요 | eo-je-bu-teo-yo | Since yesterday | unit, Conversation | |
| `yesterday` | 어제 | eo-je | yesterday | Free-play reply | Is a bare 어제 an acceptable answer to 언제부터…? |
| `once-more` | 다시 한 번 말해 주세요 | da-si han beon mal-hae ju-se-yo | Could you say that again? | unit, Conversation reply | |
| `slowly-please` | 천천히 말해 주세요 | cheon-cheon-hi mal-hae ju-se-yo | Please speak slowly | unit, Free-play reply, Repair | |
| `write-it-please` | 여기 써 주세요 | yeo-gi sseo ju-se-yo | Please write it here | unit group | |
| `speak-english` | 영어 하세요? | yeong-eo ha-se-yo? | Do you speak English? | unit group, Repair | |
| `welcome-heard` | 어서 오세요 | eo-seo o-se-yo | Welcome! | staff line (listen only) | Is it usual in a pharmacy? |
| `problem-heard` | 어디가 불편하세요? | eo-di-ga bul-pyeon-ha-se-yo? | What seems to be the problem? | staff line (listen only) | |
| `where-hurts-heard` | 어디가 아프세요? | eo-di-ga a-peu-se-yo? | Where does it hurt? | staff line (listen only) | |
| `since-when-heard` | 언제부터 아프셨어요? | eon-je-bu-teo a-peu-syeo-sseo-yo? | Since when have you been unwell? | staff line, unit listen check | |
| `certainly-heard` | 네, 알겠습니다 | ne, al-get-sseum-ni-da | Certainly. | staff line (listen only) | It was written for a taxi. Does it fit as a pharmacist's acknowledgement? If not, reject it, and the Conversation ends on thanks. |

The distractors are `sorry`, `goodbye-staying`, `its-okay`, `no`, `today`, `tomorrow` and `hello`. The unit's direction words are `left`, `right` and `go-straight`. Check these in their original contexts. Here they are used only as wrong options or as reference.

## B. Withheld: not shown, searched, offered or scheduled anywhere

`src/catalog/withheld.ts` lists these IDs. Without a recorded approval, each is withheld from search and browse, Topic counts and Stars, Batches, choice and Free-play options, reviews, Focus and the landing page. Its Catalog entry, Clips and any stored Progress are kept. The gate test in `src/foundations/safety.ts` also fails if a Start Here unit, a listed Conversation or a lookup alias uses one. Each needs a conservative fact check as well as a native review.

| id | Hangul | English | Questions for the reviewer |
| --- | --- | --- | --- |
| `allergy` | 알레르기 있어요 | I have an allergy | Is 알레르기가 있어요 needed? Is a statement with no allergen useful at a pharmacy, or misleading? |
| `peanut-allergy` | 땅콩 알레르기 있어요 | I'm allergic to peanuts | Spec: a named-allergen show card covering reviewed allergens, with no spliced text or audio. Is this line the right model for that card? |
| `allergy-heard` | 알레르기 있으세요? | Do you have any allergies? | Is this what a pharmacist actually asks? It is listen only. |
| `help` | 도와주세요! | Help! | Emergency shout. Its Hangul overlaps `help-me-please` (좀 도와주세요). Is the difference clear on a show card? |
| `urgent` | 급해요 | It's urgent | |
| `call-ambulance` | 구급차 불러 주세요 | Call an ambulance! | |
| `call-police` | 경찰 불러 주세요 | Call the police! | |
| `emergency-119` | 일일구 | 119 (ambulance & fire) | The spec excludes a phone-number directory. Keep this out of Help? |
| `police-112` | 일일이 | 112 (police) | As above. |
| `medicine` | 약 | medicine | |
| `cold-medicine` | 감기약 주세요 | Cold medicine, please | This requests a drug. Ticket 08 has no drug recommendations. |
| `medicine-ok-heard` | 이 약은 괜찮아요 | This medicine is fine. | Could it read as medical advice? |
| `dosage-heard` | 이 약 하루에 세 번, 식후에 드세요 | Take this three times a day, after meals. | Dosage line. Leave it out of Essentials. If it is ever used, it must be clearly marked as a fictional example. |
| `drowsy-heard` | 졸릴 수 있어요 | It may make you drowsy. | Side-effect statement. Could it read as advice? |

Intents still to be written with native review. They are requirements only, and no Korean has been written for them: "I need medical help" / "Please take me to a hospital", and an "I am allergic to [allergen]" card for named, reviewed allergens.

## C. Reachable before Ticket 08, now withheld

- **Phrasebook.** Search and browse used to cover the whole Catalog, so every line in section B could be found and shown, for example by searching "allergy" or "ambulance". They are now withheld from search and browse. Limiting search to the approved core in general is still Ticket 09.
- **The original `pharmacy` script.** It used to be listed under *More conversations*. It uses `allergy-heard`, `peanut-allergy`, `medicine-ok-heard`, `dosage-heard` and `drowsy-heard`, and its dosage Catch is not marked as fictional. Its source is unchanged, but it is withheld as a whole (`src/catalog/publicConversations.ts`), both for its withheld lines and by owner decision. It is not listed, cannot be opened, and its stored schedule is never shown as due. Any Conversation that uses a withheld line is withheld the same way.

## D. Recording an approval (only after a real review)

Do not add an approval for an AI check, a TTS file or an owner decision. For each approved item, add an entry to `nativeApprovals` in `src/catalog/withheld.ts` with `id`, the exact approved `hangul`, the `reviewer`, the ISO `date` and `audioApproved: true`. Add it only after the reviewer has heard all four Clips. If the Catalog Hangul differs from the approved text, the approval does not apply. Then update the gate test that expects no approvals. Only after that is the line released to search, practice and the landing page, and only then can an allergy card or a Help card use it. Approvals alone never list the original `pharmacy` script again. It is also held by owner decision (`heldByOwner` in `src/catalog/publicConversations.ts`) because its dosage Catch is not marked as fictional.
