---
title: Dates
description: What the dates on your code mean, how exact they are, what can change them, and how to judge the age of a finding.
order: 80
---

Otherlode dates the code it watches, so you can see how long it has known about a method and when that method last ran. Before you act on a finding, check two things: how long the service has been [watched](#watched-since), and which [environment](#dates-are-kept-for-each-environment) the dates come from.

## What each date means

Every method, branch outcome, endpoint, optional parameter and dependency has three dates:

- **First known** is when a run first reported that the item exists.
- **First hit** is when Otherlode first received a count above zero for it.
- **Last hit** is when Otherlode last saw that count grow.

The web app and the API name them to suit the item:

| Item | First known | First hit | Last hit |
|---|---|---|---|
| Method or branch outcome | **Known since**, `first_known_at` | **First hit**, `first_hit_at` | **Last hit**, `last_hit_at` |
| Endpoint | **Known since**, `first_known_at` | **First called**, `first_called_at` | **Last called**, `last_called_at` |
| Optional parameter | **Known since**, `first_known_at` | **First omitted**, `first_omitted_at` | **Last omitted**, `last_omitted_at` |
| Dependency | **Known since**, `first_known_at` | **First loaded**, `first_loaded_at` | **Last loaded**, `last_loaded_at` |

An item that has never been hit has no first or last hit, and the API sends `null` for both.

**Last loaded** is when a class was last loaded from the dependency, which can be long before the dependency was last used. Most classes load soon after a process starts, so the date tends to follow your restarts. A Go module has no loaded dates, because Go doesn't load classes.

On the **Never initialised** and **Never instantiated** pages, a class's **Known since** is the first known date of the method that decides the finding. A never-loaded class has no dates. A class that failed to load or initialise has [failure dates](#failure-dates) instead.

An instance's **First seen** and **Last seen** follow different rules, which [Instances](inventory#instances) describes.

## Watched since

"Never hit" says little about a service that Otherlode has watched for a week. Code that runs once a month reads as never hit until it runs, so compare any finding with how long the service has been watched. That time is on every page of the service, in amber for the first 30 days, and in the **Watched for** column of the service list. The evidence list on a service's pages adds the date it started.

Watched since is normally when the first payload of an environment's first production run arrived. Each environment has its own, and with no environment picked you see the earliest. A test run never starts it.

It can be later than that, because your plan [tracks a fixed number of services](scope#your-plan-tracks-a-fixed-number-of-services) and a service has [at most 10 watched environments](scope#a-service-watches-at-most-10-environments). One over the limit starts being watched when a slot frees up. A service that loses its slot and gets one again starts afresh. Otherlode stores dates in the meantime, so some code can have dates older than its watched since.

The API gives this date as `watched_since`, on each service and environment in `GET /api/v1/services`, and on the responses of `never-hit`, `stale-hit`, `probes`, `never-initialized`, `never-instantiated`, `endpoints`, `optional-parameters` and `dependencies`. It is `null` when the service or the environment you name isn't being watched.

## How exact a date is

A date is the time a payload reached Otherlode, by Otherlode's clock. The agent sends its counts once every flush interval, 60 seconds by default, so a date trails the event by up to that long, and by more when the agent has to send a payload again.

A last hit, last called, last omitted or last loaded date can trail by up to an hour more, because Otherlode moves it only when the stored date is more than an hour old. First dates don't have this delay.

That is exact enough to tell you how many days or months code has gone unused. Don't use the dates as an audit record of when something ran.

Apart from [capped dates](#capped-dates), an item's dates are always in order: first known, then first hit, then last hit. This holds even when the clocks on your hosts disagree.

The API writes dates in UTC, such as `2026-09-22T23:19:31Z`. Where the web app shows how long ago something was, it rounds down and counts a month as 30 days.

## What can change a date

An item's three dates are **service-wide dates**: each environment of a service has one set, whichever runs and instances they came from. A first date only ever moves earlier, and a last date only ever moves later. Restarts, new instances and payloads sent twice can't disturb them.

- **Filtering by version or seen-within window doesn't change dates.** `version` and `active_within_days` choose which rows you see and what their counts add up to. If you filter to this week's release, a method can still read as known for three years.
- **Removing old runs doesn't change dates.** They outlive every run and instance, so they stay when runs [expire](data-kept#what-otherlode-deletes-on-a-schedule) or are pruned. They go only when an admin [deletes the service](data-kept#delete-a-service), or an operator deletes the environment at your request.
- **Test runs and stripped runs don't set dates.** A run is stripped when a collector older than its agent dropped some of its fields and marked it `fields_stripped`, or when it sent fields Otherlode doesn't know. If only such a run hits a method, its last hit stays where it was.
- **Renaming code starts its dates again.** A method that gets a new name, class or signature is a new method to Otherlode. A branch outcome also starts again when its [branch key](/docs/agent/methods-and-branches#describing-an-outcome) changes, for example because you edited the condition. A dependency keeps its dates when you upgrade it to another version.

## Dates are kept for each environment

Each environment of a service has its own dates. A smoke test that calls a method in staging every day keeps the staging dates fresh and leaves the production dates alone.

Pick an environment to see its dates. With none picked, you get the earliest first date and the latest last date across all of them, so a call in staging can make an endpoint look live when production never calls it.

A read that names an environment the service has never reported from, or one past the limit of 10 watched environments, gets a `404`.

## Capped dates

An asterisk after **Known since**, with the tooltip "Capped to the runs in scope.", means that the row has no service-wide dates. Its dates come from the runs in [scope](scope) instead, so they change with your filters and as old runs are removed. In the API such a row has `dates_capped: true`.

This happens to a branch outcome that has [no branch key](/docs/agent/methods-and-branches#describing-an-outcome), since Otherlode can't recognise it from one build to the next. Everything else has service-wide dates, which none of that affects.

- A capped first date can be later than the true one. The code is at least as old as the date says.
- A capped last date can be earlier than the true one. It can't prove that the code has gone stale.

An outcome without a branch key also stops being listed as never hit once any production run of its environment has been removed, because that run may have held its only hit. New runs don't bring it back. Only deleting the environment clears this. With no environment picked, a removed run in any of the service's environments has this effect.

### How a filter treats a capped row

When a filter can't tell whether a capped row belongs in the list, it leaves the row out and counts it. The **Never hit** and **Stale hit** pages show the count, for example "2 condition paths were left out because their dates are not known for the whole service." In the API it is `capped_hidden`, which counts across every page of results.

| Filter | What happens to a capped row |
|---|---|
| **Known for at least (days)**, `known_for_days` | It is listed when its first known date is old enough, since the true date is older still. Otherwise it is left out and counted. |
| **Stale after (days)**, `days` on `stale-hit` | It is always left out, and counted if it would have been listed. |

`never-hit` also counts the outcomes it leaves out because a production run was removed, even when you set no filter. `dependencies` and `endpoints` return `capped_hidden` too, but their rows have service-wide dates, so expect 0.

## Filter by date

| Filter | API routes | What it does |
|---|---|---|
| **Known for at least (days)**, `known_for_days` | `never-hit`, `never-initialized`, `never-instantiated`, `unreached-clusters`, `dependencies`, `endpoints` | Keeps items first known at least that many days ago. Off by default. |
| **Stale after (days)**, `days` | `stale-hit` | Keeps items last hit more than that many days ago. The default is 30. |
| **Stale after (days)**, `days` | `endpoints` | Splits called endpoints into `live`, called within that many days, and `stale`, last called before that. The default is 30. |

Each takes a whole number from 1 to 36500. The days count back from the page's **As of** time, `as_of` in the API. That is when Otherlode worked out the result, which can be a few hours ago when the page comes from a [stored snapshot](how-it-works#the-report-and-finding-pages-are-read-from-stored-snapshots).

## Failure dates

A class that [failed to load](/docs/agent/classes#failed-to-load) or [failed to initialise](/docs/agent/classes#failed-to-initialise) has two dates of its own. Like other dates, they are arrival times, kept for each environment.

| Web app | API | What it is |
|---|---|---|
| **Failing since** | `first_failed_at` | When a run first reported that the class failed. |
| **Last failed** | `last_failed_at` | When a run last reported it. |

`failing_for_days` is the number of whole days from `first_failed_at` to `as_of`. All three are `null` when no environment in scope holds a failure date for the class. That is the case for a class that failed to initialise only because its supertype did.

These dates are a history, and they stay after the problem is fixed. A class is listed as failed to load only while no run in scope has loaded it, and as failed to initialise only while no run in scope has initialised it.

For a dependency with the status **Failed to load**, each reference from a failed class shows that class's first failure date, such as "Failed to load since 22 Sep 2026". The API calls it `failed_since`. A reference from a class that failed to initialise has no date.

## Times that are not arrival times

Two times in the API say when Otherlode did something itself:

- `as_of`, shown as **As of**, is when it worked out the result you're reading.
- `last_failed_at` in a `202` answer, which you get while a snapshot is being prepared, is when Otherlode last tried to compute that snapshot and failed. It has nothing to do with a class's **Last failed** date, which uses the same field name.
