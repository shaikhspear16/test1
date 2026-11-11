---
name: Prayer notice reference
description: Reference behavior requested for the site-wide iqama notice and Masjidal range-query behavior.
---

The user requested an automated iqama-change notice modeled on roundrockmasjid.org and its pale yellow banner.

**Why:** The reference deliberately excludes Maghrib because its sunset-based time changes daily; including it would produce a nearly permanent notice rather than highlight scheduled congregation-time changes.

**How to apply:** Preserve that distinction unless the user asks to include sunset-based changes.

The legacy Masjidal API silently ignored unrecognized range parameters and returned only today's record. Its `from_date`/`to_date` request contract does not apply to the authenticated Timings API.

**Why:** A successful HTTP response does not establish that the requested date range was honored.

**How to apply:** Verify returned dates and day count whenever changing the upstream query; use the mosque's America/Chicago calendar date, not the server or visitor timezone. A successful HTTP response alone is not evidence of full future coverage.

Use Masjidal's returned Friday prayer times rather than the previously approved hardcoded Jumu'ah values.

**Why:** On 2026-11-10 the user requested provider-driven Friday times and clarified that Masjidal's single Friday times represent adhan, despite appearing under `iqamah`.

**How to apply:** Use the returned Friday time as adhan and add 30 minutes for iqamah, as explicitly requested by the user. The expected current pairs are 1:00/1:30 PM and 2:00/2:30 PM.

Prefer page-load-only prayer queries. Do not add browser polling, focus/visibility listeners, or midnight timers.

**Why:** The user explained that visitors do not stay on the website for long and explicitly requested querying only on refresh.

**How to apply:** Accept that an already-open page will not automatically update at midnight; obtain current data on the next page load.

Do not show prayer data fetched on a previous Chicago date when today's refresh is unavailable, even if that older response contains a dated entry for today.

**Why:** The user explicitly rejected fallback to the previous day's cached response and requested an unavailable error instead.

**How to apply:** Successful refresh freshness, not merely coverage of today's date, determines whether a schedule may be displayed.

Keep daily refresh on demand rather than adding a Routine or Scheduled Deployment.

**Why:** After comparing the options, the user explicitly chose first-request-of-the-day refresh to keep operations simple.

**How to apply:** Do not add scheduling infrastructure merely to prepopulate the daily cache. Visitors can trigger a refresh when today's successful fetch is missing.
