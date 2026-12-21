# 12: Pilot French privately

**What to build:** Privately test real French repair, payment and navigation content beside Korean with one foundation mini-lesson and one short Conversation.

**Blocked by:** 10: Verify and release Korean, 11: Switch packs without splitting Stats

**Status:** open, blocked. The code and the draft content are prepared (uncommitted, on top of b469abf). It stays open until the owner decides on the French text and real French audio exists, and until the external release checks are done.

- [ ] Get native-reviewed French wording, register and normal/slow audio for the approved pilot region and three target situations; no assumed regional or public rollout commitment.
- [ ] Install, switch to, and use the French pilot offline; verify its one lesson and one Conversation while Korean stays available.
- [ ] Learn equivalent Korean and French Expressions on the same local day: two distinct learned phrases, summed active study time, one streak day and separate review queues.
- [ ] Keep the French pilot private and separately reversible; no public French launch, Echo expansion, or unrelated pack.

## Comments

### December 21 · Prepared, not done

No box is ticked. Boxes 2 and 3 pass only with test tones, and box 1 needs the owner and real audio. Box 4 holds today; it gets ticked once the real pack exists.

**What is in the working tree (uncommitted, on b469abf):**

- **Draft text** (`packs-src/fr/draft.ts`): 29 lines of standard France French in the vous register, 25 to say or show and 4 heard. They cover repair, payment and navigation, with one "Say these first" mini-lesson and one Conversation, "Buy and pay at a shop" (`fr-pay-at-a-shop`). The text is AI-drafted, provisional and unreviewed. fr-FR is a proposed baseline, not a region decision. 23 local ids are the ids of the equivalent Korean Expressions, and the lesson id `greetings` is Korean's first lesson id.
- **Review packet** (`../french-pilot-review.md`, with `../french-pilot-recordings.csv`): the lines with questions for a reviewer, the lesson, the Conversation script, the recording plan, the owner decisions and the sign-off.
- **Generator and gate** (`scripts/french-pack.ts`, ADR 0008):
  - `fr-test` is the test fixture: the draft text with WAV tones, written only into `dist-french-test`.
  - `fr` is the real pack. Today it refuses, and so does `npm run build:packs:french`. It needs 116 real Clips in `packs-src/fr/audio/`, provenance for the exact text read, passing audio checks and an approval in `packs-src/fr/approval.ts` that pins this revision. An approval that claims a native review without naming the reviewer is rejected.
  - Production lists no pack.
- **App support, small:** a pack's pronunciation aid is optional, so French shows its text as one line tagged `fr-FR`. A pack can bring its own Start Here lessons (`PackContent.lessons`, checked by `validatePack`). Korean's display, lessons, storage and offline flow are unchanged, and Echo stays Korean-only.
- **Recording plan** (`npm run french:plan`, dry run): 58 Normal Clips from the existing TTS service and 58 Slow Clips at 0.75×. No French Voice is chosen and there is no generate step yet. No request was sent and no audio was made.

**Verification (desktop Chromium, Playwright Chrome for Testing):**

- `npm test`: 285/285 in 36 files. This includes the new `french.test.ts` (draft, register, scope, shared ids, the lesson, fixture versus real pack, the gate, the recording plan, packet sync, same-day Stats) and new pack-lesson validation tests.
- `npm run build` and `npm run build:packs:french-test`: passed, with the existing >500 kB chunk warning. `npm run build:packs:french` refused as designed and wrote nothing.
- `npm run catalog:check` passed: 342 Expressions, 18 Conversations, 14 withheld. `npm run audio:check` passed: 390 × 2 × 2, 0 missing, 0 orphaned. `npm run french:check`: the draft passed; the real pack is blocked on 116 missing Clips, no provenance and no approval.
- `npm run test:french:browser` passed (and passed in two more runs). It ran offline on a service-worker-controlled page, loopback only. It checked:
  - `dist` contains no French text or pack, and the landing page loads no pack.
  - Install reaches ready only after the checks.
  - Switching Korean → French → Korean works offline.
  - French text is found with or without accents. Both test-tone speeds play. Help is French's own.
  - The lesson passes both checks and schedules nothing.
  - The Guided Conversation shows French Repair and gets its own schedule.
  - Korean hello and French hello each reach Learned through a real review on the same day. Stats show 2 phrases learned, a 1-day streak and added-up Practice time, and are identical in both packs. The review queues are separate.
  - Korean Progress is byte for byte unchanged.
- No Korean regression: `test:packs:browser` (Lab), `landing-browser`, `foundation-offline`, `foundation-browser`, meal, taxi, hotel, pharmacy and help, and `test:train:browser` all passed.

**Blockers, the reasons the ticket stays open:**

1. The owner's decision on the French text: a named native reviewer, or acceptance without native review. Also the region (fr-FR or another).
2. Two French Voices chosen in a voice test, a generate step added and one approved paid run of 58 requests plus retries. A human recording would also do.
3. Someone listens to all 116 Clips. Then the approval is recorded with the revision `npm run french:check` prints.
4. Then the pilot is rerun with the real pack: `npm run build:packs:french`, and the browser check against `fr` instead of `fr-test`.
5. The external release checks have not been done: a physical iPhone in Safari and the installed PWA, VoiceOver, airplane mode and the five-person timing tasks. Nothing was run in an installed Google Chrome.

Nothing was committed, pushed, deployed or sent. No API was called, no audio was generated and no approval was recorded.
