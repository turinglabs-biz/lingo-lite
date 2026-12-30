# Delete the old learning history once and move to new, fenced databases

Status: accepted (approved by Jakub, 2026-12-28 to 2026-12-29). On 2026-12-30 Jakub chose to release it without a rollback safeguard. It ships in v2.0.0, and is tested on disposable data only. It amends ADRs 0005 and 0007.

The new path (ADR 0008) counts and schedules differently, and Jakub chose a clean start over carrying old results into it. An old copy of the app can also stay open or cached for a long time and write to the database it knows. Dexie 4.4.6 can even recreate stores that were deleted.

**The relaunch.** On the first start, a device with an earlier app shows a notice. Nothing is deleted until the learner accepts it. The learner can open reference first.
- **Deleted, in every language:** reviews, answers, sessions, Conversations, Stars, Start Here progress and Ignored marks. XP, Streak and totals go with them, because they were worked out from those.
- **Kept:** Settings, Focus, the chosen language, downloads and Echo.
- **Someone new** never sees the notice.

**New databases.** Korean's manual activities, Settings and Focus move from `lingo-lite` to `lingo-lite-manual`, and other packs to `lingo-lite-manual.pack.<id>`. The path uses `lingo-lite-loop.<id>` for each language, and `lingo-lite-loop` for what languages share. One database per pack, chosen at start-up, still holds (ADR 0007).

**The fence.** Every old database is emptied and set to version 1,000,000. Old code can't open it, so it can't write or bring anything back. A journal, `lingo-lite-r12-transition`, records each step. An interrupted relaunch carries on where it stopped, without a network. Study stays closed until every fence is checked.

**Reset Progress** clears the new databases in every language, Focus included, and keeps Settings and downloads. It is recorded before anything is cleared and finishes after a restart. A tab opened before it can't write its old progress back.

**Ignore is gone.** The Catalog now holds only essential phrases, so there is little left to ignore. Ignored Expressions come back at the relaunch.

## Considered options

- **Keep using the old history.** An earlier plan did this. Jakub replaced it with the one-time deletion.
- **Only raise the database version.** Tested: an old shell could still write an answer.
- **Only delete the stores.** Tested: the old shell created them again and wrote.
- **Keep a backup of the deleted history.** Rejected. The notice says the deletion is permanent.

## Going back

| When | What is safe |
| --- | --- |
| Before a device accepts the notice | The release can be withdrawn. That device's history is untouched. |
| After any deletion on a device | Its old history can't be recovered, even if the relaunch hadn't finished. |
| After the release | Only the recovery build or a newer compatible build. Never v1.0.0 or anything older: it can't open the fenced databases. |

The recovery build is read-only. It pauses study and leaves reference working. It does this on every device, including ones that never accepted the notice, whose history it leaves alone.

**Nothing enforces the last row.** The deployment system can still put v1.0.0 back: by itself, if a new version fails its health check, or by hand. Jakub accepted this risk on 2026-12-30 ("proceed with release no need for rollback"), so no safeguard was added.
- A device that has accepted the notice then can't open its progress in the old app. Its old history is gone either way.
- What it learned since the relaunch stays on it under the new names, where old code never looks. It works again once a compatible version is live.
- The way back is forward: a fix, or the recovery build, merged as a newer release. It still has to pass CI and deploy, so it isn't instant ([steps](../../.scratch/learning-loop-gamification/issues/R14-decide-release-readiness.md#rollback-risk-accepted)).

## Consequences

- Anything that spans languages must read the new databases. A new store must be added to the reset list and the migration list, or Reset would miss it.
- `lingo-lite` and the other old names can never be used again.
- Storage steps give up after 3 seconds and offer a retry. A large history on a slow phone hasn't been tested yet.
- The desktop tests used Chromium and Playwright WebKit. Safari on an iPhone and the installed app are still to be checked (ADR 0010).
