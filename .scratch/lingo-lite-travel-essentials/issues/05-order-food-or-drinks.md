# 05: Order food or drinks

**What to build:** Use Quick Phrases or a short guided meal unit to greet a server, order for a number of people politely and say thanks.

**Blocked by:** 03: Shop and pay

**Status:** complete (automated and desktop Chromium gates; physical iPhone airplane-mode smoke tracked separately)

- [ ] On a clean installed iPhone in airplane mode, find a restaurant phrase and play both speeds with zero lessons complete; the course still recommends greetings. *(Desktop Chromium, fresh account, production build: verified. Physical iPhone/airplane mode: not run.)*
- [x] After greetings and counting, use the same greeting, polite request and number in the meal unit. Reuse shared Expression IDs and never increase the learned count simply by reuse.
- [x] Include one short restaurant/café variant and useful order/payment turns; non-core For here/To go variants appear under their grouped result, with notes and audio, not separate lookup hits.
- [x] Expose Watch, Guided play, Free play and Repair; no practice route changes the Expression schedule.

## Comments

### December 20 · Verification

- The `meal.test.ts:158` failure was a test artefact, not a duplicate result. The one cluster rendered its title twice, as `aria-label` on the `<li>` and as the visible `<h3>`. The cluster is now a `role="group"` inside the `<li>`, named by `aria-labelledby` from its heading. The test checks structure: one labelled group, one heading, and each form once, inside the group. Two mutations confirmed it still catches real duplicates: a clustered form leaking back as a hit, and the cluster rendered twice.
- New `npm run test:meal:browser` (`scripts/meal-browser.mjs`): a production build in Chromium at 390×844, loopback only. It covers fresh landing entry; lookup of `menu-please`, `take-away` and `for-here-heard` at both speeds with zero lessons; one accessible "For here / To go" group for four queries; and the unit page. It also covers Watch (Play all, slow replay), Free (café Variant, alternatives accepted, cash skips the card line, nothing scheduled) and Guided (restaurant Variant, Repeat/Slower/English Repair, opposite reply marked wrong, 83%). It ends with the unit checks, reload, Stats and simulated standalone entry. IndexedDB ends with no cards, introductions, stars, Focus or Ignored. Only `foundations: [meal]` and the Conversation's own card are written. Learned is 0 and greetings are still recommended.
- Gates: `npm test` (186/186), `npm run build`, `catalog:check`, `audio:check` (0 missing), `test:foundations:browser`, `test:train:browser` (including `shop-browser.cjs`) and `test:meal:browser` all passed.
