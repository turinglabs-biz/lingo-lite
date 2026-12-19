# Ticket 04: Korean foundation copy and audio for native review

**Status: draft, not approved for use.** This is an editorial queue, not playable content or a production recording order. No new clips have been generated. The preview uses existing recordings and shows its coverage limits.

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

## Ticket 04 recording handoff · December 19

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
