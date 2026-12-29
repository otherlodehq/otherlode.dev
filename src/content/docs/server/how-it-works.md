---
title: How findings are judged
description: How far to trust a finding, how counts add up across runs, which code and which runs Otherlode makes no claim about, and how far a page can trail your data.
order: 140
---

This page is for the moment before you delete something. It explains what a finding rests on, when Otherlode decides it can't tell, and how old the answer on a page can be. [Findings](findings) lists what each finding claims.

## A finding is a lead to check, not a verdict

Otherlode never says that code can be deleted. It says that across the runs in scope, a method never ran, an endpoint was never called, or a class never loaded. A job that runs once a quarter, a failover path and an error handler for a rare outage all read as unused until the day they matter, and Otherlode can't know which of those you have.

So read a finding together with how long the service has been [watched](dates#watched-since), and which environments reported.

When Otherlode isn't sure, it makes no claim. It would rather miss some dead code than have you delete a method that was in use. Most of this page is about where that line falls.

## How counts add up

A run is one process of one instance. A restart is a new run, even under the same instance ID, and each run's counts are kept apart from every other's.

An agent sends each count as the total since its process started. Within a run Otherlode keeps the largest total it has received, so a payload that arrives twice or out of order changes nothing. Across runs it adds the totals up: a method hit 40 times by one run and 12 by another shows 52 hits.

A count can be low, because a process that dies takes with it whatever it hadn't sent. It is never too high.

Where a number counts instances, an instance that restarted ten times counts once.

## Which runs a finding reads

A finding reads the production runs in [scope](scope). Test runs are left out, so a test that calls a method doesn't hide that production never does. See [test runs](/docs/agent/test-runs) for how an agent marks one.

Changing the scope changes the answer. If you filter to one version, or to instances seen in the last 7 days, "never hit" means never hit by those runs.

A **full read**, one with no version and no seen-within filter, also takes into account what the service has recorded about runs that have since been deleted. Code that was ever hit counts as hit, however long ago, and is listed as [stale](findings#stale) once its last hit is old enough. Use a full read to decide what to delete.

There is one exception. A branch outcome [without a branch key](dates#capped-dates) has no such record, so Otherlode makes no never-hit claim about it once a production run of its environment has been deleted.

## Some code is stored and shown, but never judged

A zero is evidence only when the code would have run if it was in use. These kinds of code are kept out of every claim, even when they are dead:

- **Inline code.** The body of an inline function runs at the place that calls it, so the method's own count stays near zero however often the code runs.
- **Generated code.** A compiler writes methods such as an enum's `valueOf` whatever you do, so a finding gives you nothing to delete.
- **Routine outcomes.** Some conditions have an untaken path that isn't worth your time, for example a null default that is never null.
- **Unread shapes.** The code looks like compiler output, but matches no shape the agent has read. A newer agent may recognise it, as compiler output or as your own code.

If any run in scope marks a piece of code this way, no run's zero counts against it. The report shows how many rows were left out. [Methods and branches](/docs/agent/methods-and-branches) explains what the agent marks.

## A zero count needs a run that could have seen the code run

Sometimes a zero says more about the run than about the code. Otherlode holds the claim back in these cases:

- **The run's counts may still be on their way.** The code reads **Counts behind** until the run [settles](scope#runs-that-are-not-settled).
- **The run couldn't tell whether the class failed.** The agent didn't see every rejection by the JVM's verifier, couldn't place a failure in a class, or left the class's static initialiser running. The code reads **Without evidence**, unless another run that knows it is evidence.
- **A run skipped the class.** A skipped class sends no hits, so no run's zero counts against it. On a full read this lasts after the run that skipped it is deleted. The code reads **Without evidence**.
- **A run lost its history.** It holds back every zero-count claim in its scope [until it expires](scope#runs-that-lost-their-history).

[Without evidence](findings#without-evidence) has the full rules. The report counts what it held back, so its figures still add up.

## Classes that never loaded, or failed

A class that never loads sends nothing, so it looks the same as a class that doesn't exist. Otherlode calls a class never loaded only when all of these hold:

- A complete static baseline declares the class. That is the agent's inventory of the classpath, and it is complete once every part of it has arrived.
- No run in scope mentions the class anywhere else. On a full read, no production run has ever loaded it in the environments in scope.
- No live run that could have loaded it is still unsettled, and no run that lost its history could have.

A service with no complete baseline has an empty **Never loaded** list. That means there is no evidence, and says nothing about your classes. The report's count of instances with a complete baseline tells the two apart. `otherlode-go` sends no baseline, so no Go class is ever called never loaded. See [Never loaded](findings#never-loaded).

A class that **failed to load** or **failed to initialise** is never dead code. Something is wrong with the deployment, such as a missing dependency or a static initialiser that threw, and its methods could never have run there. Otherlode lists it under [Failed to load](findings#failed-to-load) or [Failed to initialise](findings#failed-to-initialise) and keeps it out of the never-hit, class and cluster findings. Hits it recorded still stand. If any run in scope did load or initialise the class, or on a full read any production run ever did, it is judged from the runs where it worked. A dependency that only such a class references gets the status **Failed to load** or **Failed to initialise**, and needs a review before you remove it.

## Removed code is kept out of the findings

After a deploy that deletes code, the old runs stay in scope until they expire, and they would show the deleted code as unused. So on a full read, Otherlode leaves out code that every live run of the environment proves absent, and lists it on the [Removed](inventory#removed) page. If the code comes back in a live run, it leaves that list and keeps the dates it had.

Some runs can't prove anything absent, so code you have deleted can stay in the findings for a while. [Removed code](findings#removed-code) says what counts as proof and what holds a removal back.

A read that names a version or a seen-within window describes runs that had the code, so it shows removed code as usual.

## A run with dropped or unknown fields makes no claim

A run is **stripped** when Otherlode didn't get everything its agent sent. That happens when a collector older than its agent has redaction on, since it drops the fields it doesn't know, or when an agent newer than Otherlode sends fields Otherlode doesn't know. A missing field can be one that Otherlode judges by, so a finding built on the run could be confident and wrong.

Otherlode stores a stripped run and shows it on the [Instances](inventory#instances) page, labelled **Collector older than agent** or **Otherlode older than agent**. It adds no method, class or endpoint to a finding, and its zeros support no claim. Once the collector is upgraded, or Otherlode reads the new fields, the next run counts.

What a stripped run saw happen still holds claims back:

| The stripped run | So Otherlode doesn't say |
|---|---|
| hit a method or branch outcome | that it was never hit, or is stale |
| called an endpoint | that it was never called, or is stale |
| loaded a class | that it was never loaded |
| loaded a class from a dependency | that the dependency is **Unloaded** |
| reports a reference to a dependency | that the dependency is **Unreferenced** |
| hit the method that references a dependency, or loaded the class that does | that the dependency is **Unreached** or has **No live reference** |
| hit a method with an optional parameter | that the parameter was never supplied |
| hit an omission of an optional parameter | that the parameter was always supplied |
| hit a class's static initialiser, constructor or instance method | that the class was never initialised or never instantiated |
| hit a method in an unreached cluster | that the method is part of the cluster. Code that the method calls can still be. |

A dependency held back this way reads **Loaded**. When a class loses its never-initialised or never-instantiated finding, its other methods with no hits show as rows of their own on **Never hit**, apart from its constructors. So do the branches and lambdas that were grouped under a method the run hit.

This lasts while the run is in scope, so a claim can return when the run expires.

## The report and finding pages are read from stored snapshots

So that a large service opens fast, Otherlode works out the results that people open most in the background and stores them as a **snapshot**. **As of**, on each page and in the evidence list, says when the result was worked out.

A page can trail what your agents have sent:

| | Team and Enterprise plans | Free plan |
|---|---|---|
| Findings | up to about 20 minutes | up to about 6 hours |
| Counts and dates, such as hit totals and last hits | up to about 2 hours | up to about 6 hours |

In the first 24 hours after Otherlode starts [watching](dates#watched-since) a service, the free plan trails by no more than the other plans. Either can trail by more while Otherlode has a backlog.

Otherlode looks for snapshots to refresh every 5 minutes. It refreshes a service whose findings have changed at most once every 15 minutes, or every 6 hours on the free plan after a service's first 24 hours. A hit on code listed as never hit waits for that interval, so the code can stay on **Never hit** for that long. Some changes don't wait on any plan: a new production run, a run that [settles](scope#runs-that-are-not-settled) or whose counts fall behind, a run that ends or misses three flush intervals, and a complete list of a run's classes. A service with no changes is still refreshed every 2 hours, or every 6 on the free plan.

### Which scopes have a snapshot

- All environments together.
- Each environment the service watches. One past the [limit of 10](scope#a-service-watches-at-most-10-environments) has none.
- Each of the 3 newest versions in an environment. The newest is the one whose latest production run started last.

All of a service's snapshots are refreshed together, so they share one **As of**. Every finding and inventory page reads the snapshot, and so do the overview's graph and a class's page. The exceptions are **Instances** and the calls in the graph, which are always worked out as you open them.

### Pages worked out as you open them

Any other scope is worked out when you open the page, from the data at that moment. That covers an older version, a version with no environment, any seen-within window, and a service or environment that only test runs have reached. The same goes for **Never hit** and **Unreached clusters** whenever **Known for at least (days)** is set.

Such a page is slower on a large service, and it can differ from a count in the panel by what has arrived since the snapshot. It can also fail to load when Otherlode is busy or the scope is too large. Otherlode works out one at a time on each server:

- A read that has waited 20 seconds for its turn gets a `503` with `Retry-After: 5`.
- A read that hasn't finished after 54 seconds gets a `504`.
- A scope too large for the server's memory gets a `422`.

A call graph can also be too large to work out this way and still be in the snapshot, which allows a larger one. See [live reads](api#live-reads) for what to do about each.

### When a page says "Computing…"

A new service, environment or version has no snapshot until the next refresh. Sometimes every scope is without one for a while, because Otherlode has changed how findings are judged. Until the snapshot is ready, the page says "Computing…", and the panel leaves out the counts that come from it. The page checks again every 30 seconds, so you can leave it open.

If the last attempt failed, the page says "Last refresh failed" and when. Otherlode tries again within minutes when a retry might fix it, such as after a lost database connection, and otherwise after an hour. A failure affects all of a service's scopes, so another one can say "Computing…" for that hour. A snapshot that already exists stays as it was.

## Dates are the time a payload reached Otherlode

A date trails the event by up to one flush interval, 60 seconds by default, and by more when the agent has to send a payload again. A last-hit, last-called or last-loaded date can trail by up to an hour more. [Dates](dates) covers what each date means and what can change it.
