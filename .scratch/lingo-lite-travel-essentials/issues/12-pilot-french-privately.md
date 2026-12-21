# 12: Pilot French privately

**What to build:** Privately test real French repair, payment and navigation content beside Korean with one foundation mini-lesson and one short Conversation.

**Blocked by:** 10: Verify and release Korean, 11: Switch packs without splitting Stats

**Status:** deferred (owner decision, December 21: defer French, finish Korean first)

- [ ] Get native-reviewed French wording, register and normal/slow audio for the approved pilot region and three target situations; no assumed regional or public rollout commitment.
- [ ] Install, switch to, and use the French pilot offline; verify its one lesson and one Conversation while Korean stays available.
- [ ] Learn equivalent Korean and French Expressions on the same local day: two distinct learned phrases, summed active study time, one streak day and separate review queues.
- [ ] Keep the French pilot private and separately reversible; no public French launch, Echo expansion, or unrelated pack.

## Comments

### December 21 · Deferred

- **Owner decision (Jakub, December 21).** Defer French and finish Korean first. No region, Voice, reviewer or text approval was made. None is implied.
- **Checkpoint kept in history.** The prepared, desktop-verified French work is commit `d90b497` ("Prepare private French pilot with reviewed-build audio gate"). It contains the draft text, the review packet, the generator and its gate, ADR 0008 and the browser check. Its ticket text holds that run's verification and the five blockers. A history-preserving reversal returns the code to exactly `b469abf` (Ticket 11). Nothing French ships, builds or is generated.
- **To resume.** Revert the reversal commit, or cherry-pick `d90b497` onto the then-current branch. Then start at blocker 1 of that checkpoint: the owner decides on the French text (a named native reviewer, or acceptance without one) and the region.
- No box is ticked. No audio, API call or approval was made.
