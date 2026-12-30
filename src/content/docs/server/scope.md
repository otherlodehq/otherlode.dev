---
title: Scope and environments
description: Choose the environment, version and recent runs that a page reads, name your environments, and see which runs Otherlode leaves out.
order: 70
---

The scope decides which runs of a service Otherlode reads. Every count, finding and list on a page comes from the runs in scope, so the same method can be never hit in `prod` and busy in `staging`.

A **run** is one process, from start to exit. A restart is a new run, even when you pin the [instance ID](/docs/agent/configuration#service-identity). An **instance** is one service instance ID, and it owns every run that reported under that ID. A count of instances counts each one once, however often it restarted.

## Set the scope

With nothing set, a page reads every run Otherlode holds for the service, across all its environments. You can narrow that in three ways, and a run has to pass every one you set.

| Filter | Parameter | Which runs it keeps |
|---|---|---|
| Environment | `environment` | Runs in that environment. Case and surrounding spaces don't matter. |
| Version | `version` | Runs that reported exactly that version, in the same case. A run that reported no version never matches. |
| Seen within | `active_within_days` | Runs Otherlode heard from in the last so many days, a whole number from 1 to 36500. |

A run that says nothing new still counts as heard from while it is up, because the agent reports on every flush interval.

### In the web app

Every page of a service has the **Environment** picker. The browser remembers the environment you last picked for each service until you sign out.

There is no control for the version or the seen-within window. Add them to the address instead, and they stay set as you move around the service:

```
https://app.otherlode.dev/services/orders?environment=prod&version=2.4.1&active_within_days=7
```

The address holds the whole scope, so a colleague who opens your link sees what you see. The web app ignores an `active_within_days` that isn't a whole number from 1 to 36500.

If the picker shows "(unknown)" after a name, such as `staging (unknown)`, the service has no such environment. It may be misspelled in the address, or deleted. "(not tracked)" means the environment exists but is [past the limit](#a-service-watches-at-most-10-environments). In both cases the page shows an error in place of its list.

### In the read API

Every per-service route takes the three parameters:

```
GET https://app.otherlode.dev/api/v1/services/orders/instances?environment=prod&version=2.4.1&active_within_days=7
```

A bad window gets a `400` with the message "active_within_days must be a whole number from 1 to 36500". An environment or a version the service doesn't have gets a `404` with "environment not found" or "version not found". See the [Read API](api) for each route's other parameters.

## What a version or seen-within filter changes

Otherlode deletes old runs on a [schedule](data-kept#what-otherlode-deletes-on-a-schedule), 30 days after they were last seen by default. It keeps a record of what they showed for each environment, so a finding doesn't come back only because the run that disproved it is gone.

That record is part of a **full read**: one that sets no version and no seen-within window. It may name an environment. On a full read, these stay true after the runs behind them are deleted:

- A method, branch outcome or endpoint that was ever hit counts as hit. It can go [stale](findings#stale), but it is never "never hit".
- A class that ever loaded counts as loaded, and so does a class loaded from a dependency.
- A call that supplied or left out an optional parameter still counts.
- A class the agent [skipped](/docs/agent/classes#skipped-classes), or an endpoint module that [switched itself off](/docs/agent/endpoints#modules-that-switch-themselves-off), still holds back the claims it affects.

A read that names a version or a window leaves the record out and answers for the runs it selects. "Never hit" then means never hit by those runs, so use a full read to decide what to delete, and a filtered one to look at a release.

A branch outcome [without a branch key](dates#capped-dates) has no such record. Once a production run of its environment has been deleted, Otherlode stops calling that outcome never hit on any read.

### A version or seen-within read keeps removed code

When you delete code and deploy, a full read drops that code from the findings once every live run [proves it gone](findings#removed-code), and puts it on the [Removed](inventory#removed) list. A read that names a version or a window keeps it, because the runs it describes had the code. Its Removed list is empty.

## Runs that don't count in full

Some runs that match the scope can't support a finding, or hold findings back. The **Instances** page marks them, and the evidence list on a service's pages counts them.

**Test runs** are never in scope, and never hold a finding back. They only [name the tests](unreached-clusters#test-callers) that call your code.

### Stripped runs

A run is stripped when a collector older than its agent dropped some of its fields, or when it carried fields that Otherlode doesn't know. Otherlode can't tell what it is missing, so it supports no finding, though it still shows on the **Instances** page. That page marks it **Collector older than agent** or **Otherlode older than agent**. Upgrade the collector to the agent's version for the first. For the second, see [A run carried fields Otherlode does not know](troubleshooting#a-run-carried-fields-otherlode-does-not-know).

What a stripped run did see still protects code. While the run is in scope, nothing it hit, called, loaded or referenced is listed as unused or stale. Those findings can return when the run expires. [How findings are judged](how-it-works#a-run-with-dropped-or-unknown-fields-makes-no-claim) lists each case.

### Runs that are not settled

Otherlode doesn't call code unused while a run says that hits are still on their way. A run is not settled when one of these is true:

- It hasn't sent any counts. Every run is in this state until its first flush.
- It says some of its counts are pending, because a collector or proxy refused them or didn't answer.
- It says its application is still starting, and it is live. A run is live until it ends cleanly or misses three flush intervals, or an hour when it sent no interval.

While a run in scope isn't settled, Otherlode makes no zero-count claim about anything that run knows, whatever other runs say. Such code is shown as **counts behind**. Code with hits still counts as hit, and code that the run doesn't know is judged as usual. [Never loaded](findings#never-loaded) has its own version of the rule.

This normally clears by itself within a flush or two of a start. A run that dies with counts pending, or before it sends any, holds its claims back until it [expires](data-kept#what-otherlode-deletes-on-a-schedule). A run killed while starting stops holding them once it is no longer live, as long as it sent some counts and none are pending.

Otherlode can't always know that hits are missing. A process that is killed or crashes loses the hits since the last flush that got through. If a process ends while Otherlode or your collector is down, for example because you deploy during the outage, it loses every hit since the outage began. If nothing it sent said that counts were pending, the run counts as settled. Code or an endpoint that ran only in that time can then read **Never hit** or **Never called**, so check a finding against your outages before you delete the code.

The **Instances** page shows **Starting** for an instance whose current run is still starting, and **An earlier run is not settled** when the cause is an older run.

### Runs that lost their history

A run has lost its history when it keeps reporting but Otherlode doesn't hold what it sent earlier. Its counts then refer to classes Otherlode can't name. There are three ways to get here:

- The process kept running but was silent for longer than the retention period.
- A collector's namespace changed while its agents kept running, so their runs arrived under a different service.
- A collector [with no forward URL](/docs/collector/deploy#try-it-without-forwarding) was given one while its agents kept running. The agents count what it accepted before that as delivered, so they don't send their class names again.

Such a run holds back every zero-count claim of every scope it is in, live or not, until it expires. Restart the application to start a run that reports in full. The old run still holds the claims until it expires, 30 days after it stopped by default. To see findings before then, use a version or seen-within filter that leaves the run out.

A Go run holds back no claim about a JVM class, and a JVM run none about a Go class. If the run is also stripped, it holds both.

The **Instances** page shows **History lost**, or **An earlier run lost its history**, and the evidence list has a **History lost** count.

## Which run describes an instance

An instance can have several runs in scope. The **Instances** page takes its **Latest run**, **Version**, **Environment** and **Ended cleanly** from the one that started last, and its other columns from all of them. The report's `instances.ended_cleanly` and `instances.silent_without_final_flush` use the latest run too. A version filter can hide the instance's real latest run, and the page then describes the latest one that matches.

When runs disagree about something a row can show only once, such as the line a method is on, you see the value from the run that started last.

## How a run gets its environment

An environment is the deployment a run reports from, such as `prod` or `staging`. Two places can name it:

- **The agent**, with its `environment` option or OpenTelemetry's `deployment.environment.name` or `deployment.environment`. [Configuration](/docs/agent/configuration#service-identity) gives the order.
- **The collector**, with `OTHERLODE_COLLECTOR_ENVIRONMENT`. It fills in the environment where the agent named none, unless you [tell it to overwrite](connect#name-the-environment).

The first payload Otherlode receives for a run fixes the run's environment for good. After you change the setting on an agent or a collector, restart the application so that a new run starts in the new environment.

Names are trimmed and lowercased, so `Prod` and ` prod ` are both `prod`. `prod` and `production` are two environments.

A run that names no environment goes in an environment of its own, shown as "not named" in the web app and as `none` in the API. Use `environment=none` to select it. A filter for `prod` never includes it.

## A service watches at most 10 environments

Otherlode watches the first 10 environments that a service's production runs report from. Test runs don't use up the 10. It stores the runs of any further environment but doesn't track them: no finding or count includes them, and a read that names the environment gets a `404` with "environment not tracked".

You can tell in three places:

- The **Services** page counts the environments that are not tracked, and the API lists them in `not_tracked_environments`.
- The agent logs a warning that Otherlode stores the payloads but doesn't track the environment. [What the agent logs](/docs/agent/troubleshooting#otherlode-stores-a-payload-but-does-not-track-it)
- When the agent sends through a collector, the collector logs the warning instead, with the notice `environment-not-tracked`. [What the collector logs](/docs/collector/troubleshooting#otherlode-stores-a-payload-but-does-not-track-it)

The usual cause is an environment name that changes on every start, such as one built from a pod name. Give the agent a fixed name, then email [support@otherlode.dev](mailto:support@otherlode.dev) to have the extra environments deleted. Deleting one frees its place, and the next production run from an untracked environment takes it. Support can also raise the limit.

## Your plan tracks a fixed number of services

Otherlode tracks 2 services on the free plan and 100 on the Team and Enterprise plans. The same name in two namespaces is two services. A service that only test runs reach doesn't use up a place.

It stores the runs of a service over the limit but doesn't track the service, so the service has no findings and no page. You can tell in three places:

- The **Services** page lists it as not tracked. The API lists it in `not_tracked_services`, and every per-service route for it answers `404` with the error `service not tracked`.
- The [agent](/docs/agent/troubleshooting#otherlode-stores-a-payload-but-does-not-track-it) logs a warning that Otherlode stores the payloads but doesn't track the service.
- When the agent sends through a collector, the [collector](/docs/collector/troubleshooting#otherlode-stores-a-payload-but-does-not-track-it) logs the warning instead, with the notice `service-over-cap`.

An agent that builds its service name from a pod name creates a service at every restart and uses up the places. Give it a fixed service name.

To free a place, an admin can [delete a service](data-kept#delete-a-service). To change your plan or ask for a higher limit, email [support@otherlode.dev](mailto:support@otherlode.dev). Each applies at once.

### Which services are tracked

A tracked service keeps its place while it sends production runs. Once it has sent none for 30 days, a service that is waiting can take its place, and the longest silent goes first. If nothing is waiting, the silent service stays tracked.

A waiting service is one that isn't tracked and has sent a production run in the last 30 days. When a place is free, the one whose first production run came earliest gets it. Otherlode checks each time an untracked service sends a production run.

If your limit falls, the services tracked longest keep their places.

A service that gets a place is watched from that moment, and the runs already stored for it join its findings. Its [watched since](dates#watched-since) starts again if it had lost its place before. The dates on its code don't: a method still shows when it was first known and last hit.
