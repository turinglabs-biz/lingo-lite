# R12. Validate the launch transition

Status: in-progress

[Spec: Sequential Plan R12](../spec.md#sequential-plan), M13, M18. Follows R11. Evidence: [R12A](../evidence/R12A/README.md), [M13](../evidence/R12/README.md), [reset and relaunch build](../evidence/R12B/README.md). Decision: [ADR 0009](../../../docs/adr/0009-one-time-relaunch-and-new-databases.md).

It overrides ADR 0007's database names, and the parts of ADR 0005 and older tickets that mention Ignore.

## Rules

- Everything here runs on disposable data. No real reset, release or change to the live app.
- The ordinary build has no relaunch. The fixture build needs the test's token. The relaunch build (`LINGO_RELAUNCH=1`) needs a private address.
- The notice uses the spec's approved words. Nothing is deleted before the learner accepts.
- Someone new gets the landing page. Someone who accepted the notice or reset gets a fresh Home.

## Checks

- [x] M13: the one-time relaunch survives a kill at 19 points, seven old builds can't write afterwards, and recovery changes nothing. *Fixture, Chromium and Playwright WebKit*
- [x] M18: manual reset, three runs per engine, with kills before, during and after clearing. *Fixture, both engines*
- [x] Landing page, notice, fresh Home after either deletion, and read-only recovery. *Fixture, both engines*
- [x] The first private relaunch build passed every `--frozen` suite in both engines. That was **before** the summary fix in [R13](R13-record-the-decisions.md#found-while-writing). *[Base](../evidence/R12B/frozen-root-base.log), [reset](../evidence/R12B/frozen-root-reset.log), [recovery](../evidence/R12B/frozen-root-recovery.log), [crash Chromium](../evidence/R12B/frozen-crash-chromium.log), [crash WebKit](../evidence/R12B/frozen-crash-webkit.log), [old-app Chromium](../evidence/R12B/frozen-root-historical-chromium.log), [old-app WebKit](../evidence/R12B/frozen-historical-webkit.log)*
- [x] The rebuilt private relaunch files pass their browser checks 14 of 14, including refusing the live address. *[Log](../evidence/R12B/postfix-relaunch-browser.log)*
- [x] Every `--frozen` suite on the rebuilt files passed in both engines. *[Final results](../evidence/R12B/README.md#final-private-candidate-results-2026-12-30)*
- [x] `test:default:browser` passed 9 of 9 after the fix. *[Log](../evidence/R12B/postfix-default.log)*
- [x] Lesson scenarios after the fix: preview 112 of 112, relaunch 106 of 106. The preview run came before two later test edits; the fixed two-tab scenario was rerun on its own. *[Details](../evidence/R12B/README.md#final-private-candidate-results-2026-12-30)*
- [ ] Real iPhone, in Safari and installed. Playwright WebKit is not Safari. Tracked in [R14](R14-decide-release-readiness.md#2-rehearse-on-the-iphone).
- [ ] The same suites on the frozen release files ([R14 step 1](R14-decide-release-readiness.md#1-freeze-the-candidate)).

## Left to do

- [x] Delete Ignore's code, in the same change that turns the relaunch on by default. *30 Dec: unit tests and the build pass; the browser suites have not run on it yet (R14).*

## Commands

These built the private candidate, before the relaunch became the ordinary build. The `build:relaunch*` scripts no longer exist; the current commands are in [R14](R14-decide-release-readiness.md#commands).

```sh
npm run build:relaunch
npm run build:relaunch:packs
npm run build:relaunch:recovery
npm run test:relaunch:browser
node scripts/r12-fixture-browser.mjs --frozen chromium
node scripts/r12-fixture-browser.mjs --reset --frozen chromium --runs=3
node scripts/r12-fixture-browser.mjs --crash --frozen chromium
node scripts/r12-fixture-browser.mjs --recovery --frozen chromium
node scripts/r12-fixture-browser.mjs --historical --frozen chromium
```

Repeat the last five with `webkit`. The two engines can run at the same time.
