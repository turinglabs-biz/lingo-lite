# R01C: Map the first lesson and core coverage

**Spec:** [Sequential Plan R01](../spec.md#sequential-plan), "Worked first lesson", "Retest availability", M03, M12

**What to build:** A checked map from published teaching (Hello / Could you help me, please? / Thank you) to one primary form and two equivalent retests, each with sound and silent, plus a coverage table for the remaining travel outcomes.

**Blocked by:** R01B

**Status:** done

**Evidence:** [evidence/R01C](../evidence/R01C/README.md)

**Model:** Opus

**Scoped override:** None. The map is data and is not imported by the app in this ticket.

**Acceptance criteria**

- [x] All six form-and-mode combinations have eight scored checks, two of each kind (recognition, listening or its silent equivalent, active recall, use in context), and cover every skill.
- [x] Each check has one correct option and a scene distinct from the other forms. No Heard, withheld or shared-Illustration distractor. No answer leaks into the next item or an accessibility label.
- [x] Published Clips match the manifest in both Voices and both speeds. No new Korean or audio.
- [x] The coverage table lists existing content, gaps, access routes and dependencies for the other outcomes.
- [x] Equal difficulty is recorded as unproven until people have tried the forms.

## Comments

- 2026-12-28: Jakub approved starting this only after R01A passes. No commit, push or deploy.
- 2026-12-28: Done as data and tests in `catalog/path/`, not imported by the app. The English scenes are new copy awaiting Jakub's approval. Six content conflicts for later slices are listed in the evidence; the spec is unchanged. R02 is only [proposed](../proposals/R02.md).
