---
title: Unreached clusters and the code path graph
description: How to read a cluster of code that nothing reaches, what each kind of root means, and how to find your way around the code path graph.
order: 100
---

Unused code tends to come in groups. One method that nobody calls may be the only caller of five others, and those are only worth deleting together. An unreached cluster is such a group: the never-hit methods that would have no caller left if you deleted one root.

The **Unreached clusters** page lists the groups. The code path graph on a service's overview shows where they sit among the code that does run. The agent records the calls that both are built from, and its docs explain [how a cluster forms](/docs/agent/call-graph#how-a-cluster-forms).

## Read a cluster

**Root** is where to start: the method, condition path or class to look at first. [Root kinds](#root-kinds) says how strong the case is for each. If the root names the methods it is "reached from", those methods do run. They call it, or they create something it belongs to: in Go, a method can be reached from a function that only turns its type into an interface value.

**Members** counts the methods in the cluster, including the root when it is a method. **Never loaded** counts the classes in it that never loaded. **Routes** lists the endpoints that the root handles.

Open a row to see everything in the cluster. A class that the cluster holds completely is listed once, such as "LegacyRates, never loaded, 1 method", in place of its methods. Below that are the [tests](#test-callers) that call the cluster, since you would delete those too. A row shows up to 200 methods, 200 whole classes and 200 test calls, and **Members** always gives the full count.

**Root hit in** names your other services that ran the root, when [two services share the code](findings#code-that-another-service-runs). It doesn't check the other members, so open each one you doubt in the graph.

Static initialisers aren't listed as members, and neither is the constructor of a class that nothing constructed, such as the private constructor of a utility class.

Before you delete a cluster, go through [Before you act on a finding](findings#before-you-act-on-a-finding).

### Root kinds

| Root kind | What it means | What to make of it |
|---|---|---|
| **uncalled** | Nothing in scope calls the method, and there is no sign that anything else does. | The strongest case for deletion. |
| **called only by tests** | The same, except that your tests call it. | Delete it together with its tests. |
| **called from outside scope** | Nothing in scope calls the method, but a framework or library may. The label says why, such as "annotated @EventListener". | Find out whether anything still triggers it. |
| **branch never taken** | One path of a condition never ran, in a method that did run. | Delete that side of the condition. |
| **class never loaded**, **class never initialised**, **class never instantiated** | The class has [that finding](findings#never-loaded). | Decide about the class as a whole. |
| **reached from hit** | A method that runs refers to this one, and no untaken condition explains why it was never called. | Don't treat it as dead. Read the methods it names. |
| **callers not recorded** | A Go method that may have a caller the agent didn't record. | See [below](#go-methods-with-callers-not-recorded). |

The agent's docs say more about [each kind](/docs/agent/call-graph#root-kinds) and about [outside callers](/docs/agent/call-graph#outside-callers), and [the Go page](/docs/go/call-graph#outside-callers) explains the Go labels: "set in var example.com/demo.handlers", "set in a package variable", "named by //go:linkname" and "in a package with assembly". An outside caller changes only the label, and only a method root has one. The method is still never hit, and it can still be a member of another method's cluster.

### Go methods with callers not recorded

By default, a Go run doesn't promise that it recorded every call. A never-hit Go method may then have a caller nobody knows about, so Otherlode doesn't put it in a cluster under another root. Each such method is a root of its own, as **callers not recorded**, unless it has an outside caller or is called by code that ran or may have run.

Set [`OTHERLODE_CALL_EDGES_RECORDED=true`](/docs/go/call-graph#marking-call-edges-as-recorded) on every instance of the service to get proper Go clusters. One Go run in scope without it affects every Go method, and so does one [stripped](scope#stripped-runs) run of any kind. JVM methods aren't affected.

Turning the setting on doesn't change the clusters straight away. The runs from before you set it are still in scope, and they hold the clusters back until they [expire](data-kept#what-otherlode-deletes-on-a-schedule), 30 days after they were last seen by default. **Go call edges** in the evidence list, in the top bar, counts the instances with such a run. To see the new clusters sooner, give the new build its own version and add `?version=` with it to the address, as in [Set the scope](scope#in-the-web-app).

### Test callers

If you send Otherlode your [test runs](/docs/agent/test-runs), a cluster names the tests that call it, such as `PayTest.refunds (line 31)` or, for Go, `TestPlace (line 12)`. Test runs never make code count as used, and they don't change which methods are in a cluster. The tests come from all of the service's test runs, whatever the scope. If **Test runs** in the evidence list reads "none", no tests are shown.

Open one of the cluster's methods in the graph, and **Called by tests** names the tests that call that method. When the cluster has more than the 200 test calls that Otherlode lists, a line says how many are left out.

A test class is one that no production run has ever loaded or reported, or named in its [class listing](/docs/agent/classes#the-class-listing), in any environment, tracked or not. A caller in any other class isn't shown as a test.

A root is **called only by tests** when a test calls it, no production run in scope does, it has no outside caller, and Otherlode has read all of the production code in scope. Otherwise a class that never loaded could be calling it too. The root then stays **uncalled**, and the row says "Tests call it. No run in scope has a complete list of its classes, so a caller that never loaded is not checked."

For Java, a complete list means that at least one run in scope sent a complete [static baseline](/docs/agent/classes#enable-the-baseline), and that no run in scope has a class listing with a class that its own baseline lacks. A run without a baseline is checked against the baselines of the others. Agents up to 0.1.3 leave the jars inside a Spring Boot jar out of the baseline, so an application with modules packed that way needs a later agent. A Go agent records the calls of every package it instruments, including code that never ran, so a scope with only Go runs needs no baseline. One settled run in scope that [recorded its calls](#go-methods-with-callers-not-recorded) and skipped no class is enough.

## Filter the clusters

**Class** keeps clusters whose root's class name contains your text, in any letter case. It doesn't trim the clusters it keeps.

**Known for at least (days)** ignores code that is newer than that, and works the clusters out again without it. So a cluster can shrink, split or change its root, and the page can list fewer clusters than the panel counts. Never-loaded code has no dates, so it always stays in. In the API this is `known_for_days`, and a bad value gets the error "known_for_days must be a whole number from 1 to 36500".

The [scope](scope) changes clusters in the same way, because a different set of runs has different hits.

## What is left out

Clusters hold only code that could be a [finding](findings#what-every-finding-shares) by itself. So they leave out inline and generated methods, unread shapes, routine outcomes, classes that failed to load or initialise, and code that Otherlode makes no claim about because its counts are behind or without evidence. Calls through a generated method are followed to the code it calls.

Some never-hit code is in no cluster, although it is on the **Never hit** list:

- **A method called from two clusters.** Deleting one root would leave it with a caller.
- **Methods that only call each other in a loop.** Nothing leads to them, so there is no root.
- **A method called from code that may have run**, such as a class the agent skipped, or behind a condition path whose counts are behind, without evidence or withheld.
- **A condition path or class with nothing else behind it.** Its own finding already says everything.

## A graph too large

If you see `The call graph is too large to resolve.`, Otherlode stopped before it worked out the clusters. It doesn't mean that there are none. This happens to services with very many calls through interfaces that have hundreds of implementations.

- The **Unreached clusters** page and the code path graph show that sentence, and the panel has no count beside **Unreached clusters**.
- Every other finding, count and page works as usual.
- In the [API](api), the report's `unreached_clusters` has the `state` `graph_too_large` and `null` counts, and `/unreached-clusters` answers `422`. The call-edge routes answer `422` too, unless only the calls from your tests pushed the clusters over the limit.

Otherlode tries again at every refresh, so this ends when the graph is small enough. Pages worked out when you open them have a lower limit than the [stored ones](how-it-works#the-report-and-finding-pages-are-read-from-stored-snapshots). If you see the sentence with a version or seen-within filter, or with **Known for at least (days)** set, try without it. Otherwise [tell us](troubleshooting#the-call-graph-is-too-large-to-resolve).

## The code path graph

The graph shows what runs from each way into your service. Use it to see how a piece of unused code connects to the code around it.

It starts from two kinds of root:

- **Endpoints**, except [outside routes](findings#outside-routes).
- **Entry methods**: methods that run although no endpoint and no method that runs calls them. Something outside the graph starts them, such as `main`, a scheduler or a message listener.

From each root it follows the calls, down to code that never ran. Code that no root leads to isn't drawn until you ask for it, by [highlighting a cluster](#find-code-in-the-graph) or following a **Graph** link.

The graph shows 50 roots at a time and up to 500 methods, the ones closest to those roots. A line above it tells you when there is more, such as `Roots 1–50 of 4,245` or `500 of 25,400 methods`. The address holds what you are looking at, so you can share a link to it.

### What the colours and lines mean

| Status | Meaning |
|---|---|
| **Live** | The code was hit within the last 30 days, or the number you set in **Stale after (days)**. |
| **Stale** | It was hit, but not since then. |
| **Never hit** | It was never hit. |
| **Never loaded** | Its class [never loaded](findings#never-loaded). |
| **Not judged** | Otherlode [makes no claim](findings#what-every-finding-shares) about it: inline code, routine outcomes, and code whose counts are behind, without evidence or withheld. It also covers a handler outside your include packages with no hits, and stale code whose [dates are capped](dates#capped-dates). |

Code can be live or stale with a hit count of 0. The hits then came from runs that have expired. Otherlode [keeps that record](scope#what-a-version-or-seen-within-filter-changes), and a read with a version or seen-within filter leaves it out.

| Line | Meaning |
|---|---|
| Solid, with an arrowhead | A call, or an endpoint's link to its handler. |
| Dashed: **Virtual call** | A call through a type that can be overridden. It is drawn to every override Otherlode knows, so not every target need have been called. |
| Dotted, with no arrowhead: **Creates** | The method makes a lambda or a [body class](/docs/agent/call-graph#body-classes) that something else runs. |

A class's frame stands for its static initialiser, so an arrow to the frame is what initialises the class.

An endpoint reads "Never called" when its handler was never hit. If the handler isn't a method Otherlode judges, such as a framework's own class, the endpoint's status on the [Endpoints](inventory#endpoints) page decides. An endpoint whose status there is **Counts behind**, **Without evidence** or **Not judged** never reads "Never called".

### Filters

**Status** keeps the roots you care about:

- **Never called endpoints**.
- **Roots with unreached clusters**: roots with a cluster somewhere below them.
- **Stale roots**: endpoints and entry methods that ran before, but not within **Stale after (days)**.

**Search** keeps a root when its text matches the root or anything below it: a route, a verb, a class or a method, or a file such as `CheckoutServer.kt`. It covers everything a root reaches, including code past the 500 drawn, and draws the path from the root to the match. If the page has no stored snapshot, the search starts when you press Enter or leave the field.

### Find code in the graph

- **Graph** on the **Unreached clusters** page highlights that cluster. You can also click its root in the graph.
- **Graph** on **Never hit** or **Stale hit** opens that method, with everything it calls, and highlights its cluster if it has one.

Both are drawn beside the roots you have filtered to, even when none of those leads there. **Clear** goes back to the filters alone. A method can have no highlight because it is [in no cluster](#what-is-left-out), or because it is past the 200 methods listed for a very large one.

Click an endpoint or a method to open its details. **Calls** there lists every caller and callee, including those the graph doesn't draw. For a lambda or an anonymous class, **Created in** names the method in your source that it comes from.

### When there is nothing to draw

| Message | Why |
|---|---|
| "No run in scope." | No run matches the [scope](scope). |
| "Nothing judged." | Every run that matches is [stripped](scope#stripped-runs). |
| "No endpoints or entry methods to draw" | Runs are in scope, but none reported an endpoint or an entry method. If the agent saw a framework it doesn't cover, or an endpoint module switched itself off, that is listed here too, such as "A grpc-java server started". See [Framework markers](inventory#framework-markers). You also get this message when the service's report failed to load. |
| "No root matches the filters." | Your **Status** or **Search** rules out every root. |

### The class page graph

A class's page draws a smaller graph: the class's methods and conditions, the endpoints it handles, and its direct callers and callees. It goes no further and has no filters. The rest of the page is described under [The class page](inventory#the-class-page).
