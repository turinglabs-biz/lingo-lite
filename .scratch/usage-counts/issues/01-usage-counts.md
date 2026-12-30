# 01 Voluntary usage counts

Status: in-progress
Blocked by: none

Decision, event list and limits: [ADR 0012](../../../docs/adr/0012-voluntary-usage-counts-without-an-id.md).

## What
- **Client:** `src/analytics/`, with calls after a run or finish is saved (`src/path/store.ts`) and where the path already shows a failure.
- **Relay:** fixed addresses in `nginx.conf`, with the token read when the container starts.
- **Settings:** one switch. Reset Progress turns it off.
- **Tests:** `src/analytics/analytics.test.ts`, and `scripts/analytics-browser.mjs` in its own CI group.

## Done when
- [ ] The unit tests, type check and release helper tests pass.
- [ ] `scripts/analytics-browser.mjs` passes against the stand-in.
- [ ] The existing CI groups pass unchanged.

## Before a token is set (not part of this ticket)
- [ ] The ordinary visit logs are decided (ADR 0012, last section).
- [ ] PostHog's current documentation, or one test event, confirms that `$process_person_profile` and `$geoip_disable` work on the EU address `/i/v0/e/`.
- [ ] `vps-infrastructure` gives `lingo-lite` an env file (`env: false` today) holding `POSTHOG_PROJECT_TOKEN`.
- [ ] One consenting device: only the listed fields arrive, with no location or person, and nothing arrives after turning it off.

To turn it off again, remove the token and restart the container.
