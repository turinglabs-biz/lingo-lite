# Validate for one main user, and claim no more than that shows

Status: accepted (decided by Jakub, 2026-12-29).

The first plan for the learning path asked for unfamiliar testers and a matched comparison of what people remember. Jakub: "Yes this is mainly app for me." Those studies would hold up an app mostly used by one person, and with so few people they couldn't settle the question anyway.

| Check | Blocks |
| --- | --- |
| Automated tests, and browser scenarios in Chromium and Playwright WebKit | The ticket they belong to |
| Jakub's rehearsal on an iPhone, in Safari and installed, of the exact release candidate with made-up data | The release. It can't be waived, and any later change to the app repeats it. |
| Watching one to three willing people | Nothing |
| A look back about eight weeks after launch | Nothing |

## What this can't show

- That people learn as much as, or more than, with the old app. Tests check the rules, and simulations check the workload.
- That Lessons take 2–4 minutes, or that a phrase is found within ten seconds, until Jakub has timed them.
- That Playwright WebKit behaves like Safari or an installed app on an iPhone.
- That the live server serves the tested files. After a release, Jakub opens the notice and checks that reference works before accepting it.

## Consequences

Release notes and app text make no claim about better learning. If the app gets more users, revisit this decision before relying on it.
