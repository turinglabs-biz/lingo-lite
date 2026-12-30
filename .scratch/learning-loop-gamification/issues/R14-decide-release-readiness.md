# R14. Decide release readiness

Status: open

[Spec: Sequential Plan R14](../spec.md#sequential-plan), M04, M14–M18, [validation gate](../spec.md#validation-gate-o9). Follows R13. Decisions: ADRs [0009](../../../docs/adr/0009-one-time-relaunch-and-new-databases.md) and [0010](../../../docs/adr/0010-single-user-validation-gate.md), amended for this release by [0011](../../../docs/adr/0011-release-without-iphone-rehearsal-or-english-review.md).

Links to `evidence/` work only on the machine that ran the tests: the logs name its folders, so they aren't published.

## Where this stands, 30 Dec

**The release is approved on condition that the automated checks pass. It is not frozen and not yet ready: new production builds and CI are still being verified.** `npm run build` now makes the relaunch, with no private-address check and no Ignore.

| | State |
| --- | --- |
| Types, build, 719 of 719 unit tests | Passed on the current source |
| `catalog:check`, `audio:check`, shipped Clips identical to the source Clips | Passed |
| No test, preview, Lab, Mock or Ignore text in `dist` | Checked |
| `Dockerfile`, `.dockerignore`, `nginx.conf`, release helper, lockfile | Unchanged |
| The nine rewritten browser suites | **Running**; no result recorded yet |
| The other browser suites on this source | No result recorded yet |
| Commit, two identical clean builds, server image, recovery and test-pack builds, CI | **No result recorded yet** |
| Real iPhone, English review | **Waived, not performed** ([decision](#waiver-30-dec)) |

The earlier private candidate passed all its checks, but it is a different build. Its results don't count for the release.

## Your checklist, in order

- [x] **Go ahead with the release**, with no rollback safeguard: "proceed with release no need for rollback", 30 Dec. [What that accepts](#rollback-risk-accepted).
- [x] **Decide on the English review and the iPhone test**: both waived. [What was decided](#waiver-30-dec).
- [ ] **Push and merge**, once step 1 has passed. Pushing makes the branch public. Merging to `main` releases it; there is no later approval step.

### Waiver, 30 Dec

**Decided by Jakub, 2026-12-30, 08:55 CET: "Skip both; release after automated checks."** This replied to the warning about the irreversible clean start and the existing risk of an incompatible rollback.

- **Waived:** the test on a physical iPhone, in Safari and as an installed app, and the English copy review. Neither was performed, and neither counts as passed.
- **Not waived:** the automated safety checks in step 1 and CI.
- **Recorded in:** [ADR 0011](../../../docs/adr/0011-release-without-iphone-rehearsal-or-english-review.md), which also lists what stays unknown. It covers this release only.

## The earlier private candidate

For reference only. Built from the uncommitted tree on base `39b17ba`, so only these hashes identify it. Don't rebuild these folders. From the [14 of 14 run](../evidence/R12B/postfix-relaunch-browser.log), after the summary fix. The [earlier files](../evidence/R12B/relaunch-browser.log) are replaced; only their recovery build is unchanged. The `--frozen` suites passed on these files: [base](../evidence/R12B/postfix-frozen-base.log), [crash](../evidence/R12B/postfix-frozen-crash.log), [recovery](../evidence/R12B/postfix-frozen-recovery.log), [old app](../evidence/R12B/postfix-frozen-historical.log) and [reset](../evidence/R12B/postfix-frozen-reset.log).

| Folder | `index.html` SHA-256 | `sw.js` SHA-256 |
| --- | --- | --- |
| `.cache/relaunch-dist` (Korean) | `99355dc34d7d3a12c1fd57bea1b1b1e6a32a9a5b7c0c9ef12dd615c16340a0c7` | `20bf0a2234a8adb8e269725d1733676820ec8b834196785bfe358921106f7fee` |
| `.cache/relaunch-packs-dist` (test packs) | `a6d6c7ee501c7519aee2d121cbf916b7ebefbdab9b68c6250c50e71a5af2c4e8` | `426d11f0f4584eb32f4fc2cec92b6382cc61a89afbf41f3abed3312c4a870f35` |
| `.cache/relaunch-recovery-dist` (recovery) | `b3bdf38f8811878f2a418f012f14362638cf5a2a80647d76ca6f6522bdb8d2f5` | `b766d0ebddde83fc02c205f6eafca2f7752aa2b9245de147857197606579c890` |

Its lesson scenarios: what differs, what is left out and the commands are in [the scenario note](../evidence/R14/relaunch-scenarios.md). **[106 of 106 passed](../evidence/R14/relaunch-full-after-overlap.log) on 30 Dec**, on the hashes above. Two earlier failures, `freshAddress` and `adaptiveContinue`, were mistakes in the test and are explained in the note. The release files still need their own run in step 1.

## 1. Freeze the candidate

- [x] Relaunch on by default, private-address check removed, Ignore's code deleted.
- [x] Suites moved to the release build, and CI updated ([what covers what](#what-the-rewritten-suites-cover)).
- [ ] Try the nine rewritten suites once and fix them **before** freezing. Their first run is in progress on 30 Dec.
- [ ] Commit locally as `feat!: …`. The planned earlier commit with the relaunch off was never made, because committing wasn't allowed in that session. So there is one commit, and the private candidate's exact source isn't kept.
- [ ] Make two clean builds from the commit and check they are identical. Build the server image and compare its files.
- [ ] Make the test-pack and recovery builds from the same commit. Record the hashes below.
- [ ] Run every [command](#commands) once on those files.

| Build | Commit | `index.html` SHA-256 | `sw.js` SHA-256 |
| --- | --- | --- | --- |
| Release | | | |
| With test packs | | | |
| Recovery | | | |

After this, any change to the app means a new freeze and new automated checks. Changes to documents or tests alone don't, if the hashes still match.

### `34ad8b2` is no longer the candidate

Its lesson run passed 104 of 106 on 30 Dec. The two failures had different causes:

| Failure | Cause | Fix |
| --- | --- | --- |
| WebKit `startHereOffline`: no lesson database | The test. Home shows its title before its storage is open, and `enter()` waited only for the title. | `enter()` also waits for the path list. `homeBeforeStorage` holds the database back to prove it. |
| Chromium `coreEarly`: the page was replaced | **An app bug, most likely.** On a first install, a page opened while the offline worker was still installing could reload itself once. Saved steps survived; an unchecked answer was lost. | `src/cutover/worker.ts` reloads only if the new worker serves another build. |

- The reload was proved on the frozen files in both engines (`firstInstallKeepsPage`). The original log doesn't say why its page was replaced, and 12 repeats on the same files all passed. So this is the likely cause of that failure, not a proven one.
- A page on older code still reloads into an update (`updateReloadsPage`, `lateClaimReloadsPage`). Reset checks, fences and how the worker takes over are unchanged.
- **Passed on the fixed, uncommitted source:** the relaunch checks 20 of 20, the failed scenarios and their neighbours 12 of 12, `coreEarly` 8 of 8 more, and 5 new unit tests.
- **Still needed:** the full unit tests, a commit, and every check in this step on the new files. The full lesson run now has 108 scenarios and the relaunch checks 20.

### Commands

From the repository root. If a suite shows a bug in the app, stop and report it. Don't loosen a check.

**1. Build and try the rewritten suites.** The three builds use separate folders, so they can run at the same time.

```sh
npm run build
npm run build:packs
npm run build:recovery
LINGO_BROWSER_BUILT=1 npm run test:default:browser      # 9 suites, about 4 min
```

**2. Commit, locally only.** Read the list of files before committing. No log, screenshot or personal path belongs in it.

```sh
git add -A
git status --short
git diff --cached --check
git commit -m "feat!: relaunch as short lessons with a one-time clean start" -m "BREAKING CHANGE: accepting the relaunch notice permanently deletes the old learning history on that device. v1.0.0 and older can't open progress there again." -m "Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>"
GITHUB_REPOSITORY=turinglabs-biz/lingo-lite python3 .github/release/release.py plan      # expect v2.0.0
```

**3. Two clean builds.** They must match each other and `dist`. `a` and `b` can run at the same time.

```sh
mkdir -p .cache/repro/a .cache/repro/b
git archive HEAD | tar -x -C .cache/repro/a
git archive HEAD | tar -x -C .cache/repro/b
npm --prefix .cache/repro/a ci && npm --prefix .cache/repro/a run build
npm --prefix .cache/repro/b ci && npm --prefix .cache/repro/b run build
diff -r .cache/repro/a/dist .cache/repro/b/dist && diff -r .cache/repro/a/dist dist
npm run build:packs
npm run build:recovery
shasum -a 256 dist/index.html dist/sw.js .cache/release-packs-dist/index.html .cache/release-packs-dist/sw.js .cache/release-recovery-dist/index.html .cache/release-recovery-dist/sw.js
```

**4. The server's image**, from the unchanged `Dockerfile`. It downloads the Echo model, about 240 MB. `diff` may list only `models` and nginx's own `50x.html`.

```sh
podman build -t lingo-lite-candidate .cache/repro/a
podman create --name lingo-lite-candidate lingo-lite-candidate
podman cp lingo-lite-candidate:/usr/share/nginx/html .cache/repro/image
diff -r dist .cache/repro/image
```

The image build runs the unit tests without `.scratch`, so the R07 and R09 comparison files are written there instead of compared. CI and local runs do compare them. This Mac is arm64 and the server may not be, so a match here is strong evidence, not proof, of what the server builds.

**5. Checks without a browser.** These can run at the same time.

```sh
npm test
npm run catalog:check
npm run audio:check
npm run audio:foundations:verify
npm run echo:models && npm run echo:check
python3 -B -m unittest discover -s .github/release
diff -r public/audio dist/audio
```

Run `echo:models` only after every build above: it fills `public/models`, which later builds copy into `dist`.

**6. Browser suites on the frozen files.** One line at a time, so they don't slow each other down. On the last five, `chromium` and `webkit` can run side by side.

```sh
LINGO_BROWSER_BUILT=1 npm run test:default:browser
node scripts/relaunch-browser.mjs
node scripts/loop-browser.mjs --relaunch                # 108 of 108, about 9 min
npm run test:train:browser
node scripts/r12-fixture-browser.mjs --frozen chromium
node scripts/r12-fixture-browser.mjs --crash --frozen chromium
node scripts/r12-fixture-browser.mjs --historical --frozen chromium
node scripts/r12-fixture-browser.mjs --recovery --frozen chromium
node scripts/r12-fixture-browser.mjs --reset --frozen chromium --runs=3
```

Repeat the last five with `webkit`.

### What the rewritten suites cover

No old suite was dropped. All nine now run on the release build, and CI runs them with two additions: the relaunch checks, and the lesson scenarios in Chromium. The last CI run took about 13 of its 40 minutes. The added time on GitHub hasn't been measured.

| Suite | Kept | Changed, and where it is checked now |
| --- | --- | --- |
| foundation, meal, taxi, hotel, pharmacy | Content, Clips, Conversations, withheld phrases, offline use, saved rows | Old Home and Stats figures → the new Home, Topics counts and calendar |
| essentials, landing | Conversations and lines; landing page, animation, first start | Same. The landing comparison leaves out the shared clock row, which each Home visit rewrites. |
| help | Search, show cards, Help over lessons and Conversations, large text | Help over the old Focus and Review sessions, which can't be reached any more → Help over a path lesson here, `lookupReturn` and `reviewsAndHelp` in `loop-browser` |
| packs | Broken, cut-off and closed downloads, retry, file hashes, offline switching, separate progress, lost install record | Shared XP, Streak and totals → `threeLanguages`; missing files → `missingFiles`; leaving a download → `languageDownloads`; Quiet → `quietTwoPacks` |
| Ignore | Nothing: the feature is gone | Its unit tests were removed with it. The relaunch suites still check that old marks are deleted, and `freshAddress` that no screen offers it. |

## 2. Rehearse on the iPhone

**Waived for this release; none of it was performed** ([decision](#waiver-30-dec)). The steps are kept for reference. The unticked boxes are not passes.

The private Wi-Fi route is section 4 of the [R03 protocol](../proposals/R03-pilot-protocol.md#4-test-access-without-public-deployment). It has never been run, so try it first. Use a new port for every run, so storage is fresh. To swap the build at the same address, stop the server and serve the other folder on the same port.

### Set up

1. Copy what will be served, so no later build can change it:

```sh
mkdir -p .cache/r03
cp -R .cache/legacy-shells/v1.0.0/dist .cache/r03/old
cp -R dist .cache/r03/new
cp -R .cache/release-packs-dist .cache/r03/packs
cp -R .cache/release-recovery-dist .cache/r03/recovery
shasum -a 256 .cache/r03/{new,packs,recovery}/{index.html,sw.js}
```

Check the output against the step 1 table. Only the frozen build counts.

2. Make the certificate and `.cache/r03/serve.mjs` as in the protocol, steps 1–4. The Mac's address must be a private one, such as `192.168.x.y`.
3. Serve the old app: `IP=$IP node .cache/r03/serve.mjs old 4501`. To swap, stop it and run the same command with `new`, `packs` or `recovery`.
4. For the installed run, use a new port (4502), open `https://IP:4502/?start` in Safari, add it to the Home Screen and open the icon once while online.

Do this in Safari, then again installed. Use made-up history only. Write the iOS version, build hash and result beside each line.

- [ ] Install v1.0.0 (`.cache/legacy-shells/v1.0.0/dist`). Make some history, one Focus phrase, one Ignored phrase and one changed setting. Load it fully.
- [ ] Serve the candidate at the same address. The notice appears. "Open reference" works and nothing is deleted.
- [ ] Keep an old tab open (Safari) and accept. If it is blocked, the message and Retry are clear.
- [ ] Force-close during the relaunch, turn on airplane mode and reopen. It finishes without a network.
- [ ] History is gone. The Focus phrase, setting and downloads remain. The Ignored phrase is back.
- [ ] Finish a lesson, force-close and reopen. The daily credit is still there. Note the time against 2–4 minutes.
- [ ] Normal and Slow audio play offline, including a phrase not played before.
- [ ] Restroom, card payment, station and repeat: the right card within ten seconds each.
- [ ] VoiceOver, largest text and reduced motion.
- [ ] Leave it in the background, then return to the same question.
- [ ] Cancel Reset, then confirm it. Force-close and reopen: fresh Home, settings kept.
- [ ] Repeat the relaunch and Reset with a large made-up history. Each storage step stops after 3 seconds, so a slow phone must not get stuck on Retry.
- [ ] On the test-pack build: switch between Korean, Lab and Mock, then reset.
- [ ] On the recovery build: study is paused, reference works and no data changes.
- [ ] Jakub has read the English scenes.

Afterwards remove the certificate, `.cache/r03/tls`, the test icons and the website data.

## 3. Going back

| When | What is safe |
| --- | --- |
| Before a device accepts the notice | Withdraw the release. That device's history is untouched. |
| After any deletion on a device | Its old history can't be recovered, even if the relaunch hadn't finished. |
| After the release | Only the recovery build or a newer compatible build. Never v1.0.0 or older. |

- The recovery build also pauses study on devices that never accepted the notice. Their history stays as it was.
- [ ] Have the recovery build ready to deploy before the release.

### Rollback: risk accepted

**Decided by Jakub, 2026-12-30: "proceed with release no need for rollback."** No rollback safeguard is added to the deployment system. This accepts the risk; it doesn't remove it.

- The deployment system can still put v1.0.0 back: by itself, if the new version fails its health check, or by hand.
- A phone that has accepted the notice then can't open its progress in the old app. Its old history is gone either way.
- Progress made since the relaunch stays on that phone under the new names. The old app can't change it, and it works again once a compatible version is live.

| Case | What to do |
| --- | --- |
| The deploy failed for a passing reason | Run the failed deploy job again. |
| A bug, or a rollback by hand | Merge a fix to `main`. It gets a newer version, and only a newer version is accepted after a rollback. |
| Study must be paused | Release the read-only recovery build. It pauses study on every device and restores nothing. |

Each of these still has to pass CI and deploy, so none is instant.

#### The recovery release, ready to apply

**Not tried yet.** Prepare it on a local branch from the release commit, such as `recovery/read-only`. It changes what `npm run build` makes and nothing in the app. CI still tests the full app, then checks that the files to be released are the tested recovery build. As a `fix:` commit after v2.0.0 it becomes v2.0.1.

`package.json`:

```diff
-    "build": "tsc -p . && vite build",
+    "build": "tsc -p . && LINGO_R12_RECOVERY=1 vite build",
+    "build:app": "tsc -p . && vite build",
```

`.github/workflows/test.yml`:

```diff
       - name: Build production PWA and check its offline cache
-        run: npm run test:foundations
+        run: npm run build:app && node scripts/foundation-offline.mjs
```

and, as the last step of the `product` job:

```yaml
      - name: Check that the release is the tested recovery build
        run: npm run build && diff -r dist .cache/release-recovery-dist
```

To try it: apply both changes, then run `npm run build:app`, `npm run build:packs`, `npm run build:recovery`, `node scripts/relaunch-browser.mjs`, `node scripts/r12-fixture-browser.mjs --recovery --frozen chromium`, and the last step above. To resume study, revert that commit and release again.

## 4. Release

- [ ] Every push to `main` releases, so the branch stays local until step 1 has passed.
- [ ] Give the pull request a `feat!:` title too, and check that the plan in CI says v2.0.0.
- [ ] The server builds the files again. Download the public `index.html` and `sw.js` and compare them with step 1. If they differ, don't accept the notice, and find out why.
- [ ] Then Jakub opens the live notice and checks that reference works before accepting it.

## Still unknown

No iPhone, installed app, VoiceOver, background tab, slow phone or live-server evidence exists, and the English copy is unreviewed. The waiver changes none of this. Nobody has compared deployed files with tested ones. Playwright WebKit is not Safari.
