# R02A: Isolate the preview and drop Ignore

**Spec:** [Sequential Plan R02A](../spec.md#sequential-plan), O8, "No Ignore", M12

**What to build:** A private preview that can't read or change the live app's data, and has no Ignore. The live app doesn't change.

**Blocked by:** R02's build (done)

**Blocks:** accepting R02, R04

**Status:** done (2026-12-29). Run results are in [evidence/R02](../evidence/R02/README.md).

**Model:** Opus

**Scoped overrides**

- `CONTEXT.md` (**Ignored**), `.scratch/ignore/spec.md` and the Ignored mentions in ADR 0005 don't apply to the preview. R13 updates the records.
- ADR 0007: database names differ in the preview only. One database per pack stays.

**Out of scope:** Deleting Ignore's shared code, its store or any mark (R12, after release approval). Clearing the lesson databases from Reset (R12).

**How it works**

- `src/preview.ts` gives every database, localStorage key and cache its preview name. In the default build the names are unchanged.
- `src/main.tsx` stops a preview that isn't on this computer or a private IP address, before it stores anything. The plan named only the live site; this refuses every public address.
- Lessons use the four options each form was approved with. The Ignored replacement rules are gone.
- In shared screens the preview treats nothing as Ignored and shows no control. The live app's code paths stay.
- The preview installs as "Lingo Preview".

**Acceptance criteria**

Tick only after the named check has run and passed. "Browser" means `npm run test:loop:browser`, in Chromium and Playwright WebKit.

- [x] With live data on the same address, using every preview screen that saves leaves all of it identical, and no live name is even opened. *Browser: `besideLiveData`*
- [x] On a fresh address the preview creates nothing under a live name. *Browser: `freshAddress`*
- [x] On the live site's address the preview opens nothing and registers no service worker. *Browser: `publicAddress`, answered locally*
- [x] With every wrong option Ignored in the live app, the lesson starts with four approved options per check. *Browser: `besideLiveData`, and unit tests*
- [x] No Ignore control or text on any preview screen. *Browser: `besideLiveData`, `freshAddress`*
- [x] The default build still has a working Ignore, today's storage names and no lesson code. *Browser: `flagOff`*
- [x] Unit tests, both builds, the default browser suites, `catalog:check` and `audio:check` pass.

## Comments

- 2026-12-29: Jakub approved the plan. No certificate, exposed preview, publish, merge or real reset.
- 2026-12-29: Written. Tests, builds, typecheck and browser scripts all needed an approval this session did not have, so none ran.
- 2026-12-29: `oneRun` failed in both engines: its test page lacked the build's constants, so the storage module ran under live names in a throwaway profile. Fixed in the script only. Root then verified every check above.
