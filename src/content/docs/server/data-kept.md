---
title: What Otherlode keeps
description: How long Otherlode keeps your data, what it deletes on its own and on request, and what it stores from each payload, about refused payloads, about people and about API keys.
order: 130
---

Otherlode stores what your agents send, a few facts about the people who sign in, and a record of changes to your tenant. It keeps the detail of a run for 30 days after the run was last seen, unless your tenant has another retention period. Dates and the other records that findings rest on outlive the runs.

## What Otherlode deletes on a schedule

Otherlode deletes these once a day, so each one goes within a day of its cutoff.

| What | When it goes |
|---|---|
| A run, with everything it reported | Once it hasn't been seen for your tenant's [retention period](#the-retention-period). |
| A session | After 7 days without use, or 30 days after sign-in, whichever comes first. It stops working at that moment. |
| A tenant choice, made while someone picks between tenants at sign-in | 5 minutes after it starts. |
| The client IP address on an audit event | When the event is more than a year old. The rest of the event stays. |
| A day's count of [refused payloads](#what-otherlode-keeps-about-refused-payloads) | When the day is more than 30 days old. |
| A [usage day](#usage-days) | When the day is more than 25 months old. |

Deleted rows stay in database backups for up to 7 more days.

### The retention period

The default is 30 days. It can be anything from 7 to 3650 days, and an operator sets it for your tenant.

The period counts from a run's latest delta batch, the payload that carries its counts. A run that still reports is kept whole, however long ago it started.

Otherlode also deletes a test run early, once a newer run of the same test instance has replaced it, unless a test caller list still uses it. After it deletes runs, it deletes every instance with no run left.

**What goes** is the detail of each run: its hit counts, its call edges and its SBOM report, and with them the per-instance and per-version views. So a method can show 0 hits beside a last-hit date, and a read that names a version or a seen-within window can't see past the period.

**What stays** is the service, its environments, and a record for each environment of:

- the first and last [dates](dates) of every method, keyed branch outcome, endpoint, optional parameter and dependency
- the classes a run has loaded
- the optional parameters a run supplied
- the classes a run [skipped](findings#without-evidence), and the endpoint modules that [switched themselves off](findings#never-called), since both hold findings back

Test runs and [stripped runs](how-it-works#a-run-with-dropped-or-unknown-fields-makes-no-claim) add nothing to that record. Because of it, a finding that code has had no hit for longer than the period is as sound as a newer one. The record isn't used by a read that names a version or a seen-within window.

A branch outcome without a branch key has no such record. Once a production run of its environment has been deleted, the outcome makes no never-hit claim there, since that run may have held its only hit. See [Capped dates](dates#capped-dates).

The [Removed](inventory#removed) list has no record either. Otherlode works it out from the runs it still holds, so a row leaves the list when those runs expire.

Otherlode also keeps a list, for each environment, of the methods, keyed branch outcomes, classes, endpoints and dependencies that it had listed as never hit, never loaded or never called and that a production run then used. Each entry holds when the finding was computed, when the evidence arrived and when the agent saw it. An operator counts them to find wrong findings. A finding that left the list with no such use is held for 30 days, in case evidence against it arrives late.

A daily deletion that removes anything records **Runs expired** in your [audit log](audit-log), and a change to the period records **Retention period set**.

## Delete a service

An admin can delete a service, for example one that reported under a wrong name:

1. Stop the agents that report as the service, or give them the right name and restart them. One that still reports under the old name creates the service again, with fresh dates.
2. Open the tenant menu in the top bar, choose **Admin**, then **Services**.
3. Select **Delete** beside the service, check the name in the panel, and select **Delete service**.

This deletes the service with its instances, runs, dates and records in every environment, and it can't be undone. Your other services stay, and so do the service's usage days. The service's place in [your plan](scope#your-plan-tracks-a-fixed-number-of-services) is free at once. If services are waiting, the one whose first production run came earliest gets the place the next time an untracked service sends a production run. The [audit log](audit-log) records who deleted it.

A service that only [test runs](/docs/agent/test-runs) reached isn't on the page. It takes up no place in your plan.

## What an operator removes on request

An operator is a person who runs the hosted service. You can [delete a service](#delete-a-service) yourself. To ask for any other removal, email [support@otherlode.dev](mailto:support@otherlode.dev). Except for deleting the tenant, which takes the audit log with it, each removal that took anything of yours records an event in your audit log.

| Removal | What goes | What stays |
|---|---|---|
| Delete an environment | The environment's runs, dates and records, then every instance left with no run. | The service and its other environments. |
| Prune old runs | Every run whose latest delta batch is older than the number of days the operator names, then every instance left with no run. A prune covers every tenant at once. | Everything that stays when a run [expires](#the-retention-period). |
| Delete the tenant | Everything the tenant holds: users, sessions, API keys, reported data, usage days and the audit log. Its sessions end and its keys are revoked first. | Nothing of the tenant. |

Stop the agents before you ask for an environment to be deleted. One that still reports there brings the environment back, with a new run and fresh dates.

The [privacy policy](/privacy) covers what else is kept, including logs and the records WorkOS holds.

## What Otherlode stores from a payload

Otherlode stores what arrives, under the tenant that owns the ingest key. It doesn't redact anything, and neither does the agent, so string literals in your branch conditions are stored as your code holds them unless a collector blanks them first. See [Blank out string literals](/docs/collector/redaction). You can also make ingest [refuse payloads](require-redaction) that skipped the blanking.

[What the agent sends](/docs/agent/data-sent) lists every field. In short:

| Payload | What Otherlode keeps |
|---|---|
| Any payload | The service namespace and name, the instance ID, the run ID, the service version, the environment, whether it is a test run, the agent version and the flush interval. Also whether the run lost fields or carried ones Otherlode doesn't know, which [keeps it out of the findings](how-it-works#a-run-with-dropped-or-unknown-fields-makes-no-claim). |
| Delta batch | The count for each probe, endpoint and dependency, whether the run ended cleanly, and whether some of its counts are still to come. |
| Probe manifest | The code the counts belong to: class, method and parameter names, source file names and lines, call edges, referenced classes, and branch conditions with their text. Endpoint route templates and their handlers. Dependencies with their jar locations. Classes that were skipped, failed or went unreported, with the agent's reasons. The include and exclude rules. The SBOM report: every component, every dependency edge, and which jar matched which component. |
| Static baseline chunk | The classes the scan found, with their methods, call edges, branch conditions and references, the classes it could not read, and its include and exclude rules. |
| Class listing chunk | The names of the classes the build holds, and the include and exclude rules. |

Test runs are stored too, but a service that only test runs reached is never listed.

Some values don't look the same after they are stored:

- A class name, method name, route or other identifier over 768 bytes is cut to its first bytes, then `…`, then a digest of the whole name. The web app and the API show it that way. A method descriptor and a dependency's `identity_key` are always whole.
- A NUL character is stored as U+FFFD (�).

### Usage days

To know how many services your tenant used in a period, Otherlode records each UTC day on which a production run reported for a service it [tracks](scope#your-plan-tracks-a-fixed-number-of-services). A usage day holds the service's namespace and name and the date. It names no instance, run or version.

## What Otherlode keeps about refused payloads

While your tenant [requires redacted payloads](require-redaction), ingest refuses a payload that doesn't carry your collector's fingerprint. It stores nothing from that payload or its request: no service, instance, run, address or key. It keeps only a count for each UTC day and reason, `redaction_required` or `redaction_secret_mismatch`, and the time of that day's last refusal.

## What Otherlode stores about people

For each user, Otherlode stores:

- The email address.
- The role, `admin` or `viewer`.
- The WorkOS user ID, once the person first signs in.
- When the user was created, when the person last signed in, and when they last signed in through your SSO connection.
- With directory sync, which person in which of your directories the user is, once a directory event names them.
- For a user created just in time, the WorkOS organization that created it, until an admin changes the user's role.

It stores no name and no profile picture, even when the sign-in provider shares them. A person with users in two tenants has two separate users.

For each session, Otherlode stores a hash of the cookie's value, never the value, with whether the session was made through SSO, when it was made and when it was last used. A sign-out or the removal of a user deletes the session at once. [Sign-in and sessions](sign-in) lists every way a session ends.

While a person picks between tenants at sign-in, Otherlode holds the WorkOS user ID, the email if WorkOS verified it, the tenants on offer and the page to open afterwards. The browser holds only a random token, and Otherlode keeps a hash of it.

For the tenant itself, Otherlode stores the name, the SSO and just-in-time provisioning settings, the link to its WorkOS organization, its verified email domains, and the redaction fingerprint while one is required.

### Reports of wrong findings

A [report of a wrong finding](findings#report-a-wrong-finding) holds the finding, the scope it was read in, the note, the reporter's email and the time. An operator reads it to look into the finding. Deleting the reporter's user doesn't delete it. It goes when an operator deletes the service or the environment it was read in, or your tenant.

### The audit log

An [audit log](audit-log) event holds the time, the actor, the action, the target and a few details. When a person's browser request caused it, it also holds the client's IP address, for a year. After that the **IP** column shows a dash. Otherlode keeps events for as long as the tenant exists. They hold a copy of the actor's name, so they still name a user you have deleted or a key you have revoked.

## What Otherlode stores about API keys

Otherlode stores the SHA-256 hash of an API key and its prefix, `otl_` followed by 8 characters, and never the key itself. It also stores the key's name and scope, and when it was created, last used, expires and was revoked. A revoked key stays on record. See [Manage API keys](api-keys).

## How tenants are kept apart

Otherlode takes the tenant from the ingest key or the signed-in session, never from anything else in the request. Every query for tenant data filters by that tenant. The database checks again on its own, and shows a request only its own tenant's rows, so a query that missed its filter would still read nothing from another tenant.
