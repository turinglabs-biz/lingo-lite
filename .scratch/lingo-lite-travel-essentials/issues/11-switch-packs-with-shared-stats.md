# 11: Switch packs without splitting Stats

**What to build:** Use a controlled second pack to prove language-specific learning and a single language-agnostic Stats view before real French content is introduced.

**Blocked by:** 02: Train and Numbers prototype

**Status:** built and verified in desktop Chromium on top of 50fa998 (uncommitted). Not claimed: the physical iPhone check, a run in the installed Google Chrome, any native app or native review, and the five-person timing tasks.

- [x] Use distinct recordings and overlapping local IDs to prove that phrase text/audio, mastery, reviews and Conversation state do not leak across packs.
- [x] Count a distinct Expression once on first Learned in its language. A mixed-language day counts as one streak day, and active study time adds across sessions. Switching never filters or resets shared Stats.
- [x] Prove pack download readiness, interruption/retry and offline switching for installed packs, without regressing Korean or silently loading a pack from the landing page.
- [x] Do not require legacy data migration or publicly expose the test pack.

## Comments

### December 21 · Review of 50fa998

The scope matched the ticket: there was no Ticket 12 work, no migration, and the Lab pack was not public. Three gaps remained in the shared totals:

- **Home's Learned tile counted only the active pack.** It showed the pack's Expressions that are Learned right now, so the number changed on every switch. It now shows the shared Phrases learned: every language, each Expression counted once on its first Learned. Reviews due and Batches are still the active pack's own.
- **The header flashed the active pack's numbers.** The app opened before the shared read finished, so the Streak and XP fell back to the active pack's values first. Now the app waits for both reads. With Korean as the only pack, no other database is read. The browser check caught the old behaviour: with the fallback put back, it failed on `123 XP` → `238 XP`.
- **Which packs Stats read depended on the install record.** The list came from install states in localStorage. If that record was lost, the pack's stored learning dropped out of Stats. Now Stats read Korean and every offered pack whatever its install state (`statsPacks`). A failed download or a lost cache never deleted Progress, then or now.
- Per-Topic mastery stays the active pack's own. With a second pack offered, its Stats heading reads "<Pack> Expressions". Production, with Korean as the only pack, keeps the plain "Expressions" heading and has no footnote.

### December 21 · Verification

All run on the working tree over 50fa998:

- `npm test`: 265/265 passed in 35 files. New tests: `statsPacks` (install state plays no part), and Home's Learned tile showing the shared count beside the pack's own reviews due.
- `npm run build` and `npm run build:packs`: both passed, with the existing >500 kB chunk warning.
- `npm run catalog:check`: passed. 342 Expressions, 18 Conversations, 14 withheld Expressions, 1 withheld Conversation.
- `npm run audio:check`: passed. 390 × 2 Voices × 2 speeds, 0 missing, 0 orphaned.
- `node scripts/packs-browser.mjs`: passed on a page controlled by the service worker, loopback only. New checks:
  - Home Learned reads 3 in both packs.
  - Home and the header never showed a value from one pack alone. A MutationObserver records every value shown.
  - After the Lab files are evicted, after an offline retry fails and after the install record is removed, Home and Stats show the same totals, and both databases are unchanged.
  - Final Stats: 3 phrases learned, 7 answers, 7 min, a 2-day streak and 38 XP.
- The same browser build also passed `landing-browser.mjs`, `foundation-offline.mjs`, `foundation-browser.mjs`, the meal, taxi, hotel, pharmacy and help browser checks, and `npm run test:train:browser`. In the pharmacy check, the withheld card now carries `learnedAt`, so the check still proves withheld Learned isn't counted under the lifetime count.
- **Not done, and not claimed.**
  - Runs with `CHROMIUM=/Applications/Google Chrome.app/…`: the command needed an approval this session could not grant. Every browser check above ran in Playwright's Chrome for Testing 156.0.8078.4.
  - The physical iPhone check (Safari, the installed PWA, VoiceOver, airplane mode), any native app, and the five-person timing tasks.
  - Nothing was committed, pushed or deployed, and Ticket 12 was not started.
