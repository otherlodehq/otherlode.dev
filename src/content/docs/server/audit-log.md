---
title: Audit log
description: Who signed in to your tenant, who changed its users, keys and settings, who reported a finding as wrong, and what an operator did to it. Every event, what its details mean, and what is not recorded.
order: 60
---

The audit log answers "who did this, and when?" for your tenant. It records sign-ins, every change to users, API keys and settings, reports of wrong findings, and what an operator of the hosted service did.

To read it, open the tenant menu in the top bar, choose **Admin**, then **Audit log**. Only an admin can. An API key can't read it. The page lists every event, newest first, and has no filter.

## Read an event

| Column | What it shows |
|---|---|
| **Time (UTC)** | When Otherlode recorded the event. |
| **Action** | A label and the action's name, such as "Role changed" and `user.role_changed`. The tables below list them all. |
| **Actor** | [Who did it](#actors). |
| **Target** | What it was done to, such as a user's email or a key's name. Anything over 512 characters is cut and ends with an ellipsis. |
| **IP** | The address of the browser that made the request, for [up to a year](#how-long-events-are-kept). |
| **Details** | More about the event. A change reads `from → to`, such as `viewer → admin`. |

A dash means there is nothing to show. An event never holds a secret, an API key or a token.

### Actors

| The page shows | Who it was |
|---|---|
| An email | Someone with a user in your tenant, or someone who tried to sign in as one. |
| An email and "(just-in-time provisioning)" | Someone whose first sign-in through your SSO [created their user](sso#provision-users-just-in-time). No admin did it. |
| `WorkOS event <id>` and "(directory sync)" | Your company's directory. [What directory sync does](users#what-directory-sync-does-to-users) |
| `WorkOS event <id>` and "(WorkOS)" | WorkOS, which reported a change to your SSO connection, domains or organization. |
| "WorkOS, read by the SSO page" and "(WorkOS)" | The **Single sign-on** page, which found a change to your domains when someone opened it. |
| `job=<job> execution=<execution>` | An operator, or a scheduled job of the hosted service. It names the job and not a person. |

An event keeps the name the actor had at the time, so it still reads right after the user is renamed or deleted.

## What is not recorded

- **A change that changed nothing**, such as giving a user the role they already have.
- **A session that ran out**, after 7 days without use or 30 days in all.
- **Most sign-ins that fail.** See [Failed sign-ins](#failed-sign-ins).
- **Anything your agents and collectors send**, including payloads that ingest refused. The **Redaction** page [counts refusals](require-redaction#read-the-refused-payloads) for a tenant that requires redacted payloads.
- **Reads**, whether by a person or an API key. The exception is an operator who reads your users, keys or service counts.

## Sign-in actions

| Label | Action | When | Details |
|---|---|---|---|
| Signed in | `login.succeeded` | Someone signs in. | None |
| Sign-in failed | `login.failed` | A sign-in is refused, in [two cases](#failed-sign-ins). | `reason`, `workos_user_id`, and `organization_id` if it came through SSO and was refused as `sso_required` |
| Signed out | `logout` | Someone signs out. | None |
| Session ended | `session.ended` | Something other than signing out ends a session early. There is one event for each session. | `reason`, `created_at`, `last_seen_at` |
| Sign-in identity linked | `user.identity_bound` | Someone signs in for the first time, and Otherlode links the account they used to their user. | `workos_user_id` |

The target is the user's email. The `reason` for a **Session ended** event is one of these:

| `reason` | What happened |
|---|---|
| `user_deleted` | The user was deleted. **User deleted** follows. |
| `sso_enforced` | An admin or an operator enforced SSO, and this session didn't come through it. |
| `organization_unlinked` | Your tenant was [unlinked from WorkOS](sso#when-your-tenant-is-unlinked), and this session came through SSO. |
| `signed_in_again` | Someone signed in again in the same browser. The actor is the user whose session it replaced. |

`created_at` is when the session began, and `last_seen_at` when it was last used, in UTC and to within 5 minutes.

### Failed sign-ins

A failed sign-in is recorded only when Otherlode can tell that it was meant for your tenant:

| `reason` | What happened |
|---|---|
| `identity_mismatch` | The email belongs to a user who is linked to a different account at the provider. This happens when someone's account was deleted and created again. Delete the user and [add them again](users#add-a-user). |
| `sso_required` | Your tenant enforces SSO, and the person tried another way. |

Nothing is recorded when the email matches no user, when it matches users in several tenants, or when the provider hasn't verified it. An empty log therefore doesn't mean that nobody tried.

## Changes to users and keys

| Label | Action | When | Details |
|---|---|---|---|
| User created | `user.created` | An admin or an operator adds a user, or just-in-time provisioning creates one. | `role`. Just-in-time provisioning adds `organization_id` and `workos_user_id`. |
| User deleted | `user.deleted` | An admin, an operator or directory sync deletes a user, or your tenant is unlinked from WorkOS and loses a user created just in time. | `role`, `sessions_ended`, and `reason: organization_unlinked` after an unlink |
| Role changed | `user.role_changed` | An admin or an operator changes a user's role. | `from → to` |
| Email changed | `user.email_changed` | Directory sync gives a user the email your directory now has. The target is the new email. | `from → to` |
| Email change refused | `user.email_change_refused` | Directory sync kept a user's old email. | `reason: outside_verified_domains` when the new email isn't on a verified domain, or `reason: pending_off_verified_domains` when the user has never signed in and their current email isn't on one |
| Key created | `key.created` | An admin or an operator creates an API key. | `scope`, `prefix`, `expires_at`, which is a time or `never` |
| Key revoked | `key.revoked` | An admin or an operator revokes a key that was still live. | `scope`, `prefix` |

A deleted user's sessions each get a **Session ended** event first, and `sessions_ended` is how many. `prefix` is the visible start of the key, which [helps you find it](api-keys#read-the-key-list) in the key list.

## Changes to single sign-on

[Set up single sign-on](sso) covers each setting. The target is your tenant's name unless the table says otherwise.

| Label | Action | When | Details |
|---|---|---|---|
| Admin Portal opened | `sso.portal_opened` | An admin opens WorkOS's Admin Portal from the page. | `intent`: `sso`, `domain_verification` or `dsync` |
| SSO connection changed | `sso.connection_changed` | WorkOS reports a change to your SSO connection, which is the target. | `event`, `connection_type`, `state`, and `cleaned: true` when control characters were removed from the name, type or state |
| Domain verified | `domain.verified` | Your tenant gains a verified domain, which is the target. | `event`, or none when the **Single sign-on** page found the change |
| Domain removed | `domain.removed` | Your tenant loses a verified domain, which is the target. | `event`, with a `reason` when there is one. `reason: not_verified_at_workos` when the page found the change, or `reason: organization_unlinked` after an unlink |
| SSO requirement changed | `tenant.sso_changed` | An admin or an operator starts or stops enforcing SSO. | `from → to`, `on` or `off`. `reason: sso_not_in_plan` when single sign-on left your plan, or `reason: organization_unlinked` after an unlink |
| Just-in-time provisioning changed | `tenant.jit_changed` | It is turned on or off. | `from → to`. When it goes off along with SSO, `reason: sso_off` or `reason: organization_unlinked` |
| WorkOS organization linked | `tenant.organization_linked` | An admin clicks one of the page's Admin Portal buttons for the first time, or an operator makes the link. | `organization_id` |
| WorkOS organization unlinked | `tenant.organization_unlinked` | The link is removed. | `organization_id`, and `reason`: `operator`, or `organization_deleted` when WorkOS deleted the organization |

One change can cause several events:

- **Enforcing SSO** ends each session that didn't come through SSO.
- **Stopping it** also turns just-in-time provisioning off, if it was on.
- **An unlink** records everything it undoes first: the two settings, the users created just in time and their sessions, the sessions that came through SSO, and each domain. **WorkOS organization unlinked** comes last.

## Changes to the redaction requirement

An admin makes these on the **Redaction** page. See [Require redacted payloads](require-redaction).

| Label | Action | When | Details |
|---|---|---|---|
| Redaction requirement changed | `tenant.redaction_changed` | Your tenant starts or stops requiring redacted payloads. | `from → to`, `on` or `off`. Turning it on adds `fingerprint`. |
| Redaction fingerprint changed | `tenant.redaction_fingerprint_changed` | An admin replaces the required fingerprint. | `from → to`, the two fingerprints |

A fingerprint identifies your collectors' secret without revealing it.

## Reports of wrong findings

| Label | Action | When | Details |
|---|---|---|---|
| Finding reported as wrong | `finding.reported` | Someone [reports a finding](findings#report-a-wrong-finding). The target is the service, `name` or `namespace/name`. | `kind`, such as `never_hit_method`, and `environment` when one was picked. The event doesn't name the code. |

## Operator actions

An operator runs the hosted service. Beyond the events here, an operator can also make most of the changes in the tables above, and then shows as the actor there.

| Label | Action | When | Details |
|---|---|---|---|
| Operator read data | `operator.read` | An operator listed your users or keys, counted your billable services, counted your findings that later evidence contradicted or that your users reported as wrong, or enforced SSO and was shown the users it locks out. | `subcommand`, the command they ran |
| Runs expired | `runs.expired` | The daily job deleted runs older than your [retention period](data-kept#the-retention-period), or replaced test runs, and what was stored with them. The target is "runs not seen in 30 days, or replaced test runs", with your own number. | `retention_days`, then how many went of each: `runs`, `replaced_test_runs`, `instances`, `class_records`, `declared_class_records`, `class_listing_records`, `usage_days` |
| Instances pruned | `instances.pruned` | An operator deleted runs not seen for some number of days, such as "runs not seen in 90 days". | `older_than_days`, `runs`, `instances` |
| Service deleted | `service.deleted` | An admin or an operator deleted one of your services. The target is `name` or `namespace/name`. | None |
| Environment deleted | `environment.deleted` | An operator deleted one environment of a service. The target names both. | `runs`, `instances` |
| Plan set | `tenant.plan_set` | Your plan changed. | `from → to` |
| Add-on set | `tenant.addon_set` | Single sign-on or directory sync was turned on or off as an add-on. | `addon`, `from → to`, and `reason: sso_off` when directory sync went because single sign-on did |
| Service cap set | `tenant.service_cap_set` | The number of services your tenant tracks changed. | `from → to`, a number, or `plan` for your plan's own |
| Environment cap set | `tenant.environment_cap_set` | The number of environments each service watches changed. | `from → to` |
| Retention period set | `tenant.retention_set` | Your retention period changed. | `from → to`, in days |
| Ingest limit set | `tenant.limit_set` | Your [ingest limit](connect#the-ingest-limit) changed. | `ingest_rps` and `ingest_burst`, each a number or `default` |
| Read limit set | `tenant.read_limit_set` | Your [read API limit](api#rate-limit) changed. | `read_rps` and `read_burst`, each a number or `default` |
| Tenant created | `tenant.created` | Your tenant was created. | None |
| Bootstrap ran | `bootstrap.ran` | An operator's setup created your tenant, or a key or an admin in it. | `created`, a list such as `admin ana@example.com` |

[What an operator removes on request](data-kept#what-an-operator-removes-on-request) says what goes and what stays after each deletion.

## How long events are kept

Otherlode keeps an event for as long as your tenant exists. Nobody can edit or delete one, and deleting runs, a service or an environment doesn't touch the log. Deleting the tenant deletes its log with it.

One thing does change: **the client address is cleared once an event is more than a year old**, by a job that runs once a day.

Only a request from someone's browser has an address in the first place. Events from directory sync, WorkOS and operators have none, and neither do the domain changes that the **Single sign-on** page finds. Otherlode also leaves it out when it can't tell where a request came from.
