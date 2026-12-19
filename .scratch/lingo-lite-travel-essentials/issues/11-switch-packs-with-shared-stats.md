# 11: Switch packs without splitting Stats

**What to build:** Use a controlled second pack to prove language-specific learning and a single language-agnostic Stats view before real French content is introduced.

**Blocked by:** 02: Train and Numbers prototype

**Status:** ready-for-agent

- [ ] Use distinct recordings and overlapping local IDs to prove that phrase text/audio, mastery, reviews and Conversation state do not leak across packs.
- [ ] Count a distinct Expression once on first Learned in its language. A mixed-language day counts as one streak day, and active study time adds across sessions. Switching never filters or resets shared Stats.
- [ ] Prove pack download readiness, interruption/retry and offline switching for installed packs, without regressing Korean or silently loading a pack from the landing page.
- [ ] Do not require legacy data migration or publicly expose the test pack.
