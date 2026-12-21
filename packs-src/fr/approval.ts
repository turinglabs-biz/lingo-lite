// Ticket 12: the owner's approval of the French pilot. There is none yet, so no real French pack can be built.
//
// What it must say, once the owner decides (see .scratch/lingo-lite-travel-essentials/french-pilot-review.md):
// - who decided and when, and the region and register the text is for;
// - how the text was checked: by a named native reviewer, or accepted by the owner without one (as for Korean
//   Start Here, ADR 0006). A record can never claim a native review without naming the reviewer;
// - how the audio was made (AI TTS or a human recording) and that someone listened to every Clip at both speeds;
// - the revision: `node scripts/french-pack.ts --check` prints it once every Clip is in place, and it pins the exact
//   text and Clips approved. Any later change to either withdraws the approval until it is recorded again.
//
// Nothing in this repository fills it in automatically. The app never reads it; only the private French build does.

export type FrenchApproval = {
  owner: string
  /** YYYY-MM-DD */
  date: string
  region: string
  register: 'vous'
  text: { review: 'native'; reviewer: string } | { review: 'owner-accepted-without-native-review' }
  audio: { source: 'AI TTS' | 'human recording'; listenedBy: string }
  revision: string
}

export const approval: FrenchApproval | undefined = undefined
