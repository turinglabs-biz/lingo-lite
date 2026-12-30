# R06: Switch languages from the header

**Spec:** [Sequential Plan R06](../spec.md#sequential-plan), M05, M08

**What to build:** The language's flag and name on Home and in lessons, one tap from a picker. Each language keeps its own path, attempt and reviews. A language that can't open says so under its own name.

**Blocked by:** R05 (done)

**Status:** done in the private preview, 2026-12-29. [Evidence](../evidence/R06-R08/README.md)

**Choices made here**

- A download only makes a language ready. Switching is always its own tap, so a download that finishes late can't change the language.
- Switching first saves the open attempt's place. If that fails, nothing changes and the picker says so.
- When the chosen language's files are gone, the preview shows "{name} can’t open", with Retry and any language that does work. It never falls back to Korean by itself. The default build keeps its old fallback.
- In the preview the header picker replaces the Language section in Settings.
- A language without recordings always uses written questions, and shows no Play or "Turn Quiet off".
- Phrases open in another tab cost a waiting question only in the same language.
- Two private test packs, Lab and Mock, share phrase ids with Korean and have their own lessons. Mock has no sound. Neither is in the default build.

**Acceptance criteria** ("Browser" is `npm run test:loop:browser`, Chromium and Playwright WebKit)

- [x] Three languages with clashing phrase ids keep separate attempts, paths and phrases, switched from inside a lesson. *Browser: `threeLanguages`*
- [x] Leaving a download, or cutting it off, never changes the language. Retry finishes it. *Browser: `languageDownloads`; unit*
- [x] A place that can't be saved stops the switch. *Browser: `languageDownloads`*
- [x] Offline with a file missing, the language keeps its name and stays chosen until repair or an explicit switch, and saved data is unchanged. *Browser: `missingFiles`*
- [x] Quiet follows to another language and back, and the paused Korean lesson is exactly as it was. *Browser: `quietTwoPacks`*
- [x] The header fits at 320 px and, on a 390 px screen, at 200% text. *Browser: `keyboardLargeText`*
- [x] The default build has none of it. *Browser: `flagOff`*

**Known limits**

- At 200% text the language button gets its own row, so the page moves slightly when the button loads.
- `missingFiles` repairs by switching. A repair by download is covered by `languageDownloads` and units, not from the recovery screen itself.

**Needs a real device (R03, R14):** storage eviction on an iPhone, and VoiceOver in the picker.
