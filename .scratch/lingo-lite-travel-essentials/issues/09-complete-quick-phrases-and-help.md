# 09: Complete Quick Phrases and Help

**What to build:** Use the existing signed-in screens and offline behavior to make the agreed Korean lookup core easy to find, show and play without requiring lessons.

**Blocked by:** 02: Train and Numbers prototype

**Status:** built and verified in desktop Chromium on top of 11214b1 (uncommitted). Still required before release, and not claimed: the physical iPhone check (large text, VoiceOver, normal and slow audio in airplane mode, in portrait Safari and the installed PWA). That check belongs to Ticket 10.

- [x] Expose the approved essentials-first inventory via situation-grouped browse, search, or contextual You may hear; omitted content is not returned as separate hits.
- [x] Aliases, pronunciation aids and grouped results find the right core card; non-core grouped variants stay inside their cluster, and Heard Expressions rank below say/show, with no Show/Echo.
- [x] Search and commonly needed actions are visible promptly; Help is one tap from each app screen, including active lessons and Conversations.
- [ ] Verify real-iPhone large text, VoiceOver and normal/slow audio in airplane mode. No lookup or reference browsing completes a lesson. *(The second sentence is verified in Chromium: no lookup or Help use writes anything to storage. The iPhone part is not done.)*

## Comments

### December 20 · Implementation

- **Core** (`src/catalog/essentials.ts`). It holds the spec's 96 core IDs, minus the six withheld Health and safety IDs. It adds `just-a-moment` and `what-is-this` (reuse candidates in the essentials-first proposal), the four basic pharmacy symptoms accepted in Ticket 08, and the cluster-only variants `for-here` and `take-away`. The core is grouped into nine situations, Basics first: Courtesy, then Get unstuck. Heard lines sit in each situation's `heard` list ("You may hear"). There are 16 pinned Quick Phrases, repair first, and four Help sections with everyday assistance only. A Phrasebook Topic opened from Topics now narrows the core to that Topic. The course and Topics still teach the whole public Catalog.
- **Search** (`src/catalog/search.ts`). It matches the core only, on English, aliases, romanization (hyphens and spaces ignored), Hangul, and case or accents. A looser romanization pass (k/g, eo/o and similar) runs only when nothing matches exactly. Each core phrase or cluster is returned once. Heard matches come last, in a separate "You may hear" list. Search never changes Progress.
- **Clusters.** A new "This one, please" cluster groups `this-one-please`, `this-one` and `give-me-please` (spec: Editorial rules). "For here / To go" is unchanged. No cluster form is ever a hit on its own.
- **Phrasebook** (`src/screens/Phrasebook.tsx`). Search comes first, then the Quick Phrases pins, then situation chips and the grouped results. Heard rows have no Show, Focus, Ignore or Echo. The show card has a "Back to Phrasebook" button.
- **Help** (`src/help/Help.tsx`). `HelpProvider` in `App.tsx` adds one fixed Help button to every signed-in screen. Help opens as a modal dialog over the current screen, so nothing underneath unmounts. Help stops the current Clip, and Watch's Play all stops after its current line. Help shows four sections of everyday cards with a core-only search. It has no emergency, allergy or phone-number content and no progress controls. The modal Start Here full-screen card carries its own Help button.
- **Not changed.** The signed-in shell, navigation, routes, Dexie schema, saving, Stats or streak, and the signed-out landing and board. There is no new Korean text, no audio and no TTS call.

### December 20 · Recovery and fixes (second worker)

The first worker stopped without reporting. I reviewed its uncommitted changes and kept them. Two fixes:

- **The Help dialog lost its accessible name while a card was open.** It was named by `aria-labelledby="help-title"`, but that heading isn't rendered while a show card is open. Screen readers announced an unnamed dialog there, and the browser check timed out. Help is now named with `aria-label="Help"`, and the unit test asserts this.
- **Large text on a narrow phone put the header under Help.** At 320×568 with root font size 200%, the Help label grows to 121 px, but the header kept a fixed 112 px clear, so the badges ran under the button. The clear space now grows with the text: `calc(76px + 2.2rem)` for the app header and `calc(60px + 2.2rem)` for session heads. With large text the header's badges wrap under the brand. Normal-size geometry is unchanged (within 1 px).
- **Pre-existing, out of scope.** At 320 px and 200% text, Home's stats tiles ("0/22 Batches") overflow and the page scrolls sideways (scrollWidth 378). Neither Home nor its CSS changed in this ticket. The browser check now asserts no sideways scroll for the whole page at normal text, and for the header and Help at large text. Fixing the tiles is a separate task.

### December 20 · Verification

All run on the working tree over 11214b1:

- `npm test`: 226/226 passed in 30 files. That includes `src/catalog/essentials.test.ts` (7 tests) and the ported `withheld`, `hotel`, `meal`, `pharmacy` and `taxi` lookup tests, which now use `findPhrases`.
- `npm run build`: passed, with the existing >500 kB chunk warning (app chunk 527.51 kB).
- `npm run catalog:check`: passed. 342 Expressions, 18 Conversations (4 Essentials), 14 withheld Expressions, 1 withheld Conversation (`pharmacy`), 17 listed.
- `npm run audio:check`: passed. 390 Expressions × 2 Voices × 2 speeds, 0 missing, 0 orphaned.
- `npm run test:help:browser`: passed in Playwright's Chrome for Testing 156.0.8078.4, at 390×844 and 320×568, loopback only. The first two runs failed, on the dialog name and then the large-text header; both are fixed above. The checks cover:
  - Phrasebook order: search, then pins (repair first), then situations (Basics first).
  - Core-only search: aliases, Hangul, romanization and the loose spelling; omitted and withheld lines are never found.
  - One grouped result each for "This one, please" and "For here / To go".
  - Heard lines last, listen only, with no Show or Echo.
  - Help one tap from 21 screen states, each restored exactly with storage unchanged by Help: Home; the Phrasebook and its show card; Topics, Stats and Settings; the Echo lab; a Start Here lesson, its full-screen card and its check; Focus; Conversations and a Conversation's page; Watch (Play all stopped); a Guided Conversation mid-turn and mid-Catch, its end and the summary; Learn and Review sessions.
  - Keyboard: Tab reaches Help, focus stays inside it, Escape closes it and focus returns.
  - No departure board in the app.
- I did not run it against the installed Google Chrome (`CHROMIUM=<Chrome path>`): that command needed an approval this session could not grant.
- Regressions, all passed on the same build:
  - `node scripts/foundation-offline.mjs` (1574 cached files, 724 Start Here and Essentials Clips offline) and `node scripts/foundation-browser.mjs`.
  - `node scripts/meal-browser.mjs`, `taxi-browser.mjs`, `hotel-browser.mjs` and `pharmacy-browser.mjs`. The pharmacy check now browses the "Pharmacy and help" situation instead of the removed Topic chip.
  - `npm run test:train:browser` (train and offline shop).
- **Not done, and not claimed.**
  - The physical iPhone check: large text (iOS Dynamic Type), VoiceOver, both speeds in airplane mode, Safari and the installed PWA.
  - The five-participant quick-lookup timing tasks.
  - Any native review.
  - Nothing was committed, pushed or deployed, and Ticket 10 was not started.
