---
name: Prayer notice reference
description: Reference behavior requested for the site-wide iqama notice and Masjidal range-query behavior.
---

The user requested an automated iqama-change notice modeled on roundrockmasjid.org and its pale yellow banner.

**Why:** The reference deliberately excludes Maghrib because its sunset-based time changes daily; including it would produce a nearly permanent notice rather than highlight scheduled congregation-time changes.

**How to apply:** Preserve that distinction unless the user asks to include sunset-based changes.

Masjidal silently ignores unrecognized range parameters and returns only today's record. The working parameters verified against the live API are `from_date` and `to_date`, using ISO calendar dates.

**Why:** A successful HTTP response does not establish that the requested date range was honored.

**How to apply:** Verify returned dates and day count whenever changing the upstream query; use the mosque's America/Chicago calendar date, not the server or visitor timezone.

GIC's directly supplied Jumu'ah schedule takes precedence over the upstream Masjidal Friday entries.

**Why:** On 2026-10-31 the user explicitly corrected both adhan and iqamah times; the upstream entries did not match those supplied times.

**How to apply:** Do not restore API-derived Friday times without confirming the upstream schedule now agrees with GIC. Daily prayers remain API-driven.
