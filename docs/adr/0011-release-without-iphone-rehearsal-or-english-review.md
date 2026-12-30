# Release without the iPhone rehearsal or the English copy review

Status: accepted (decided by Jakub, 2026-12-30, 08:55 CET). It amends ADR 0010 for the relaunch release only (v2.0.0).

ADR 0010 made Jakub's iPhone rehearsal of the exact release candidate a gate that couldn't be waived. The release checklist also asked Jakub to read the English lesson scenes, or waive that. Jakub was warned that the clean start is irreversible and that an incompatible rollback remains possible, and replied: **"Skip both; release after automated checks"**.

**Waived, not performed and not passed:**
- The rehearsal on a physical iPhone, in Safari and as an installed app.
- Jakub's review of the English copy.

**Not waived:** the automated safety checks. The release still waits for them. When this was decided, the new production builds and CI were still being verified.

## What stays unknown at release

- Whether the relaunch, its fence against old writers, Reset and recovery work in iPhone Safari and the installed app. The spec asked for the fence to be proved there before release. Only desktop Chromium and Playwright WebKit can stand in, and Playwright WebKit is not Safari.
- How iPhone storage behaves with a large history, and how offline use, audio, background return, VoiceOver, large text and reduced motion behave there.
- Whether Lessons take 2–4 minutes, or a phrase is found within ten seconds.
- Whether the English reads well.

## Consequences

- A device-only fault could first show on a real device, after the learner has accepted the deletion. The old history can't be brought back then.
- The rollback risk accepted in ADR 0009 is unchanged. The way back is still a newer, compatible release.
- ADR 0010 stands otherwise. Release notes and app text must not claim that the app was tested on an iPhone.
