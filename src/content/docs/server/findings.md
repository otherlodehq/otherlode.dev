---
title: Findings
description: What each finding in a service's panel claims, what it needs before it can claim anything, what it leaves out, and what its page filters and shows.
order: 90
---

A finding is a claim that some code, route, parameter or dependency looks unused. This page describes each finding: the claim, the runs it reads, what it needs, what it never counts, its filters and its columns.

For why Otherlode judges this way, read [How findings are judged](how-it-works). For the data the agent observes, see [Classes](/docs/agent/classes), [Methods and branches](/docs/agent/methods-and-branches), [Endpoints](/docs/agent/endpoints) and [Dependencies](/docs/agent/dependencies).

## What every finding shares

Every finding follows the same six rules.

- **A finding is a lead, not a verdict.** A zero count means no run you sent has seen the code run. It does not prove nobody needs the code. A service that has reported for less than 30 days shows its watched time in amber in the top bar. Code that runs weekly or monthly reads as never hit until it runs. Check a finding against how long the service has been watched. See [Dates](dates).
- **A finding covers judgeable code only.** Otherlode stores code it cannot judge, and shows it, but never counts it in a finding. Inline methods, generated methods, routine outcomes and unread shapes are not judgeable. A routine outcome includes the side of a Go error check that only passes the error up, and a generated method includes every Go function in a file with Go's generated-code header. An endpoint is judgeable unless its framework module switched itself off. A class is judgeable when at least one of its declared methods is not inline, not generated and not an unread shape.
- **A finding reads production runs only.** It reads the runs that pass the page's [scope](scope). It leaves out test runs, which exist to name the tests that call code (see [Unreached clusters](unreached-clusters)). It also leaves out every stripped run: one sent through a collector older than its agent, which drops fields Otherlode judges by, or one that carried fields Otherlode does not know. The run still keeps code off the lists that say it never ran: a method or branch outcome it hit is not never hit, a class it loaded is not never loaded, and an endpoint it saw called is not never called. Such a method or endpoint is not listed as stale either. A dependency the run loaded a class from is not unloaded. A dependency the run reports a reference to is not unreferenced. A dependency whose referencing method the run hit, or whose referencing class it loaded, is not unreached and has no dead reference, whether the judged runs know the reference or only the run reports it. Such a dependency reads as loaded. An optional parameter is not never supplied when the run hit its method, and not always supplied when the run hit an omission of it. A class whose `<clinit>`, constructor or instance method it hit loses its never-initialised or never-instantiated finding, and its other methods with no hits, apart from its constructors, then show as never-hit rows. Branch sites and lambda bodies that were grouped under such a method show as rows of their own. A method it hit leaves its unreached cluster, and the code that method calls gets no root from it. This lasts only while the run is in scope, so a claim it held back can return when the run expires. The **Instances** list marks that run with the badge **Collector older than agent** or **Otherlode older than agent**, and the top bar's evidence list shows the **Stripped runs** fact. Upgrade the collector to the agent's version so new runs count. For **Otherlode older than agent**, see [A run carried fields Otherlode does not know](troubleshooting#a-run-carried-fields-otherlode-does-not-know).
- **A zero-count claim needs every run that knows the code to be settled.** A run is settled when a delta batch from it has arrived, its newest payload says no counts are pending, and it is not a run that says it is starting and is still live. A run that sent only a manifest is not settled, and neither is one whose counts a collector or proxy refused. A run that is starting holds claims back only while it is live, so a pod that was killed while it started holds nothing once its live deadline has passed, and the counts it delivered stand as evidence. A run that died with counts pending keeps holding claims back. A run that lost its history holds the claims of every scope it is in, live or not, except a claim about a class of the other platform, Go or the JVM. Otherlode loses a run's history when it removes the run's row while the process goes on running, for example after a silence longer than the retention period. The run's later counts then name classes that Otherlode has no record of. The held claims return when the run leaves the scope, which is when it expires. Restarting the application starts a new run that reports in full, but it does not release the hold. When a run in scope that knows a method, a condition path, a class, an endpoint, an optional parameter or a dependency is not settled, the finding makes no zero-count claim about it, since the hits that run has not delivered could be the ones that ran. Code with hits is hit, whichever run counted them, and a run that does not know the code holds nothing back. The claim returns when the run is settled. The **Instances** page and the top bar's evidence list (the **Counts behind** fact) name the runs that are not settled. [Scope](scope#runs-that-are-not-settled) covers it.
- **A zero-count claim needs a run that is evidence.** A run is evidence about a class when it is watched, has no verification failure it could not place, did not fail the class and did not leave the class's static initialiser running. When no run that knows the code is evidence, the finding makes no claim. A class that a run skipped supports no zero-count claim in any run, and a full read, one that names no version and no seen-within window, remembers the skip after the run expires. [Without evidence](#without-evidence) covers it.
- **A full read leaves out removed code.** Code, an endpoint or a dependency that every live run of the environment proves absent is on the [Removed](inventory#removed) list and in no finding. See [Removed code](#removed-code).

Code that is stored but not judged still shows where it is useful. The overview counts the methods and condition paths in unread shapes, names the agent versions that sent them, and gives a count for each family of compiler output the agent has not read, such as "Scala case-class plumbing" or "string switch lowering". Routine outcomes are listed on request, as [Never hit](#never-hit) describes.

### Without evidence

A zero count is a claim only when a run that could have seen the code run is evidence for it. Otherlode withholds the claim, and counts the code apart as **without evidence**, in these cases:

- The run's agent could not see the verifier's rejections, so the run shows as unwatched. The verifier may have rejected any class of that run with no hits.
- The run reported a verification failure it could not place in a class. Any class of that run with no hits may be that class.
- The run failed the class, or the class failed to initialise in scope.
- The class's static initialiser is still running in the run: its entry probe counted, and neither its returned probe nor its threw probe did.
- A run in scope skipped the class, or, on a full read, the environment has ever had a run skip it. The agent reports a skipped class by name and sends no hits for it, and the hits it did not send could be the ones that ran. Every other run's zero count for that class is withheld too, even when that run is evidence. A Go run can skip a whole package, and that skip covers every Go type and source file of that package, but none of a sub-package. The skip is kept for each environment, so on a full read it lasts after the run that skipped the class expires. A read that names a version or a seen-within window weighs only the skips of the runs it selects. Deleting the environment or the service clears the record. See [Skipped classes](/docs/agent/classes#skipped-classes).

A claim needs at least one evidence run among the runs that know the code, so one unwatched instance does not silence the others. Hits still stand, and a run that does not know the code is not asked. A run that is not settled holds a claim back as **counts behind**, and that wins over **without evidence**, since its counts may still arrive.

The rule covers every zero-count claim, which means never-hit methods and condition paths, class findings, never-called endpoints, always-supplied optional parameters and dependencies. A skipped class is the exception for endpoints. The agent counts an endpoint's calls apart from its handler class's probes, so a skipped handler class loses no calls and a never-called endpoint stays a claim. A skipped class also withholds the stale hits and the never-supplied parameters of its methods, which no other case does. The report counts the methods, condition paths, endpoints and dependencies it withholds in their `without_evidence` figures. A method, a condition path or an endpoint with no hits reads as possibly run, not as never hit. An endpoint reads **Without evidence** and a dependency reads **Without evidence** where the status they would take rests on such a zero count. The overview states them, such as "4 methods, conditions and endpoints without evidence", and counts the instances behind them, such as "1 instance with the verifier unwatched", "1 instance with an unplaced verification failure" or "1 instance skipped a class". It also counts the skipped classes with code in scope, such as "2 skipped classes". That line counts every such class that has code in scope, including one whose skipping run has expired, and the instance line counts only instances whose skipping run is still in scope. [Troubleshooting](troubleshooting#a-method-or-endpoint-reads-without-evidence) says what to look at.

### Counts in the panel

The counts beside **Not seen in production**, **Never hit**, **Never called**, **Never supplied**, **Never loaded**, **Failed to load**, **Failed to initialise**, **Never initialised**, **Never instantiated**, **Unreached clusters**, **Unused dependencies**, **Dependencies failed to load**, **Dependencies failed to initialise**, **Instances**, **Dependencies**, **Absent references** and **Removed** come from the report. With a threshold set, the count beside **Not seen in production** comes from the two lists the threshold applies to, as [The count in the panel](#the-count-in-the-panel) says. The count beside **Removed** is the sum of the report's four removed counts. For most scopes the report is read from a snapshot, which can trail the data by up to about 20 minutes, or about 6 hours on the free plan. Every page with a count in the panel, apart from **Instances**, is read from the same snapshot, so its count matches its page. The Removed list is part of that snapshot, so it agrees with those findings. While the report is being prepared, those counts are left out. The counts beside **Stale hit**, **Classes**, **Endpoints** and **Unclassified** are read with each page's scope, and days for **Stale hit**, the way the page is: from the snapshot when the scope has one, and worked out when you read when it has none. See [the report's snapshot](how-it-works#the-report-and-finding-pages-are-read-from-stored-snapshots).

**Failed to load**, **Failed to initialise**, **Dependencies failed to load** and **Dependencies failed to initialise** appear only while their count is above zero. The dependency counts show a trailing `~` while the dependency listing is incomplete, which means the count may change. See [Unused dependencies](#unused-dependencies).

Otherlode reads no load failure or initialisation from a Go run. When the runs in scope that Otherlode judges are all Go runs, the panel has no **Failed to load**, **Failed to initialise**, **Never initialised** or **Never instantiated**. It also has no **Never loaded** while none of those runs holds a complete scan. A link to one of these pages still opens it.

### Removed code

A deploy that deletes code leaves the old runs behind until they expire, 30 days by default. A finding taken over those runs would list the deleted code as unused. So Otherlode keeps removed code out of every finding, the code path graph, the clusters and every total, on a full read. A full read names no version and no seen-within window, and it may name an environment. The code is on the [Removed](inventory#removed) list instead, with the date the last run that held it stopped.

A **live run** is a run that has not ended cleanly and has not been silent for more than three of its flush intervals. The flush interval is the `flush_interval_seconds` the agent sends. A run that sent none stays live for removal until it ends cleanly or expires. For holding a never-loaded claim back, it stops being live after an hour of silence. When no run of an environment is live, the runs that were live when the last one stopped judge the environment, so a service that is switched off keeps its newest picture. A run that never delivered a batch of counts, stopped while it was starting, or lost its history is skipped when those runs are picked. If it started after the first of them, nothing it reported reads removed: not a class its listing names, finished or not, a class it loaded, or its methods, routes and dependencies.

A live run proves a thing absent in one of these ways. Absence from a probe manifest proves nothing, since a class may not have loaded yet.

| Thing | Removed when |
|---|---|
| A class | Every live run's complete [class listing](/docs/agent/classes#the-class-listing) does not name it, the run's include rules cover it, an earlier listing in the environment, from a run that is not stripped, named it, and a run that is not stripped loaded it or a complete baseline declared it. |
| A method, with its optional parameters, overloads and class findings | Its class is removed, or the run's record of the loaded class lacks the method. |
| A branch outcome | Its method is removed. An outcome with a branch key is also removed when no live record of its method has the key, every live record of the method probes its branches with none keyless, and the outcome is not an inlined copy. |
| An endpoint | Every handler an old run named for it is removed, and no live run reports it. An old run that is not stripped declared it at registration, and no old run found it at dispatch. Every live run has declared a route of each framework that declared it, and of each framework any live run declared. No live run has a disabled endpoint module or reported no route. An endpoint that an old run reported without a handler is never removed. |
| A dependency | Every live run has sent its whole dependency listing, and none names it. A dependency that a run found only when a class loaded from it is never removed. |

These stop a removal:

- **A live run with no complete class listing** blocks every class removal in its environment. That covers a run that has the listing switched off, and one whose listing has not finished arriving.
- **A run whose class listing is blind** blocks every class removal in its environment while it is live, or while it is the newest run of an environment with none live. The agent marks a listing blind when the run loaded code from a root the listing did not read, such as a jar that moved to a new directory. The mark stays on the run.
- **A live run that has not settled** blocks every class removal in its environment until it settles. Methods, endpoints and dependencies are not held. It has not delivered a batch of counts, its counts are behind, or it is still starting, so its listing cannot yet say whether it is blind. A starting run that sent no flush interval stays live, and holds class removal, until it ends cleanly or expires.
- **A live stripped run** blocks all removal in its environment. A stripped run makes no claim, and removal is a claim.
- **A live run that lost its history** blocks all removal in its environment in the same way. In a read that covers that environment, it also stops every removal that the other environments prove. Its listings are missing what it sent before the history was lost, so none of them is read as complete.
- **A live run that shows no endpoints** blocks every endpoint removal in its environment. That covers a run with a disabled endpoint module and a run that has reported no route. The same holds when one live run has declared a route of a framework and another live run has declared none.
- **A route found at dispatch.** An endpoint that any old run found when a request reached it is never removed, even when another run declared it at registration.
- **A limit of the rules.** A class that only a plugin loader or an application server loads is in no listing, so it is never removed. A method of a class that did not load in the new build stays until the old runs expire, because only a loaded class's record or a baseline shows which methods it has. A route of a framework that declares its routes on the first request, and that has not started in any live run, stays on the findings until a request reaches the new build.

A read that names an environment judges removal by that environment's live runs. A read across environments counts a thing as removed only when every environment that knows it has removed it. A version or seen-within read leaves removed code in, because it describes its own runs. See [Scope](scope#a-version-or-seen-within-read-keeps-removed-code).

### Filters that several pages share

- **Class prefix** keeps rows whose class name starts with the text. On **Never called** it matches the endpoint's handler class.
- **Known for at least (days)** keeps rows first known at least that many days ago, so recent code does not crowd out old code. It takes a whole number from 1 to 36500, and an empty field means no filter. [Dates](dates) explains the first known date.
- Every panel link carries the page's scope.

### Rows with capped dates

Some rows have no date kept for the whole service, such as a branch outcome without a branch key. Their dates come from the runs in scope, so a first date can be later than the true one and a last date can be earlier. A row with such dates shows an asterisk after **Known since**, with the tooltip "Capped to the runs in scope." A filter that cannot prove a capped row leaves it out and says so, for example "2 condition paths were left out because their dates are not known for the whole service." The note shows when you set **Known for at least (days)** on **Never hit**, and whenever a row is left out on **Stale hit**. It also shows on **Never hit** for a branch outcome without a key in an environment that has lost a production run, with or without the filter.

## Not seen in production

**Not seen in production** lists what no run in scope has loaded, called or reached, in one place. It has four sections, or three when the runs in scope that Otherlode judges are all Go runs and none holds a complete scan, each with the table of the finding's own page and the same claim:

- **Unloaded dependencies**: the [Unused dependencies](#unused-dependencies) page's **Unloaded** rows, with no status group row.
- **Never-loaded classes**: the [Never loaded](#never-loaded) page.
- **Never-called endpoints**: the [Never called](#never-called) endpoints, with [outside routes](#outside-routes) left out.
- **Unreached clusters**: the [Unreached clusters](#unreached-clusters) page.

The page claims what those pages claim, with the same judgement and the same exclusions. It adds no finding of its own. The page gives each section's count, the number of its rows across every page, as a link to the section. A section lists 50 rows at a time, and each pages on its own. A section shows its own page's notes, such as the dependency listing that has not fully arrived, and its own failure. A section that fails to load, or that Otherlode is still computing, says so and leaves the other sections as they are.

### Known for at least (days)

The field keeps rows that Otherlode has known for at least that many days. It takes a whole number from 1 to 36500, and an empty field means no threshold. The default is no threshold, so a new service lists every row Otherlode can stand behind. A row's age is the days between its **Known since** date and the time on the page, which is the snapshot's time. [Dates](dates) explains the first known date.

A threshold applies to **Unloaded dependencies** and **Never-called endpoints**. A row with a capped date is kept when that date is old enough, since its true date is older still. A capped row that fails the threshold is left out, because its true date may pass it. A note in the section says how many rows the threshold left out for that reason. See [Rows with capped dates](#rows-with-capped-dates).

A threshold does not apply to the other two sections, and they list nothing while it is set:

- **Never-loaded classes** says "A class has no first-known date, so no threshold applies."
- **Unreached clusters** says "Not listed here with a threshold." and links to the [Unreached clusters](#unreached-clusters) page with the same number of days. A threshold there changes which clusters exist, so that page answers it with a read worked out when you open it.

The count of each of these two sections reads as a dash while a threshold is set.

The browser remembers the threshold for each service and tenant. When you open the page with no `known_for_days` in the address, the remembered number applies and the address takes it. A `known_for_days` in the address wins. Emptying the field forgets the number. The page's link in the panel carries the remembered number. Signing out forgets it.

### The count in the panel

The count beside **Not seen in production** adds the four sections' totals: the report's unloaded dependencies, never-loaded classes, never-called endpoints and clusters. When the runs in scope that Otherlode judges are all Go runs and none holds a complete scan, it adds no never-loaded classes. With a threshold, it adds the totals of **Unloaded dependencies** and **Never-called endpoints** under that threshold, and nothing for the other two. It carries a `~` while the dependency listing is incomplete. It is left out while a total it needs is missing. Without a threshold, that includes a scope whose call graph is [too large to resolve](unreached-clusters#a-graph-too-large).

The page is read as every finding page is: from the snapshot when the scope has one. A threshold changes none of that, since a snapshot answers `known_for_days` on the dependency and endpoint lists. The page's time is the oldest of its sections' times. See [the report's snapshot](how-it-works#the-report-and-finding-pages-are-read-from-stored-snapshots).

The same data is at the `dependencies` route with `status=unloaded`, the `never-loaded` route, the `endpoints` route with `status=never-called` and `outside=exclude`, and the `unreached-clusters` route. `known_for_days` is a parameter of the first and third. See [the API](api).

## Never hit

**Never hit** claims that a method, or one path of a condition, never ran. A method is never hit when its hits, summed over the runs in scope, are zero. A condition has a never-hit path when at least one of its outcomes has zero hits. A full read also weighs the hits the service has recorded. A method or an outcome that the service has recorded a hit of is not never hit, even when no run in scope holds a hit, and [Stale](#stale) lists it once its last hit is old enough. A condition outcome without a branch key has no such record, so the runs in scope decide it. Once a production run of the environment has been removed, such an outcome makes no claim, because the removed run may hold its only hit. It is not listed here on any read, and it is not counted as never hit. A read that names a version or a seen-within window answers for the runs it selects. The agent records [methods and branches](/docs/agent/methods-and-branches). The panel count adds the method rows and the condition rows.

The page needs no baseline. It does need a run to have loaded the code, since a class that never loads sends no probes. [Never loaded](#never-loaded) covers that case.

The page never counts:

- Inline methods, generated methods and unread shapes, and the conditions inside them.
- A routine outcome. The page lists a condition only through its outcomes that are not routine. A condition whose only never-hit paths are routine is not listed, and the page counts those conditions and lists them on request. A path that only throws is a guard that held, and the side of a Go error check that only passes the error up is the same, so neither is dead code. A routine kind that Otherlode does not name is routine too. See [routine outcomes](/docs/agent/methods-and-branches#routine-outcomes).
- A static initialiser. It is part of a class, so the class findings read it.
- A constructor, unless another constructor of its class ran. Then it is listed as an unused overload, with the Kind **Constructor**.
- A method that can run only through a class that holds a [Never initialised](#never-initialised) or [Never instantiated](#never-instantiated) finding. The class row covers it.
- A lambda body when every method that creates it is itself covered by a row of this list.
- A folded site. A condition inside code that a row of this page already covers has no row of its own, since deleting the covering code deletes the condition. That holds for a condition inside a listed method and for a condition behind a listed untaken outcome.
- An optional-parameter omission. [Never supplied](#never-supplied) reads those.
- A condition outcome with no hits and no branch key, in an environment that has lost a production run. A removed run may hold its only hit, so Otherlode makes no claim. The report counts these sites as `withheld`, and the overview states "N conditions withheld".
- A method or condition path with no hits that no run is evidence about, or whose class a run skipped. The report counts them apart as **without evidence**. See [Without evidence](#without-evidence).
- A method or condition path with no hits that a run not yet settled knows. A class page and the report count them apart as **counts behind**, and the overview states "N methods and conditions with counts behind". An endpoint with no recorded call that a run not yet settled knows is in that count too. When the count holds endpoints, the overview names them, such as "3 methods, conditions and endpoints with counts behind" or "1 endpoint with counts behind". A lambda body that such a run knows does not fold into the method that creates it, and a class finding does not cover a method that such a run knows. Both count as behind too.

### Filters

**Kind** never changes which conditions fold.

### What a row shows

| Column | Content |
|---|---|
| **Instances** | How many instances know the code, out of the judged instances in scope, as "2 of 3". This can be lower than the panel's **Instances** count, which also counts instances whose runs are all stripped runs. |
| **Known since** | When the service first reported the code. |
| **Routes** | The routes whose handler the method is. |
| Last column | A link: **Graph**, or **Class** for a static initialiser's condition. **Graph** draws the method on the service overview's graph and opens its panel. It highlights the cluster that holds the code when the graph knows one. See the code path graph's [Filters](unreached-clusters#filters). |

Each outcome line names the code that runs only through that path, for example "only path to `Main.kt:65`". A line that reads "the code after it also runs the other way" guards no code. The check always went one way, so it is not dead code.

The same data is at the `never-hit` route of the [Read API](api).

## Never called

**Never called** claims that an endpoint received no request. The page is **Endpoints** with **Status** set to **Never called**. An endpoint is never called when some run in scope registered it and the calls to it, summed over every run in scope, are zero. A full read also counts a call the service has recorded, so an endpoint that was called before is not never called, even when no run in scope holds a call. A read that names a version or a seen-within window answers for the runs it selects. An endpoint that the agent found only when a request arrived is never named never called, since the request is what found it. See [Endpoints](/docs/agent/endpoints#declared-and-discovered).

The page never counts an endpoint whose framework module switched itself off. The module stops counting calls, so a route the framework still serves reads as zero. The endpoint reads **Module disabled** on the Endpoints page. One run in scope that disabled the module is enough, whether or not that run knows the endpoint. Another run's zero says nothing about the calls the disabled run served uncounted. On a full read the environment's record counts too: it keeps each module a run there has ever disabled, so the claim stays withheld after the run that disabled the module expires. A read that names a version or a seen-within window weighs only the disables of the runs it selects. Deleting the environment or the service clears the record. A module that switched itself off before it declared any route, such as a new major version that fails to link, has no endpoint under its name, and the routes it would have served carry the older module's name. When a run disabled a module by failure and had reported no endpoint of it, no endpoint in scope is claimed never called or stale, whatever its module, unless the module is a Go module the build did not weave. A run that did report endpoints of the module it disabled withholds only that module's endpoints. Otherlode decides the first case when the run is deleted, and a full read applies it after that. A module kept off by configuration, or one that reports it does not count routes, declares nothing by design and withholds only its own endpoints. A Go module the build did not weave reports the kind `hook_unmatched` and withholds the endpoints of its own framework, even when the run reported no endpoint of it. `echo-4` and `echo-5` are one framework, and so are `chi-5` and `chi-1`, so a `hook_unmatched` disable of either module withholds the endpoints of both. A call that any run counted still stands, so an endpoint called within **Stale after (days)** reads **Live**. See [modules that switch themselves off](/docs/agent/endpoints#modules-that-switch-themselves-off).

The page does not count an endpoint that a run not yet settled knows either, with or without calls elsewhere, and **Stale** leaves it out as well. The endpoint reads **Counts behind** on the Endpoints page, or **Live** when its last call is within **Stale after (days)**. An endpoint that is both switched off and behind reads **Module disabled**, or **Live** when its last call is within **Stale after (days)**.

An endpoint can be an outside route, and the report counts it apart. See [Outside routes](#outside-routes).

The filters are:

- **Stale after (days)**, which sets when a called endpoint reads **Stale**. It defaults to 30.
- **Framework**, an exact match on the framework name.
- **Class prefix**, which matches the handler class.

An endpoint that takes every method reads `ANY`. A handler the agent could not name shows a dash. [Inventory](inventory) describes the endpoint list.

The same data is at the `endpoints` route, with `status=never-called`.

### Outside routes

An outside route is an endpoint whose handler class lies outside the include rules of every run in scope that declares it. Every such run named a handler class and sent its include rules, and the rules do not cover the class. For a Go run the test is different, as the paragraph on Go runs below says. A rule covers a class when an include package covers it and no exclude package does. A framework's own handlers, such as the one that serves static resources or the one behind `/error`, are outside routes when your include rules name only your code.

An outside route keeps its claim and its status. The report's never-called count leaves it out and counts it apart as `endpoints.never_called_outside`. An endpoint is the service's own route, and stays in the main count, when the include rules of any run in scope that declares it cover its handler class. It also stays there when a run named no handler class or sent no include rules, since Otherlode doesn't claim a class lies outside rules it never saw. A JVM run sends its include rules with its class listing or its static baseline, so a run with both turned off sends none, and neither does a payload with an empty include list.

A Go run sends its include rules with its manifest, and names the package that registered each route. A Go route is outside when the run sent include rules, named a handler class and a registering package, and the rules cover neither. The rules cover the registering package when an include package names it or a package above it and no exclude package does. A route that `net/http/pprof` registers on its own is outside. A route your code registers stays the service's own, whatever its handler is, such as a handler wrapped by another library's middleware. A Go route stays the service's own when its run sent no rules, or named no handler class or no registering package. Its `handler_included` is `true` when the rules cover the handler class or the registering package, whichever it named.

The Endpoints page lists outside routes apart from the service's own routes, under every **Status**, with the same filters and order. The page's total and paging count only the service's own routes. The graph leaves outside routes out.

The `endpoints` route marks each row with `handler_included`, and `outside=only` and `outside=exclude` filter by it.

## Never supplied

**Never supplied** claims that callers always take the default of an optional parameter. The page is **Optional parameters** with **Status** set to **Never supplied**. Otherlode compares two totals, both summed over every run and instance in scope. The omission total counts the calls that left the parameter out. The target hits total counts the calls to the function. A parameter is never supplied when the target was hit at least once and the two totals are equal. One caller that supplies the value anywhere in scope ends the finding. A full read also counts a call that supplied the value in a run that has expired, so a parameter whose only supplying run is gone is not never supplied. Otherlode keeps that record for the function in the environment, so it holds even when the class that holds the parameter's omission probe, such as a Scala companion, was in no run when the supplying run expired. A full read also makes no claim when the function was first hit in an environment more than a day before any run there reported the parameter, since the earlier calls may have supplied it and no run that knew the parameter saw them. A read that names a version or a seen-within window answers for the runs it selects. See [optional arguments](/docs/agent/methods-and-branches#optional-arguments).

The finding makes no claim, and the page does not list the parameter under it, when:

- the function can be overridden, since an override's calls spread the counts across methods Otherlode cannot relate;
- the function is inline;
- the function is generated, such as a data class's `copy`, where omitting a parameter is normal use;
- the function is an unread shape;
- a run not yet settled knows the parameter or its function;
- a run in scope skipped the class of the parameter or of its function, or, on a full read, the environment has ever had a run skip it; or
- the function has no method probe in scope. **Target hits** then shows a dash with the tooltip "The target function has no method probe in scope."

The **Status** filter also offers **All parameters** and **Always supplied**. A parameter is always supplied when its target was hit at least once and no call omitted it. A full read also counts an omission the service has recorded, so a parameter whose only omitting run has expired is not always supplied. Always supplied makes the same exceptions, except that an overridable function is allowed. It has no panel item. A parameter that some calls omit and others supply is mixed and matches neither finding. A parameter that an unsettled run knows is neither never nor always supplied until the run is settled, since the calls it has not delivered could supply or omit the parameter. It stays on **All parameters**.

**Parameter** shows the name, or `#` and its index when the class file has no name. **Location** is the line of the default value.

The same data is at the `optional-parameters` route.

## Never loaded

**Never loaded** claims that no instance ever loaded a class. A class that never loads sends nothing, so the claim needs a list of the classes that should exist. That list is a complete static baseline. The agent sends one when you turn on `staticBaselineEnabled`. See [Never loaded](/docs/agent/classes#never-loaded) and [Enable the baseline](/docs/agent/classes#enable-the-baseline).

A class is never loaded when all of these hold:

- A run in scope sent a complete baseline that declares the class. `otherlode-go` sends no scan, so a Go class is never listed. The latest complete scan of each run counts. A scan is complete only when every chunk has arrived.
- No run in scope loaded the class. A class that was skipped, or that a sweep found loaded where no transformer saw it, counts as loaded.
- No run in scope that is not settled, and has not ended or passed its live deadline, could have loaded the class. A run sends its scan when it starts and the classes it loaded at its first flush, so until it is settled the classes its scan declares could have loaded. A run with no complete scan could have loaded any class. A live Go run that is not settled could have linked any Go package, so it holds every claim about a Go class, whether or not it sent a scan, and holds none about a JVM class. A run that ended or passed its live deadline before it delivered a delta batch, or while it was starting, is no evidence, and its scan declares nothing. See [runs that are not settled](scope#runs-that-are-not-settled).
- No run in scope that lost its history is of the class's platform, and no stripped run in scope lost its history. A run that lost its history loaded classes that Otherlode cannot name, so it holds every never-loaded claim about classes of its platform, whether it is live or not. A Go run that lost its history holds the claims about Go classes only, and a JVM run holds the claims about JVM classes only. A stripped run holds both.
- No in-scope Go scan lists the class's package as unreadable. A package the scan could not read is in [Unclassified](inventory#unclassified-classes), and no class of it is never loaded while the scan stands, unless a run in scope loaded a class of that package. On a read with no version or "seen within" filter, a class of that package that any production run of the service loaded in the environments in scope lifts it too.
- No run in scope names the class as failed to load. [Failed to load](#failed-to-load) holds that class.
- No in-scope run initialised the class and some in-scope run failed it. [Failed to initialise](#failed-to-initialise) holds that class.
- At least one declared method of the class is not inline, not generated and not an unread shape.

A full read also counts a class that any production run of the service loaded, in the environments in scope, even when that run's data has since been removed. A read that names a version or a seen-within window answers for the runs it selects.

Without a complete baseline the page lists nothing, and that says nothing about your classes. `otherlode-go` sends no baseline, so the page lists no Go class. A class that lives where the baseline scan cannot look, such as a deployed WAR, is never declared, so it is never reported as never loaded.

**Methods** lists the declared method names without the static initialiser, and a method that is an unread shape carries a label naming its family. **Instances declaring** counts the instances with a run whose latest complete scan names the class. A Go class reads in Go form, as its package, its name and its kind.

The same data is at the `never-loaded` route.

## Failed to load

**Failed to load** names classes that the agent instrumented and the JVM never defined. A class like this is a deployment to fix, not code to delete. Otherlode keeps it out of [Never loaded](#never-loaded), out of the class findings and out of the clusters, even when a complete baseline declares it. See [Failed to load](/docs/agent/classes#failed-to-load).

A class is listed when some run in scope names it as failed and no run in scope loaded it. A class that any run in scope loaded is loaded, whatever another run says. A full read also counts a class that any production run of the service loaded, in the environments in scope, even when that run's data has since been removed, and so does not list it. A test run, or a stripped run, names nothing. The page needs no baseline.

The panel shows the item only while its count is above zero, and the overview states the count, such as "2 classes failed to load".

| Column | Content |
|---|---|
| **Instances naming** | How many instances have a run that names the class. |
| **Failing since** | The date Otherlode first received a manifest naming the class. |
| **Last failed** | The date Otherlode last received one. |

**Failing since** and **Last failed** are arrival times at Otherlode, kept for each environment. With no environment in scope, the page shows the earliest first date and the latest last date across environments. The scope's version and seen-within filters never change them. A class that failed for a long time is evidence that nothing needs it, and so is a dependency that only such a class uses. See [Dependencies failed to load](#dependencies-failed-to-load).

The same data is at the `failed-to-load` route.

## Failed to initialise

**Failed to initialise** names classes that the JVM defined and could not initialise: their verification failed, or their static initialiser threw. A class like this can never run in that JVM, so its methods never being hit says nothing about whether anyone needs them. It is a deployment to fix, not code to delete. Otherlode keeps it out of [Never initialised](#never-initialised), [Never instantiated](#never-instantiated), the never-hit rows and the clusters. Hits it recorded still stand. See [Failed to initialise](/docs/agent/classes#failed-to-initialise).

A class failed in a run when the run names it, or when it is a confirmed class of the run whose supertypes reach a class the run names. A rejection by the verifier reaches every subtype, through the superclass chain and through interfaces. A thrown initialiser reaches every subclass, and a class that implements an interface only when the interface declares a non-abstract instance method. The class is listed when some run in scope failed it and no run in scope initialised it. Otherlode judges a class that some run in scope initialised from the runs that did not fail it, whatever another run says. A class is initialised in a run when its initialiser returned. A class with no initialiser, or from an agent that sends no initialiser counts, is initialised when any of its probes has hits. A full read also counts a returned initialiser that the service has recorded, even when that run's data has since been removed. A test run, or a stripped run, names nothing.

The panel shows the item only while its count is above zero, and the overview states the count, such as "2 classes failed to initialise". A class on this page is marked **failed to initialise** on the [Classes](inventory#classes) list and on its class page.

| Column | Content |
|---|---|
| **Reasons** | Why runs named the class: **Static initialiser threw**, **Verifier rejected**, or **Unknown** for a reason a newer agent sent. A dash for a class that fails only because a supertype does. |
| **Carried from** | The supertypes some run named, which the class's failure comes from. A dash when no named supertype carries the failure to the class. |
| **Instances naming** | How many instances have a run that failed the class, named or carried. |
| **Failing since** | The date Otherlode first received a manifest naming the class. |
| **Last failed** | The date Otherlode last received one. |

**Failing since** and **Last failed** are arrival times at Otherlode, kept for each environment, as for [Failed to load](#failed-to-load). A dash shows when no manifest from the scoped environments has named the class itself. The same data is at the `failed-to-initialize` route.

## Never initialised

**Never initialised** claims that nothing used a class's statics and nothing created an instance. A class is never initialised when all of these hold:

- A run in scope loaded the class.
- The class has a static initialiser of its own that the agent probes.
- No run in scope ran that initialiser, and a full read finds no hit of it recorded for the service.
- Every run in scope that knows the initialiser is settled.
- No run in scope skipped the class, and, on a full read, no environment in scope has ever had a run skip it.

A class with no static initialiser is never judged here. A Kotlin `object` has one. A class holds at most one of never loaded, never initialised and never instantiated, the first that applies in that order. A never-initialised class covers every method it has, so none of them appears on [Never hit](#never-hit). See [Never initialised and never instantiated](/docs/agent/classes#never-initialised-and-never-instantiated).

**Known for at least (days)** tests the date the initialiser was first known. **Methods** leaves out the static initialiser, and **Known since** is the date of the initialiser.

The same data is at the `never-initialized` route.

## Never instantiated

**Never instantiated** claims that no run in scope ran a constructor or an instance method of a class that was loaded. A class is never instantiated when all of these hold:

- A run in scope loaded the class.
- The class is not never initialised.
- The class has a constructor and at least one instance method that the agent probes.
- No constructor ran in any run in scope, and a full read finds no hit of a constructor recorded for the service.
- No instance method of the class ran in any run in scope, including a generated or inline one, and a full read finds no hit of one recorded for the service. Java deserialization and libraries that create objects without their constructor, such as Gson, Kryo and Objenesis, make instances whose constructor never runs.
- Every run in scope that knows the constructors is settled.
- No run in scope skipped the class, and, on a full read, no environment in scope has ever had a run skip it.

Otherlode never judges an interface, which has no constructor. It never judges a class that has only static methods, and a Kotlin file facade is one. The class row covers the constructors and instance methods. Its static methods can still run, so they stay on [Never hit](#never-hit).

Every constructor must pass the **Known for at least (days)** test. If the days filter hides a never-initialised class, the class does not appear here in its place. **Known since** is the latest date among the constructors.

The same data is at the `never-instantiated` route.

## Unreached clusters

**Unreached clusters** groups never-hit methods under the root that leads to them, so that deleting the root frees all of them. The panel count is the number of clusters. A scope whose call graph is [too large to resolve](unreached-clusters#a-graph-too-large) has no count. [Unreached clusters and the code path graph](unreached-clusters) describes the roots, the test callers and the graph. The agent's [call graph](/docs/agent/call-graph) page describes how it records the edges.

## Stale

**Stale hit** claims that code ran once and then stopped. It lists a method or a condition path that some run in scope hit, whose last hit is older than the number of days you set. A full read also lists code that the service has recorded a hit of when no run in scope holds one. A read that names a version or a seen-within window lists only code that a run it selects hit. The default is 30 days. The panel link carries the days you set. The last hit is a date Otherlode keeps for the whole service in each environment, so removing old runs does not move it. See [Dates](dates).

The page never counts:

- Inline methods, generated methods, unread shapes and static initialisers.
- A routine outcome. A routine outcome is never stale.
- A row with capped dates. A capped last date can be earlier than the true one, so it cannot prove a row stale. The page counts the outcomes left out.
- A method or condition path that a run not yet settled knows. That run could hold a newer hit it has not delivered.
- A method or condition path of a class that a run in scope skipped, or, on a full read, that the environment has ever had a run skip. The skipped copy's newer hits never arrive.
- A folded site. A condition inside a stale method, or behind a stale untaken outcome, has no row of its own. A class finding folds nothing here.

A constructor is a row like any other method.

### Filters

The filters are those of [Never hit](#never-hit), with **Stale after (days)** in place of **Known for at least (days)**.

### What a row shows

The columns are those of [Never hit](#never-hit), plus **Last hit** and **Hits**. The tooltip on **Last hit** gives the first hit. For a condition, they come from its outcomes in the finding.

An endpoint goes stale by the same rule. The finding has no panel item. Use **Status** on the **Endpoints** page and choose **Stale**. An endpoint is stale when it was called before and its last call is older than **Stale after (days)**. A call the service has recorded counts as a call before on a full read. An endpoint whose module any run in scope disabled, or on a full read the environment's record names, is never stale. A `hook_unmatched` disable of `echo-4` or `echo-5` makes the endpoints of both never stale, and so does one of `chi-5` or `chi-1`. A call any run counted still stands, so such an endpoint called within **Stale after (days)** reads **Live**, and one called before that reads **Module disabled**.

The same data is at the `stale-hit` route, with the optional `days` parameter. It defaults to 30.

## Unused dependencies

**Unused dependencies** claims that a library shows no live use. The page is **Dependencies** with **Status** set to **Unused**. A dependency is one library, merged across instances and versions by its group and artifact. The panel counts four statuses as unused: **Unloaded**, **Unreferenced**, **Unreached** and **No live reference**. See [Dependencies](/docs/agent/dependencies#statuses).

Otherlode decides one status for each dependency, from the runs in scope, and checks the statuses in the order of this table. The first that holds wins, except that **Counts behind** takes the place of five of them, and **Without evidence** of two, as below.

| Status | Meaning | In the unused count |
|---|---|---|
| **Resources only** | Every listing in scope counted no class in the library, and no run in scope loaded a class from it. | No |
| **Stale** | A run in scope listed the library from its startup classpath, and no run in scope loaded a class from it, but the service has recorded a class loading from it before. A read that names a version or a seen-within window never gives this status. | No |
| **Unloaded** | A run in scope listed the library from its startup classpath, and no run the service has recorded in the environments in scope loaded a class from it. On a read with a version or a seen-within window, this reads only the runs in scope. | Yes |
| **Loaded** | A class loaded, but no run that lists the library records references, so nothing more is claimed. A stripped run also gives this status: when it loaded a class from the library, reports a reference to it, hit a method that holds a reference to it and is neither generated nor an unread shape, or loaded a class that holds one, the library is not unloaded, unreferenced or unreached. | No |
| **Used** | A run that lists the library and records references holds a live reference to it. | No |
| **Failed to load** | A loaded library with no live reference that a class which failed to load references. | No |
| **Failed to initialise** | A loaded library with no live reference and none from a class that failed to load, that a class which failed to initialise references. | No |
| **No live reference** | A loaded library with no live reference, where some run that judged it has no complete baseline, or a baseline that does not record the references of its unprobed classes, so Otherlode cannot tell unreferenced from unreached. | Yes |
| **Unreferenced** | A loaded library that nothing in your code references. | Yes |
| **Unreached** | A loaded library that your code references only from methods never hit or classes never loaded. | Yes |
| **Counts behind** | A library that would read as **Stale**, **Unloaded**, **Unreferenced**, **No live reference** or **Unreached**, where the zero count behind that status is not settled. | No |
| **Without evidence** | A library that would read as **No live reference** or **Unreached**, where no run that knows a method holding a reference is [evidence](#without-evidence) that the method never ran, or where a method holding a reference has no hits and is generated or in a shape the agent cannot read. | No |

**Counts behind** claims nothing. It replaces **Stale** and **Unloaded** when a run that lists the library is not settled, since a class loaded there would make it loaded. It replaces **No live reference** and **Unreached** when a method that holds a reference has no hits, and a run that knows that method is not settled, since the method may have run. A reference from a method with hits is live whichever run counted the hits, so the library is **Used**. On the JVM, **Unreferenced** reads only manifests and complete scans, so a run that is not settled does not hold it back, and neither does it hold back **Failed to load**. A Go run that is not settled replaces **Unreferenced**, **Unreached** and **No live reference**, since some of its references may not have arrived. The status shows no sites, and the library returns to its usual status once the run is settled.

**Stale** claims nothing about whether the library can go. It says the library did load, and the **Last loaded** column says when, so a person deciding about the jar sees the date. The service keeps the first and the latest load of each library for each environment, and removing runs does not remove them. A library that no run ever loaded stays **Unloaded**. A run in scope that lists the library and is not settled makes it **Counts behind** first, since a class loaded there would make it loaded.

**Resources only** is checked first and claims nothing. A native library, a jar of web assets or a jar of message bundles has no class that can load, so a load count of zero says nothing about whether the service uses it. A listing whose class count is unknown does not count as zero, so such a library falls through to the other statuses.

A reference from a method is live when the method has hits. A method has hits when any run in scope hit it. On a full read, a method the service has recorded a hit of also has hits. A run's manifest or its static baseline can name the method, and the result is the same. A reference at class level is live when the class has loaded. A class has loaded when a run in scope loaded it, or, on a full read, when the service has recorded it loading. A class that failed to load holds no live reference. A class with nothing to probe, such as an interface with only abstract methods, holds references at class level too. A Spring Data repository interface that extends `JpaRepository` is one. A run reports each such class it loaded with its references, and the references are live unless the class failed to initialise. A baseline that records them also carries the references of the unprobed classes it found, and those are live when a run in scope loaded the class, whether the run reported it as a class with nothing to probe or loaded it otherwise. Otherwise they come from a class that never loaded. A class that failed to initialise holds no live reference at class level, and a method of it holds one only when the method has hits. The page never counts a reference held by an inline method. A method with no hits that is generated, or in a shape the agent cannot read, supports no claim that the library is unreached, on the JVM and in Go. When no reference is live and any such method holds one, the library reads **Without evidence**, and its sites say which methods are generated. A hit in such a method still makes the reference live. The page ignores a reference to a class that a run's own mapping assigns to no library it listed. An absent reference is a reference to a class no loader can find. The page links to those as "1 absent reference" or "3 absent references", and [Inventory](inventory) describes that list.

The statuses **Unreferenced** and **Unreached** need a complete static baseline from every run that judged the library, and each baseline must say it records the references of its unprobed classes. A run from an agent that does not record them cannot rule out a reference from an interface, so Otherlode reports **No live reference**, which is true in both cases. **Used** and **Unloaded** do not depend on the baseline. A settled Go run counts as a run with a complete baseline, so it supplies the split without one. A Go run that skipped a package, a class or a function does not, since some of its references may never have arrived, and the dependency reads **No live reference**. A JVM run without a complete baseline still makes the dependency **No live reference**. A library reached through a service lookup, such as a JDBC driver, can read as unreferenced while the application needs it, so read the status next to the loaded-class count. Each status is a lead, not an instruction to remove the library.

### Go dependencies

A Go dependency is a module from the binary's build info, and every module listed there is linked. Go has no class loading, so a dependency that only Go runs list has no load-based status: it is never **Unloaded**, **Stale**, **Resources only** or **Loaded** because of what loaded. It reads **Used**, **Unreached**, **Unreferenced** or **Without evidence**, and **Counts behind**, **No live reference** or **Loaded** under the conditions above. Its **Discovery** source is `build-info`.

A blank import, such as `import _` for a driver, counts as a reference and is always live, so the module reads **Used**. References come only from the packages the agent wove. A module that only another dependency imports, or that only a package outside the woven ones imports, reads **Unreferenced**.

### A listing that has not fully arrived

The agent marks a run's dependency listing complete once its startup listing has fully arrived. Until every run in scope has done so, the page can lack some dependencies, and a library that one run loaded but has not listed can read as unloaded. The page says so: "The dependency listing has not fully arrived from 2 instances." The dependency counts in the panel then carry a `~`, with the tooltip "The dependency listing is incomplete." Two more notes can appear:

- "No in-scope run records references." A loaded dependency then reads as **Loaded**, and only **Unloaded** is judged.
- "Some run that judged a dependency does not record all your code's references." **Unreferenced** and **Unreached** are then not told apart, and such a dependency reads as **No live reference**.

### Filters and columns

**Status** keeps one status, or **Unused** for the four unused statuses. The page has no class prefix filter. Rows sort by status as **Unloaded**, **Unreferenced**, **Unreached**, **No live reference**, **Failed to load**, **Failed to initialise**, **Counts behind**, **Without evidence**, **Stale**, **Used**, **Loaded** and **Resources only**.

**Loaded classes** reads "12 / 340", or "12" when the library's class count is unknown. **Sites** counts the places in your code that hold the references, for **Unreached**, **No live reference**, **Failed to load** and **Failed to initialise** rows.

The same data is at the `dependencies` route, with `status=unused`.

## Dependencies failed to load

**Dependencies failed to load** claims that only a class that failed to load references a library. The page is **Dependencies** with **Status** set to **Failed to load**. The panel shows the item only while its count is above zero. A library has this status when it is loaded, has no live reference, and some run that judged it references it from a class that reads as [failed to load](#failed-to-load). The class counts as failed across every run in scope. Only a reference that a run's latest complete baseline holds can come from such a class, so the status needs the baseline.

A live reference still wins, so a library that another class uses live is **Used**. The status takes the place of **No live reference**, **Unreferenced** and **Unreached**, and it is not in the **Unused** count. It claims no removal, so review the library before you remove it. The class may fail because of the classpath the library is on, and a library that only a long-failing class uses may not be needed.

The filter and the columns are those of [Unused dependencies](#unused-dependencies). The expanded sites of a failed library mark each failed class "failed to load since" with its date from [Failed to load](#failed-to-load), and the class links to that page. The listing notes and the `~` on the panel count apply here too.

The same data is at the `dependencies` route, with `status=failed-to-load`.

## Dependencies failed to initialise

**Dependencies failed to initialise** claims that only a class that failed to initialise references a library. The page is **Dependencies** with **Status** set to **Failed to initialise**. The panel shows the item only while its count is above zero. A library has this status when it is loaded, has no live reference, no judging run references it from a class that failed to load, and some run that judged it references it from a class that reads as [failed to initialise](#failed-to-initialise). A live reference still wins, so a library that another class uses live is **Used**. A reference from such a class is live only when the method that holds it has hits.

The status takes the place of **No live reference**, **Unreferenced** and **Unreached**, and it is not in the **Unused** count. It claims no removal, so review the library before you remove it. The class may fail because of the library, or the library may be needed once the class is fixed.

The filter and the columns are those of [Unused dependencies](#unused-dependencies). The expanded sites of such a library mark each failed class "failed to initialise", and the class links to [Failed to initialise](#failed-to-initialise). The listing notes and the `~` on the panel count apply here too.

The same data is at the `dependencies` route, with `status=failed-to-initialize`.
