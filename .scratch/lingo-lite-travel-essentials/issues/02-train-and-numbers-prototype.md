# 02: Train and Numbers prototype

**What to build:** On a private Korean preview, go from the departures board to a usable train or exit phrase, then practice the exchange and try the dedicated counting lesson.

**Blocked by:** 01: Approve the Korean content cut

**Status:** done

Jakub accepted the prototype as sufficient to proceed to Ticket 03. He waived the physical-device gate for this transition only. Tickets 09 and 10 retain the outstanding lookup, device and release checks below.

- [x] The three landing rows use independent character reels with distance-based stops, fixed Listen/Slow, and a static reduced-motion presentation; the landing does not download a pack.
- [ ] On an iPhone, a learner with zero completed lessons can find, show, and play a train or exit Expression at both speeds after installation, in airplane mode.
- [x] Exercise the short guided train exchange, Listen/Reply practice and Repair in Chrome using existing source recordings.
- [x] Numbers is reachable directly, teaches actual counting with audio and short checks, and does not gate lookup. Opening it or playing the Conversation does not complete skipped greetings.
- [x] Publish the private, owner-only preview.
- [ ] Record physical iPhone findings for release (09/10).

## Comments

**Scope clarification (December 19):** The completed Train slice remains a historical test artifact. Its board, shell and scoped offline cache are not production architecture. The production board belongs only on the signed-out landing page and leads with general phrases. The signed-in app retains its existing navigation, layout, saving and offline flow.

### December 19 · Prototype

- The opt-in `npm run build:train` writes only to ignored `.cache/train-preview/`. The artifact expects `/train-preview/` with that trailing slash. The private preview was published with owner-only access. The default build has no preview entry. The URL itself provides no access control.
- The board uses the Catalog English, Romanization and Hangul for `which-line`, `which-exit` and `thank-you`. Entering Train phrases starts the scoped offline save. The installed start URL opens lookup. There are ten say/show results. The sample uses only existing source recordings with no device speech fallback.
- The guided exchange adapts the station question, directions and Catch from `asking-the-way`, then closes with thanks. The historical numbered exit Line is outside the approved cut. The directions are listen-only. Repair plays the learner's request, then repeats the Line, slows it down or shows its text. Only the two Replies and Catch count toward the displayed score.
- Numbers samples Sino-Korean 1–5 from `sino-1` through `sino-5`. Source text and audio manifest entries were checked. Native review and listening QA remain open. The full sequence, especially 11–20, tens, composition, counters and native Korean contexts, remains outside this sample. Only passing both checks marks Numbers for this session. Reloading clears the marker. No app Progress, skipped lessons or schedules are written.

### Verification

- Ticket 02 passed 145 tests, both builds (`npm run build` and `npm run build:train`), `npm run catalog:check` and `npm run audio:check`. The default output contained only the app and welcome HTML entries and no preview bundles.
- `npm run test:train` passed. The built worker served offline navigation and 71 cached files in a simulated worker environment, including byte-for-byte checks and partial responses for all 64 MP3s. The PWA build reported a deprecated inlineDynamicImports option.
- `npm run test:train:browser` passed on the Mac with the pinned Playwright dependency and local Chrome, using a fresh 390×844 browser context. Requests are intercepted from the artifact with the service worker blocked for this UI run; the separate worker simulation covers offline caching. For a fresh machine, run `npx playwright install chromium` or set `CHROMIUM` to an installed executable.

Real Chrome at 390×844 verified the one-second default for the departures board. Physical iPhone, Safari, installed PWA and VoiceOver behavior remain unverified. Native review remains open.

### Release checks carried to 09/10

1. On a private preview, check the board on a fresh visit, including independent stops, stationary playback controls, reduced motion and VoiceOver. Confirm no pack, Echo or audio requests before interaction. Check both Clip speeds and the audio failure and retry paths.
2. On a physical iPhone, test portrait Safari and Add to Home Screen. With zero completed lessons, time an unfamiliar user's search for a station and an exit. Check handover text, large text, focus order and fixed controls. Record the device, iOS version, timings and findings here.
3. Open the installed app online, wait for “Saved for offline use”, then quit and relaunch in airplane mode. Play both speeds on each card. Complete Train practice with all three Repairs, including a miss and an interrupted request. Count along, leave after one check, retry and pass both checks. Confirm lookup stays available and earlier lessons remain unchanged.
