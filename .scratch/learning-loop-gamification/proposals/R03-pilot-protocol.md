# R03 proposal: private pilot protocol

> **Not required (2026-12-29).** Jakub's own smoke test, [ticket R03](../issues/R03-smoke-test-on-the-iphone.md), replaces this 20-person protocol. Section 4 (the private HTTPS route) is still the starting point for it. The rest is kept as history, or as ideas for an optional small pilot.

**Status:** proposed 2026-12-29. Not approved, no session held, every result blank. It implements nothing and changes no spec rule, frozen [evaluation rule](../evidence/R01B/evaluation-rules.md) or app behaviour.

**Spec:** [R03](../spec.md#sequential-plan), M01, M15 baseline, M16. **Record on:** a private copy of the [observation sheet](../evidence/R01B/observation-sheet.md).

R03 follows R02, and [R02 is still open](../evidence/R02/README.md#product-rule-needed). Fresh pilot storage has nothing Ignored, so sessions would not meet that case. Running private-build sessions before R02 is accepted still needs your say-so.

## 1. Decide before any data

| # | Decision | Proposal |
| --- | --- | --- |
| D1 | Retention during this pilot | **Option A** in [section 8](#8-retention-options): none |
| D2 | “Early” days, interval method, sample size. The frozen rules require all three before the first comparison data. | Days 3–14 and the 95% learner-level interval in the [R02 proposal](R02.md#evaluation-choices-to-settle-before-any-session). Sample: section 2. Under option A this pilot yields usability data only. |
| D3 | What “first practical exchange” means | The participant's first response to a prompt with a travel phrase (a choice, or thinking or saying it). Teaching screens don't count. |
| D4 | Time cap on first use | 8 minutes. Reaching it is recorded as “capped”, counts as not finished, and is reported apart from abandoned. |
| D5 | May one person do first use and then lookup? | Yes, labelled “lookup after first use”. If M15's “unfamiliar” means untouched, lookup needs 20 more people. |

Record each decision with its date in the frozen rules file, as it requires.

## 2. Who and which cell

Adults who have not used Lingo Lite and can't read Korean. One person, one cell, never reused.

| | iPhone Safari, portrait | Installed PWA, portrait |
| --- | --- | --- |
| Baseline (A) | P01–P05 | P06–P10 |
| Private (B) | P11–P15 | P16–P20 |

- Five per cell meets M15's “four of five per task per surface” for each build.
- “Four of five discover Continue” and “85% finished” are read per build (10 people).
- Draw the order of the 20 cells at random and write it down before the first session. Don't pick a cell to suit the person.
- A replacement is allowed only for a setup failure found before the participant touched the phone. Record it.

## 3. The two builds

| | A: frozen baseline | B: private first lesson |
| --- | --- | --- |
| Source | `v1.0.0`, commit `0361806` | R02 working tree (uncommitted) |
| Folder | `.cache/legacy-shells/v1.0.0/dist` | `.cache/loop-dist` |
| Identity | SHA-256 `c1132ff4…8652b0`, matching [counts.json](../evidence/R01B/counts.json) in `shell.json` | No hash recorded yet: take one when freezing |

`npm run test:loop:browser` rebuilds B, so copy both out once and serve only the copies:

```sh
mkdir -p .cache/r03
cp -R .cache/legacy-shells/v1.0.0/dist .cache/r03/A
cp -R .cache/loop-dist .cache/r03/B
for d in A B; do (cd .cache/r03/$d && find . -type f -print0 | LC_ALL=C sort -z | xargs -0 shasum -a 256 | shasum -a 256); done
```

Write both outputs on every sheet's build line and check them again each session day. Also confirm that no file under `src/`, `catalog/` or `vite.config.ts` is newer than `.cache/loop-dist`; if one is, rebuild and rerun the R02 tests first. Don't rebuild A.

## 4. Test access, without public deployment

**Proposed:** your Mac serves the two folders over HTTPS on your own Wi-Fi to **one test iPhone that you own**. HTTPS is needed: without it there is no offline mode, and B can't start a lesson. **This recipe has not been run.** Rehearse all of it before recruiting anyone.

1. Use a home network or your own hotspot, never guest or public Wi-Fi. Fix the Mac's address (below, `IP`).
2. Make a throwaway certificate authority limited to that one address:

```sh
IP=192.168.x.y; mkdir -p .cache/r03/tls; cd .cache/r03/tls; umask 077
openssl req -x509 -newkey rsa:2048 -nodes -days 30 -keyout ca.key -out ca.pem -subj "/CN=R03 throwaway CA" \
  -addext "basicConstraints=critical,CA:TRUE,pathlen:0" -addext "keyUsage=critical,keyCertSign" \
  -addext "nameConstraints=critical,permitted;IP:$IP/255.255.255.255"
openssl req -newkey rsa:2048 -nodes -keyout leaf.key -out leaf.csr -subj "/CN=$IP"
printf 'subjectAltName=IP:%s\nbasicConstraints=CA:FALSE\nkeyUsage=digitalSignature,keyEncipherment\nextendedKeyUsage=serverAuth\n' "$IP" > leaf.ext
openssl x509 -req -in leaf.csr -CA ca.pem -CAkey ca.key -CAcreateserial -days 30 -extfile leaf.ext -out leaf.pem
```

3. AirDrop **only `ca.pem`** to the test iPhone. Install the profile, then turn on full trust under Settings > General > About > Certificate Trust Settings.
4. Save this as `.cache/r03/serve.mjs`:

```js
import { readFileSync } from 'node:fs'
import { preview } from 'vite'
const [dir, port] = process.argv.slice(2)
const tls = new URL('./tls/', import.meta.url)
await preview({
  configFile: false,
  build: { outDir: `.cache/r03/${dir}` },
  preview: { host: process.env.IP, port: Number(port), strictPort: true,
    https: { key: readFileSync(new URL('leaf.key', tls)), cert: readFileSync(new URL('leaf.pem', tls)) } },
})
console.log(`${dir}: https://${process.env.IP}:${port}/`)
```

5. From the repository root: `IP=$IP node .cache/r03/serve.mjs A 4401`.

**Fresh state:** each port is a separate origin with its own storage. Give participant Pnn port `44nn` and serve their assigned build on it. Never use a port twice, including for rehearsals (use `45nn`).

**Afterwards:** delete the certificate profile from the iPhone, delete `.cache/r03/tls`, remove the test icons and website data, and stop the server.

Alternative: Tailscale Serve (not Funnel) gives a trusted certificate with no profile, but adds a third-party account and publishes the machine's name in public certificate logs. An iOS Simulator or desktop browser does not count as R03 evidence.

## 5. Setup and rehearsal

**Rehearsal gate, both builds, both surfaces:** loads with no certificate warning; installs with an icon; lesson or activity starts; sound plays at both speeds; after a full load, airplane mode plus force-close still opens it and plays a clip not played before. If any fails, stop and fix the route. Also confirm that B shows “Continue” with the lesson title and A shows “Continue · learn 15 new”.

**Per participant:**

| Surface | Before handing over | Participant's entry |
| --- | --- | --- |
| Safari | Open `https://IP:44nn/` in a new tab, one tab only | The landing page |
| Installed | In Safari open `https://IP:44nn/?start`, Add to Home Screen, open the icon once online, wait for it to finish loading, force-close it | The icon on the Home Screen |

Same phone, brightness, volume and text size throughout; Do Not Disturb on. Note iOS version, silent switch and any accessibility setting.

## 6. Session script (about 20 minutes)

**Consent, read aloud:** “We're testing an app, not you. I'll note what happens and how long it takes, under a code, not your name. No audio, video or screen recording. You can stop at any time.”

**Observer rules**

- Say only the scripted lines. Never say “Continue”, “lesson”, “Phrasebook” or “Help”; don't point, nod at choices or praise.
- If asked for help: “Do what you would do if I weren't here.” If you must intervene, mark the task **assisted**; it can't pass.
- Write what you saw (“tapped Topics, went back twice”) first and any explanation separately.
- Leave a field blank or write “not observed”. Never fill it from memory later or from the automated counts.
- Don't change the script, app or cell plan between participants. A fix starts a new, separately totalled round.

**A. First use.** Say: “You're travelling to Korea soon and have a few minutes. Use this as you normally would, and stop when you'd stop.” Start the clock as they get the phone.

| Note | How |
| --- | --- |
| Continue discovery | First control tapped; whether Continue was reached unaided |
| Route taken | A has several (for example Start Here or Continue). Don't steer. |
| Times | To first exchange (D3), to finish or stop: elapsed, and active (pause after 60 s idle) |
| Outcome | Finished, chose to stop, abandoned confused, capped, or assisted |
| Barriers | Unreadable text, unreachable control, wrong tap, stuck, audio problem |

Then ask, in order: “What did you just do?”, “Did the app save or count anything? What?”, “How would you leave or stop?” Note a short gist only, and whether daily credit was noticed and understood (B only; A has none).

**B. Lookup (M15).** Return the phone to Home, scrolled to the top, with nothing open. Rotate task order by participant (restroom, card, station, repeat; then start one later each time). Say: “Get something on screen that you could show a Korean person, as fast as you can.” Then one line:

| Task | Read aloud | Correct card ([baseline screenshots](../evidence/R01B/screens/)) |
| --- | --- | --- |
| Restroom | “You urgently need a toilet.” | `show-card-restroom` |
| Card payment | “You're at a till without cash and want to pay another way.” | `show-card-card-payment` |
| Station | “You're lost and need to get to the train.” | `show-card-station` |
| Repeat | “Someone spoke too fast and you missed it.” | `show-card-repeat` |

Stopwatch from the end of the sentence until the correct full-screen card is up. Pass: within 10 seconds, unassisted. At 30 seconds, stop. Note the path (pinned, search, Help, topic) and result, **never what they typed**. A different phrase that might also work is recorded as “no” with a short note.

## 7. Separate checks

These follow the measured tasks, or are your own, so they don't contaminate them.

**Offline, every cell, after lookup:** load fully, turn on airplane mode, force-close, reopen. Then one lookup and one clip at Normal and Slow. Record pass or fail for: opens, card shows, both speeds play, saved result still shown. In Safari the participant must have got past the landing page first. Label these repeat lookups; they don't count towards M15.

**VoiceOver, both builds and surfaces.** Your own pass shows defects, not that VoiceOver users can use it. Invite at least one regular VoiceOver user for B; without one, say that VoiceOver use is unobserved. Checklist, by swipe and double-tap:

- [ ] Reach and start Continue; hear the lesson title
- [ ] Each question read once; no answer or option announced before think-or-say or before the recording ends
- [ ] Play Normal and Slow; VoiceOver does not make the recording unusable
- [ ] Choose, check and hear feedback once; focus lands sensibly
- [ ] Open and close Help and return to the same question
- [ ] Hear score and daily credit; find “Done for now”; leave dialog reads correctly
- [ ] All four lookup cards reachable and read, offline too
- [ ] Also: largest text size and Reduce Motion, with no clipped or unreachable control

## 8. Retention options

Choose before collecting data. The five-point margin and the R14 gate stay as they are.

| Option | What it is | What it can show | Cost and limits |
| --- | --- | --- | --- |
| **A (recommended)** | No retention data in R03. Design the R14 test separately, after review scheduling exists (R07) and before its data collection. | Usability only | Nothing extra. Leaves the retention design open. |
| **B** | Day 3–4 descriptive probe on Hello, Thank you and “Could you help me, please?”, which B's lesson and A's Start Here lesson 1 both show. A new, separate cohort is *assigned* those activities for the same active time, then asked to say each phrase from an English scene before seeing anything, then to pick it. Record right or wrong per item only. | Early signs and practical problems with a delayed probe | A second visit and more people. Not the old loop's main route (Batches and reviews), and not evidence for the R14 gate. |
| **C** | Powered, preregistered comparison: matched items, equal active time, delays of 2+ days, per Direction, early and weeks 5–8 | Can meet or fail the gate | Under an assumed 20-point standard deviation and 80% power: about 250 people per group, or about 126 in a matched within-learner design with that deviation in the differences. Needs two matched item sets and more lessons than R02 has. At least 8 weeks. |

## 9. Reading the results

Report every cell as counts (“3 of 5”), with barriers, assisted and capped cases, and elapsed beside active time. A target missed means fix or record a decision, then retest with new people.

**Even if every target passes, this pilot cannot claim:**

- that anyone learned or remembered more or less, or that the new loop is “as good”; no fluency or equivalence
- any difference between A and B as established: five per cell is a barrier-finding sample, A and B offer different amounts of work, and you observe unblinded
- anything about streaks, review load, debt, retests, unlocking, resume, Quiet or language switching
- that VoiceOver users can use it, unless some did; anything about other iPhones, iOS versions or Android
- the live site's behaviour: A is rebuilt from source and was not compared byte for byte, and both are served from your Mac
- release readiness

## Privacy

Codes only. No names, contact details, recordings, typed queries, raw answers or sensitive phrase content, and no analytics. Keep filled sheets and consent notes outside the repository; bring back totals and barrier descriptions only. Keep the repository's observation sheet blank until then.
