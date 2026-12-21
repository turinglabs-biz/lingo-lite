# French pilot: a real pack only from approved real audio; tones only in a test fixture

Status: accepted (2026-12-21, Ticket 12). Nothing in it is a French content approval.

The French pilot's text (`packs-src/fr/draft.ts`) is a provisional AI draft for standard France French in the vous register. Nobody has reviewed it, and France French is a proposed baseline, not a settled region. Two packs come from the same text (`scripts/french-pack.ts`):

- **`fr-test`, the test fixture.** The draft text with generated tones instead of speech. It is written only into the local browser-test build (`dist-french-test`), and its name says "test tones". It proves install, offline switching, the mini-lesson, the Conversation and shared Stats without pretending any French audio exists.
- **`fr`, the real pack.** It is written, and a private build may list it (`LINGO_PRIVATE_PACKS=fr`), only when every Clip is under `packs-src/fr/audio/` with provenance for the exact text read, the Clips pass the audio checks, and `packs-src/fr/approval.ts` records the owner's decision pinning that revision of text and Clips. Until then the build fails, names every blocker, and writes nothing.

- **Why the gate sits in the build.** Production lists no pack. The only way a French pack reaches anyone is a private build, so refusing there means nobody can be handed unapproved or fake French.
- **Honest approval.** The approval says how the text was checked: by a named native reviewer, or accepted by the owner without one (as ADR 0006 did for Korean Start Here). A record that claims a native review without naming the reviewer is rejected. Changing a line or a Clip withdraws the approval until it is recorded again.
- **App changes kept small.** A pack Expression's pronunciation aid is optional: French shows its text as the one line, tagged `fr-FR`. A pack may bring its own Start Here lessons (`PackContent.lessons`), shown on the existing lesson screen. Korean's lessons, display, storage and offline flow are unchanged. Echo stays Korean-only.

Consequences: the French pilot cannot be used by anyone until real audio exists and the owner approves it. Removing it means deleting `packs-src/fr/`, `scripts/french-pack.ts`, `scripts/french-browser.mjs` and the `fr`/`fr-test` entries in `scripts/private-packs.ts`. The generic lesson and display support can stay, since no Korean surface uses it.
