---
name: Prayer failure alerts
description: Accepted alerting scope for prayer API refresh failures.
---

Use Replit's built-in Monitoring alerts rather than adding an email provider or scheduling infrastructure for prayer refresh failures.

**Why:** The user initially requested an email after an hour of failed refreshes, capped at one per day, then explicitly accepted Replit's default alert rules after being told that built-in monitoring does not expose those custom timing or frequency guarantees.

**How to apply:** Keep refresh failures visible through sanitized server error logs. Do not promise one-hour delivery or a daily email cap, and do not add custom email delivery without a new request. Monitoring and recipient settings are account/publishing controls; do not claim they are enabled merely because the application logs errors.
