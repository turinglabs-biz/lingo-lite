# Publish AI-drafted Start Here Korean and AI TTS without native review

Status: accepted (2026-12-20). The project owner decided this for Ticket 04. It is not a review.

No native Korean speaker is available. The owner decided to publish the 48 new Start Here lines (numbers, weekdays, the Saturday opening reply, months and the July booking lines in `catalog/foundation-drafts.ts`) as AI-drafted Korean, voiced by the existing AI TTS Voices (`minimax/speech-2.8-turbo` via OpenRouter, `Korean_CalmLady` and `Korean_CalmGentleman`). Slow Clips are derived at 0.75× as usual. Nobody has checked the Hangul, Romanization or audio by ear.

- **Recorded as a decision, not a review.** `decision` in `scripts/foundation-review.ts` records the owner, the date, `nativeReview: 'none'`, `AI-drafted` text and `AI TTS` audio. Nothing names a reviewer or says the content is approved, and the gate rejects a record that claims a native review.
- **Publication integrity stays separate.** The lessons publish only when all 192 Clips are present, match `catalog/foundation-audio-provenance.json` (model, Voice, exact input text, tempo, SHA-256) and pass the automated audio checks, and the `publication` revision pins the exact course text and Clips. Any later change to text or audio withdraws the lessons until the revision is recorded again.
- **Explicit provenance.** Each Clip's provenance records the AI model and Voice and the text sent. The service receives only the line's Hangul with the model, the Voice and the format.
- **Automated checks only.** The checks cover format, length, silence, clipping and the Slow/Normal ratio, plus language rules applied by an AI (plain Hangul only, Sino-Korean versus native numbers, Romanization per ADR 0001). They cannot detect a wrong reading or an unnatural phrase.
- **Scope.** The decision covers these 48 Start Here lines only. Safety-critical content, such as pharmacy, allergy, emergency and Help (Tickets 08 and 09), needs its own conservative fact check and decision. Catalog Clips and `catalog/audio-manifest.json` are unchanged.

Consequences: a mispronounced or unnatural line can reach learners. If a native speaker becomes available, review these lines first and record that review as a new decision rather than editing this one.
