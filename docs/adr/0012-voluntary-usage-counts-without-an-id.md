# Voluntary usage counts, sent by our server with no ID

Status: accepted (scope approved by Jakub, 2026-12-30). Built but off: no token is set. It adds to ADRs 0008 and 0009 and changes neither.

We want to know whether people start and finish lessons, come back, and meet failures only the browser sees. The app has no accounts and no server code, and what someone learns should stay on their device.

**Consent.** A switch in Settings, off by default, is the only place that asks. The choice is kept in `localStorage` on the device, with a version, so asking for more turns it off until the learner agrees again. If it can't be saved, sharing stays off. Turning it off works in every tab and offline. Reset Progress turns it off too.

**What is sent.** The browser asks for one of 16 fixed addresses and sends no content. `nginx.conf` holds the whole message for each and adds the app, environment, schema version and day. Anything else is refused.

| Event | Values |
| --- | --- |
| `sharing_enabled` | none |
| `practice_started` | `kind`: `lesson`, `review` |
| `practice_finished` | `kind`; `return`: `none`, `same_day`, `days_1_6`, `days_7_29`, `days_30_plus` |
| `app_problem` | `code`: `open_failed`, `save_failed`, `audio_failed` |

- `return` counts days from turning sharing on. Each period is sent once, then `none`.
- Never sent: language, phrases, lessons, answers, scores, passes, retries, streaks, addresses, error text, or anything from the visitor's request.
- Only the new path is counted. Conversations and the other manual activities are not.

**No ID.** PostHog needs one, so nginx makes a new random one for every event. Person profiles and location lookup are turned off in each event.

**Failure.** An event is sent after the lesson is saved, never holds it up, and is dropped if it can't be sent. Nothing is queued offline. All visitors share a limit of about 1,450 events a day.

**Off without a token.** `POSTHOG_PROJECT_TOKEN` is read when the container starts. Without one, events are refused and the switch isn't offered.

## Exception to the shared rules

`OBSERVABILITY.md` in `vps-infrastructure` expects a random ID per user, consent stored on the server, and deletion in PostHog on withdrawal. Following it here would mean adding a database and an ID to an app that has neither. With no ID there is nothing to look up, so **events already sent can't be found and deleted for one person**. The switch says so.

## Considered options

- **PostHog's browser SDK.** It brings IDs, storage and automatic capture that would have to be kept off, and shows PostHog the visitor's address.
- **A random ID per device.** Better return figures, but it is personal data and needs a deletion process.

## Consequences

- There are no unique users, funnels or exact return rates. Offline use is undercounted.
- The app is mainly for one person (ADR 0010), so a count may reflect one person. We don't call it anonymous.
- Changing an event means changing `src/analytics/analytics.ts` and `nginx.conf` together, and raising the consent version if more is collected.

## Not decided here: ordinary visit logs

The events themselves are not logged. **The ordinary nginx logs are unchanged and still need a separate decision.**

- `nginx.conf` sets no log format, so the image's default applies: address, forwarded address, browser, referrer and full path for each visit. These go to PostHog Logs through Alloy. No masking of addresses or browsers was found in its rules. Live logs were not inspected.
- A visit logged with an address could be matched by time to an event. Sending only the day makes that harder, but PostHog may also keep the arrival time.
- **Proposed requirement, for this app only:** log the time, method, status, bytes, duration and a coarse group (`page`, `asset`, `audio`, `model`, `other`). Leave out addresses, forwarded headers, browser, referrer, query and path. Check error logs too, because nginx can put the request and referrer in them. Alloy stays as it is.
- We recommend deciding this before a token is set. Until then the switch's text says that visit logs are separate and may include the address.
