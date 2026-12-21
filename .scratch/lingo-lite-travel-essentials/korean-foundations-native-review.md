# Ticket 04: Korean foundation copy and audio for native review

**Status (December 20): owner decision, no native review.** No native speaker is available. The owner chose to publish the 48 lines as AI-drafted Korean with AI TTS audio in the two existing Voices ([ADR 0006](../../docs/adr/0006-ai-start-here-content-without-native-review.md)). Nobody has reviewed or approved this Korean. The review steps below are kept for a future native review. Until then, the [owner decision path](#owner-decision-path--december-20) replaces them. The lessons stay withheld until all 192 Clips pass the publication gate.

## Owner decision path · December 20

- **AI language sanity pass.** An AI did this pass. It is not a native review. All 48 inputs are plain Hangul, with no digits or Latin letters for the TTS to interpret. Sino-Korean is used for numbers, months and dates, and native Korean for 11, 20 and 20 people. Months use 유월 and 시월. Romanization was checked against ADR 0001 and the Catalog. One change: 체크아웃해요 is now `che-keu-a-u-tae-yo`, with aspiration, to match `che-keu-a-u-tal-kke-yo` for check-out. 열 시에 keeps `yeol ssi-e`, which matches `myeot ssi-e yeo-reo-yo` in the same lesson. The Catalog itself is inconsistent (`yeol-ssi-kka-ji` in breakfast-heard). That is out of scope.
- **Check flow.** The dates speaking prompt said “Confirm that check-in is on July 15.” That prompt also fit the statement “I’m checking in on July 15.” It now reads “Ask whether check-in is on July 15.”, so only the question answers it. The day/time and date/event listening contrasts are unchanged.
- **Not covered by this decision.** Safety-critical pharmacy, allergy, emergency and Help wording (Tickets 08 and 09) still needs a conservative fact check.
- **Generation.** Run `npm run audio:foundations` for the dry run (no network, no key). Run `npm run audio:foundations:generate` for the paid run: 96 requests to `minimax/speech-2.8-turbo`, hard cap 120 including retries. Run `npm run audio:foundations:verify` to check the staged Clips and print the publication revision. Work in progress stays in `.cache/foundation-audio/`. Nothing reaches `public/` until all 192 Clips pass. Existing files are never overwritten.

## Review and handoff

For each item, confirm the South Korean travel context, written Hangul, natural polite phrasing, English meaning, number/counter usage, and the pronunciation-first romanization used in ADR 0001. Flag any alternative with a different context, not as interchangeable. Record reviewer, approval date and the exact approved Hangul and spoken text per item. Once wording is approved, produce normal and slow recordings in the existing voices and have the reviewer listen to both for pronunciation, speed, clipping and intelligibility. Record the approved audio revision. Do not splice existing clips to make a new spoken date or number.

## Numbers

Recorded: Sino-Korean 1–10, 100, a digit-string zero, sample amounts and 30 minutes. Native Korean 1–10, standalone and selected counter forms. These recordings support examples but do not cover the standalone sequence below.

| Requested coverage | Draft spoken text | Review focus |
| --- | --- | --- |
| General zero, kept distinct from digit-reading `공` | `영` | Match weather, quantities or standalone math context; keep phone-style zero out of the core lesson |
| 11–15 | `십일, 십이, 십삼, 십사, 십오` | Record separately; confirm pronunciation changes |
| 16–20 | `십육, 십칠, 십팔, 십구, 이십` | Record separately; especially check 16 and 20 |
| 30–90 | `삼십, 사십, 오십, 육십, 칠십, 팔십, 구십` | Record separately; 20 and 100 use their own rows; existing 100 is reusable after review |
| Intermediate examples (21, 34, 58) | `이십일, 삼십사, 오십팔` | Teach tens followed by ones. Do not pronounce a zero ones digit |
| Native Korean contrast | `열하나` (11), `스물` (20), `스무 명` (20 people) | In context, compare native counts and hours with Sino-Korean prices, minutes and numbered exits. Check counter forms; don’t present a second mandatory chart |

## Days and relative time

Reuse the recorded yesterday/today/tomorrow, time and opening question. Review `월요일, 화요일, 수요일, 목요일, 금요일, 토요일, 일요일` as a compact reference, then one practical opening/listening prompt, draft `토요일 오전 열 시에 열어요` (“We open at 10 a.m. on Saturday”). Confirm a tourist can distinguish the day from the time and that the spoken numeral matches the intended check. If using a clerk response, label it listen-only.

## Months and dates

Review and record the 12 reference words: `일월, 이월, 삼월, 사월, 오월, 유월, 칠월, 팔월, 구월, 시월, 십일월, 십이월`. Check the conventional spoken forms for June and October and the sound distinction between month and weekday names.

Use a sample booking with arrival and departure in July. Draft utterances:

- `칠월 십오일에 체크인해요.` (“I’m checking in on July 15.”)
- `칠월 십팔일에 체크아웃해요.` (“I’m checking out on July 18.”)
- `체크인이 칠월 십오일 맞아요?` (“Is July 15 the check-in date?”)

Review the practical wording, calendar display and year/month/day order, how Korean speakers say the day of the month, and the understood subject/register. Design the listen check around distinguishing dates and the say/show check around confirming the arrival date. Keep the 12 month names as optional reference, not 12 required review cards.

## Greetings and sentence patterns

Recheck existing recordings used for “Hello,” “Excuse me,” “Could you help me, please?”, repeat, slower, thanks and apology. Check their politeness in the intended traveler context. Review each example for the four distinct jobs: identify something (`이에요/예요`), ask whether something is available, ask where it is, and request it politely. Confirm that the “two people” example teaches the job, not a generic Korean equivalent of English “to be.”

## Acceptance

- Normal and slow clips approved together for each new expression. No model-only review is labeled native.
- Ready sections pass both checks offline. The learner can retry, jump ahead, or reach travel lookup without credit for any skipped step.
- New labels, audio and dates stay in foundations/reference unless independently approved for the lookup core.

## Ticket 04 recording handoff · December 19 (superseded by the owner decision path)

[Download the recording worksheet](./foundation-recordings.csv). All 48 rows are unreviewed drafts. The worksheet gives the proposed display and spoken Hangul, English, pronunciation-first romanization, role, context and four destination paths for each ID. No new audio exists in this change. Return corrections, reviewer and date per line. Review normal and slow audio separately in both voices.

| Material | New lines | Missing MP3s |
| --- | ---: | ---: |
| Sino-Korean zero, 11–20, 30–90 by tens, 21, 34, 58 | 21 | 84 |
| Native Korean 11, 20 and 20 people | 3 | 12 |
| Seven weekdays and the listen-only Saturday opening reply | 8 | 32 |
| Twelve months and four booking lines | 16 | 64 |
| Total | 48 | 192 |

The fourth booking line is a draft departure confirmation, `체크아웃이 칠월 십팔일 맞아요?` (“Is July 18 the check-out date?”). Check it alongside the arrival question. Check the date captions `2027. 7. 15.` and `2027. 7. 18.` against the utterances. Check each listening contrast, especially the Saturday/Sunday and 9/10 a.m. options. Confirm sound changes in 16, 70, 80 and the month and date readings. Recheck the existing phrases and hints in `src/foundations/course.ts`, including the English menu availability question, the two-person example and the exit 6 staff instruction. Reuse of Catalog recordings does not document new native sign-off.

### Recording and verification

1. Reconcile reviewed wording in `catalog/foundation-drafts.ts` and lesson notes in `src/foundations/course.ts`. Preserve the returned review separately as evidence. Regenerate the blank worksheet from the repo root only when the source changes.

   ```sh
   node --input-type=module -e "import {handoff} from './scripts/foundation-review.ts'; process.stdout.write(handoff())" > .scratch/lingo-lite-travel-essentials/foundation-recordings.csv
   ```

2. After text approval, prepare the 96 normal files for the two existing voices, Korean_CalmLady and Korean_CalmGentleman. Derive the 96 matching slow files at 0.75× without changing pitch. Check text agreement, naturalness and clipping in the reviewed files. Keep work in progress outside `public/` because Vite copies that directory wholesale.
3. Stage the reviewed files at the exact worksheet paths. From the root, compute the packet revision with the following local command.

   ```sh
   node --input-type=module -e "import {recordings, revision} from './scripts/foundation-review.ts'; const files = recordings(); console.log(files.length, revision(files))"
   ```

4. Only after native approval of the packet, record the reviewer, ISO date and revision in `review` in `scripts/foundation-review.ts`. The build rejects partial or changed audio and mismatched course text. The digest identifies a revision. It cannot certify what a person heard.
5. Run `npm test`, `npm run catalog:check`, `npm run audio:check` and `npm run test:foundations:browser`. Smoke the changed labels and new normal/slow Clips offline on the installed app before release.
