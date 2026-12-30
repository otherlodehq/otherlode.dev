---
title: Findings
description: What each finding in the web app means, when Otherlode holds one back, and what to check before you act on it.
order: 90
---

A finding is a piece of your service that Otherlode has not seen in use: a method nobody called, a library with no live reference, an endpoint with no requests. It is a lead to check. Otherlode can tell you that nothing it watched ran the code. It can't tell you that nobody needs it.

| Finding | What it says | API route |
|---|---|---|
| [Never hit](#never-hit) | A method, or one path of a condition, never ran. | `never-hit` |
| [Never called](#never-called) | An endpoint received no request. | `endpoints?status=never-called` |
| [Never supplied](#never-supplied) | Every caller leaves an optional parameter at its default. | `optional-parameters` |
| [Never loaded](#never-loaded) | No process ever loaded the class. | `never-loaded` |
| [Failed to load](#failed-to-load) | The JVM couldn't load the class. Fix this, don't delete it. | `failed-to-load` |
| [Failed to initialise](#failed-to-initialise) | The JVM loaded the class but couldn't initialise it. Fix this too. | `failed-to-initialize` |
| [Never initialised](#never-initialised) | Nothing used the class's static state or created an instance. | `never-initialized` |
| [Never instantiated](#never-instantiated) | The class loaded, but nothing created an instance. | `never-instantiated` |
| [Unreached clusters](#unreached-clusters) | A group of never-hit methods that all go if you delete one root. | `unreached-clusters` |
| [Stale](#stale) | The code ran once, then stopped. | `stale-hit` |
| [Unused dependencies](#unused-dependencies) | A library was never loaded, or only code that never ran refers to it. | `dependencies?status=unused` |

[Not seen in production](#not-seen-in-production) puts the strongest of these on one page, and is a good place to start.

## Before you act on a finding

- **Check how long the service has been [watched](dates#watched-since).** Code that runs once a month reads as never hit until it runs. The watched time is in amber for the first 30 days.
- **Pick the environment you care about.** With none picked, a hit in staging keeps code off the list even when production never runs it. A finding made with a version or seen-within filter speaks only for the runs you selected. See [Scope](scope#what-a-version-or-seen-within-filter-changes).
- **Look at what the overview says is held back**, such as "4 methods, conditions and endpoints without evidence". An empty list can mean that Otherlode couldn't judge the code.
- **Check for uses that a hit count can't show**, such as reflection, Java serialisation and frameworks that read a method without calling it. The agent's docs have [a list](/docs/agent/call-graph#before-you-delete).

## Report a wrong finding

If code on a finding's list did run, click **Report as wrong** on its row, which is a flag on **Never hit** and **Stale hit**. For an endpoint or a dependency, open the row first. For an optional parameter, set **Status** to **Never supplied** or **Always supplied** first. Say what you saw if you can, then click **Send report**. The finding then reads "Reported as wrong" for everyone in your tenant.

A report tells the people who run Otherlode that the finding needs looking into. It doesn't take the finding off the list or change any count. It belongs to the environment, version and seen-within filter you had picked, and for stale code to the number of days, so the same code can still be reported in another scope.

Anyone signed in to your tenant can send one. See [what a report stores](data-kept#reports-of-wrong-findings).

## What every finding shares

A finding counts the production runs in [scope](scope), added together. One hit in any of them is enough to keep code off the list. A **full read**, which is one with no version and no seen-within filter, also counts what Otherlode [has on record](scope#what-a-version-or-seen-within-filter-changes) for the environment. Code that ran a year ago is then not "never hit", even though that run has long expired.

Test runs never count. [Stripped runs](scope#stripped-runs) support no finding, but nothing they used is listed as unused or stale.

Otherlode makes no claim about code in the states below. An endpoint or a dependency shows **Counts behind** or **Without evidence** as its status. A method or condition is left off the finding's list, and the overview counts it, such as "3 methods and conditions with counts behind". The finding's page says so too, in a line such as "Not listed in this scope: 3 methods and conditions with counts behind", which counts the whole scope whatever you filter by.

**Counts behind.** A run that knows the code still has counts on the way, and one of them could be a hit. The claim returns once the run has [settled](scope#runs-that-are-not-settled), usually within a flush or two of its start. A run that [lost its history](scope#runs-that-lost-their-history) holds claims back for longer. When every claim of a finding is held back this way, its count is a dash with the reason in its tooltip, and its page gives the reason in place of the empty list.

**Without evidence.** No run could have shown a hit for the code. See [below](#without-evidence).

**Never judged.** Some code is stored and shown but is never a finding:

- [Inline](/docs/agent/methods-and-branches#inline-functions) methods.
- [Generated](/docs/agent/methods-and-branches#generated-methods) methods, including every Go function in a file with Go's generated-code header.
- [Routine outcomes](/docs/agent/methods-and-branches#routine-outcomes): condition paths that you want never to run, such as one that only throws, or the side of a Go error check that only passes the error up. **Never hit** counts the conditions it leaves out for this and can list them.
- [Unread shapes](/docs/agent/methods-and-branches#unread-shapes): compiler output the agent doesn't recognise. The overview counts them, with the agent versions that sent them and a count for each kind, such as "string switch lowering".

A class is judged when at least one of its methods is.

### Without evidence

A zero count means something only if the run could have reported a hit. Otherlode holds the claim back when no run that knows the code could have:

- **The verifier was unwatched, or a verification failure was unplaced.** The JVM may have rejected some class in that run without the agent being able to say which, so no zero from the run can be trusted. The overview shows "1 instance with the verifier unwatched" or "1 instance with an unplaced verification failure".
- **The class failed** to load or initialise in that run.
- **The class's static initialiser was still running** when the run last reported.

One run that could have reported the hit is enough to restore the claim, so one bad instance doesn't silence the others.

Skipped classes are stricter. When the agent can't instrument a class it [skips it](/docs/agent/classes#skipped-classes) and reports no hits for it. If any run in scope skipped a class, Otherlode makes no claim that the class or its methods, conditions and optional parameters are unused, whatever other runs say, and doesn't list its code as stale. Go can skip a whole package, which covers every type and file in it but no sub-package. A never-called endpoint is still reported when its handler's class was skipped, because the agent counts requests separately.

On a full read, a skip counts for as long as the environment exists, even after the run that skipped the class expires. Once you've fixed the cause, filter by version or seen-within to leave the old run out, or ask [support](mailto:support@otherlode.dev) to delete the environment. The overview counts both sides: "1 instance skipped a class" for runs in scope, and "2 skipped classes" for classes that still have code in scope.

[Troubleshooting](troubleshooting#a-method-or-endpoint-reads-without-evidence) says what to look for in the logs.

### Counts in the panel

Most counts in the panel, and the pages behind them, come from a [stored snapshot](how-it-works#the-report-and-finding-pages-are-read-from-stored-snapshots). It can trail your data by about 20 minutes, or about 6 hours on the free plan once Otherlode has [watched](dates#watched-since) the service for a day. A count is missing while Otherlode is still computing it.

- **Failed to load**, **Failed to initialise** and the two failed-dependency items appear only when there is something in them.
- A `~` after a count means some instance hasn't sent its whole [dependency listing](#a-listing-that-has-not-fully-arrived), so the count may change.
- When every run in scope is a Go run, the panel leaves out the five class findings: **Never loaded**, **Failed to load**, **Failed to initialise**, **Never initialised** and **Never instantiated**. Go doesn't load classes one at a time, and `otherlode-go` sends no list of the classes that should exist.

### Removed code

After you delete code and deploy, the old runs stay until they expire, 30 days by default. Without a rule for this, their code would fill your findings with things you already deleted. So once Otherlode can prove that code is gone, a full read moves it from the findings, the clusters and the graph to the [Removed](inventory#removed) list.

The proof comes from the environment's live runs: those that haven't ended cleanly and have reported within three flush intervals. Every live run has to agree. When none is live, Otherlode uses the ones that were live when the last one stopped, so a service you switch off keeps its last picture.

| What | It counts as removed when |
|---|---|
| A class | Every live JVM run's complete [class listing](/docs/agent/classes#the-class-listing) leaves it out. An older run has to have listed it, and either loaded it or declared it in a complete static baseline. |
| A method, with its parameters | Its class is removed, or every live run has loaded the class and none of them has the method. |
| A condition path | Its method is removed, or the live runs have the method but no path with this [branch key](/docs/agent/methods-and-branches#describing-an-outcome). A path with no key, or one inlined from another method, goes only with its method. |
| An endpoint | Its handlers are removed, and no live run reports it. |
| A dependency, or a Go module | Every live run has sent its whole dependency listing, and none lists it. A Go module that you add to your include packages stops being a dependency, so it goes too. |

With no environment picked, every environment that had the code has to have removed it.

If something you deleted is still listed as unused, one of these is usually the reason:

- **An old instance is still running**, or was killed less than three flush intervals ago. A run that sent no flush interval counts as live until it ends cleanly or expires.
- **The class listing is missing or can't be trusted.** Classes are never removed while a live JVM run has the [listing](/docs/agent/classes#the-class-listing) switched off, hasn't finished sending it, hasn't [settled](scope#runs-that-are-not-settled), or loaded code from somewhere the listing didn't look.
- **It is Go code in a deleted type or file.** Go runs send no class listing. A deleted function goes to Removed once every live run reports the type or file it was in. When the whole type or file is gone, it stays until the old runs expire.
- **The class around it hasn't loaded in the new build.** A deleted method is only missed once every live run has loaded its class.
- **Your include packages changed.** A class that the live runs' `includePackages` no longer covers isn't treated as removed. Neither is one that only a plugin loader or an application server loads, since no listing has it.
- **It is an endpoint, and the live runs can't vouch for it.** That is so when a live run reports no endpoints or has an endpoint module switched off, or when the live runs don't all report routes for the same frameworks. An endpoint that has no named handler, or that the agent [found only when a request arrived](/docs/agent/endpoints#declared-and-discovered), is never removed.
- **It is a dependency the agent found only when a class loaded from it.** Those are never removed.
- **A live run is [stripped](scope#stripped-runs) or has [lost its history](scope#runs-that-lost-their-history).** Nothing is removed from its environment. With no environment picked, a run that lost its history stops removals everywhere.

Whatever the reason, the code goes once every run that had it has expired.

## Not seen in production

This page collects what nothing in scope has loaded, called or reached. It adds no finding of its own. Each section shows the rows of another page, judged the same way:

- **Unloaded dependencies**, from [Unused dependencies](#unused-dependencies).
- **Never-loaded classes**, from [Never loaded](#never-loaded). A service with only Go runs doesn't have this section.
- **Never-called endpoints**, from [Never called](#never-called), without [outside routes](#outside-routes).
- **Unreached clusters**, from [Unreached clusters](#unreached-clusters).

Set **Known for at least (days)** to hide code that is too new to judge. It works on dependencies and endpoints. The other two sections list nothing while it is set: never-loaded classes have no dates, and clusters have to be worked out again for each number of days, so that section links to the clusters page with your number filled in.

The browser remembers your number for each service until you clear the field or sign out. A `known_for_days` in the address wins over it.

The count in the panel adds up the sections. With a number of days set, it adds only the dependencies and endpoints that pass. It is missing while one of its parts is, for example when the [call graph is too large](unreached-clusters#a-graph-too-large) to count clusters.

In the API, the four sections are `dependencies?status=unloaded`, `never-loaded`, `endpoints?status=never-called&outside=exclude` and `unreached-clusters`. The first and third take `known_for_days`.

## Never hit

A method is never hit when no run in scope ran it. A condition is listed when at least one of its paths never ran. The panel's count adds the two.

The class has to have loaded at least once, because the agent learns about methods when a class loads. Code in a class that never loaded is under [Never loaded](#never-loaded) instead.

**Never hit** leaves out code that another row or finding already covers, so that you see each piece of dead code once:

- A condition inside a listed method, or behind a listed path of another condition.
- A lambda whose creating methods are all listed.
- A method that can run only through a class that is [never initialised](#never-initialised) or [never instantiated](#never-instantiated).
- A constructor, unless another constructor of the class ran. An unused overload is listed with the Kind **Constructor**.
- A static initialiser, which the class findings read, and an optional parameter, which [Never supplied](#never-supplied) reads.

It also leaves out code that Otherlode [makes no claim about](#what-every-finding-shares). One case applies only to conditions, and the overview shows it as "2 conditions withheld". A condition path with [no branch key](dates#capped-dates) isn't listed once a production run of its environment has been deleted, because that run may have held its only hit. New runs don't bring it back.

### What a row shows

**Instances** is how many of the instances in scope know the code, such as "2 of 3". The total can be lower than the panel's **Instances** count, which includes instances whose runs are all [stripped](scope#stripped-runs).

A condition's row names the code that only its untaken path leads to, for example "only path to `Main.kt:65`". If it says "the code after it also runs the other way", the condition always went one way but no code is dead because of it.

**Graph** opens the method in the [code path graph](unreached-clusters#the-code-path-graph), with its cluster highlighted if it is in one.

### Code that another service runs

A finding is about one service. When two services share a library of yours, a method that only one of them uses is never hit in the other. Open the method in the graph to check: **Hit in** names your tenant's other services that ran a method with the same class, name and parameters, and when each last did. It compares the names, so the two services can have different versions of the code. If there is no such service the line is missing, and if Otherlode can't look them up the line says so. **Not checked** names your services that aren't [tracked](scope#your-plan-tracks-a-fixed-number-of-services), because they are past your plan's limit. One of them may run the method too, so look there yourself. The page of a class with a finding, such as one that never loaded, has the same lines for a hit of any method of the class, and an open row on [Unreached clusters](unreached-clusters#read-a-cluster) has them for the cluster's root. They count every [watched](scope#a-service-watches-at-most-10-environments) production environment of those services, whatever scope you picked.

With an environment picked, **Hit in** also names this service's other environments that ran the method, such as "staging environment, 7 minutes ago".

## Never called

An endpoint is never called when a run in scope registered it and no run received a request for it. **Never called** is the [Endpoints](inventory#endpoints) page with **Status** set to that value.

An endpoint that the agent [found only when a request arrived](/docs/agent/endpoints#declared-and-discovered) is never listed here, because a request is what revealed it.

### When an endpoint module switched itself off

The agent counts requests with one module per framework. A module that hits a problem [switches itself off](/docs/agent/endpoints#modules-that-switch-themselves-off), and requests after that go uncounted. Otherlode then makes no never-called or stale claim about the module's endpoints and shows them as **Module disabled**. One run is enough, whatever the others counted. An endpoint with a call inside **Stale after (days)** still reads **Live**.

Sometimes the effect is wider or narrower:

- **Every endpoint is held back** when a run's module failed before it had reported any endpoint. Otherlode can't tell which routes it would have counted.
- **Only the module's own endpoints are held back** when you turned the module off yourself, or when it reports that it can't count routes.
- **Only the framework's endpoints are held back** when a Go build didn't weave the module, reported as `hook_unmatched`. `echo-4` and `echo-5` count as one framework here, and so do `chi-5` and `chi-1`.

On a full read this lasts for as long as the environment exists, even after the run expires. Once you've fixed the module, filter by version or seen-within to leave the old run out, or ask [support](mailto:support@otherlode.dev) to delete the environment.

### Outside routes

Frameworks register routes of their own, such as the handler for static files or the one behind `/error`. When a route's handler is outside your `includePackages`, Otherlode calls it an outside route. It is still judged, but the **Endpoints** page lists it apart from your own routes, and it isn't in the never-called count or the graph.

A route counts as your own unless every run in scope that declares it shows otherwise. If any of them covers the handler with its include rules, names no handler, or sent no include rules, the route is yours. A JVM run sends its rules with its [class listing](/docs/agent/classes#the-class-listing) or its static baseline, so a run with both switched off sends none.

For Go, the package that registered the route counts too. A route your code registers is your own even when its handler is another library's middleware. One that `net/http/pprof` registers by itself is outside.

In the API, `handler_included` marks each row, `outside=only` and `outside=exclude` filter by it, and the report counts outside routes in `endpoints.never_called_outside`.

## Never supplied

An optional parameter is never supplied when its function was called and every call left the parameter out. You could drop the parameter and use the default. Otherlode compares **Target hits**, the calls to the function, with **Omitted**, the calls that left the parameter out. One caller that supplies a value ends the finding.

There is no claim when:

- the function can be overridden, because calls to an override are counted elsewhere;
- the function is inline, generated (such as a data class's `copy`) or an [unread shape](#what-every-finding-shares);
- a run in scope [skipped](#without-evidence) the class of the parameter or the function;
- a run that knows the parameter or the function hasn't [settled](scope#runs-that-are-not-settled);
- the agent doesn't count calls to the function, so **Target hits** is a dash; or
- on a full read, the function ran more than a day before any run reported the parameter, since those calls may have supplied it.

**Never supplied** is the **Optional parameters** page with **Status** set to that value. The same filter offers **Always supplied**: the function was called and nobody relied on the default, so you could make the parameter required. That claim also covers functions that can be overridden. A parameter that some callers supply and others omit is only under **All parameters**.

A parameter with no name in the class file shows as `#` and its index. **Location** is the line of the default value.

## Never loaded

A class is never loaded when it exists in your application and no run in scope loaded it. A class that doesn't load reports nothing, so Otherlode needs a list of what should exist: the agent's static baseline. Turn on [`staticBaselineEnabled`](/docs/agent/classes#enable-the-baseline) to get this finding. **Without a complete baseline the page is empty, and that says nothing about your classes.**

A class is listed when all of these hold:

- A run in scope sent a complete baseline that declares the class. A run that stopped before it sent any counts, or while it was starting, doesn't count for this.
- No run in scope loaded it. A class the agent [skipped](/docs/agent/classes#skipped-classes) counts as loaded. On a full read, no production run ever did in the environments in scope.
- No live run could still turn out to have loaded it. A run sends its first list of loaded classes at its first flush, so until then it holds back every class in its baseline, or every class if it has no complete baseline.
- No JVM run in scope has [lost its history](scope#runs-that-lost-their-history), and no stripped run has.
- It didn't [fail to load](#failed-to-load) or [fail to initialise](#failed-to-initialise).
- At least one of its methods is code Otherlode [judges](#what-every-finding-shares).

The baseline can't see some classes, such as those in a WAR deployed after startup, and those are never listed. [What the scan covers](/docs/agent/classes#what-the-scan-covers) has the detail. Go classes are never listed either, because `otherlode-go` sends no baseline.

**Instances declaring** counts the instances whose latest complete baseline names the class.

## Failed to load

These are classes the JVM tried to load and couldn't. That is a deployment to fix, so the class is kept out of every other class finding and out of the clusters. The agent's docs explain [how it notices](/docs/agent/classes#failed-to-load).

A class is listed when a run in scope reported the failure and no run in scope loaded the class. On a full read, a class that any production run ever loaded is not listed. You don't need a baseline.

**Failing since** and **Last failed** are the first and latest time a run reported the failure. Version and seen-within filters don't change them. See [Failure dates](dates#failure-dates). A class that has been failing for months without anyone noticing may not be needed, and nor may a library that [only it uses](#dependencies-failed-to-load).

## Failed to initialise

These are classes the JVM found and then couldn't use, because verification failed or the static initialiser threw. Nothing in such a class can run in that JVM, so its zero counts say nothing about whether you need it. It is kept out of **Never initialised**, **Never instantiated**, **Never hit** and the clusters. The agent's docs have [more on the causes](/docs/agent/classes#failed-to-initialise).

A failure spreads to the class's subtypes, and they are listed too. When the verifier rejects a class or interface, everything that extends or implements it fails. When a static initialiser throws, subclasses fail, and so do classes that implement the interface if it has a default method.

A class is listed when it failed in a run in scope and no run in scope initialised it. Initialised means that its static initialiser finished or, for a class without one, that any of its code was hit. On a full read, a class that Otherlode has on record as initialised isn't listed.

- **Reasons** is **Static initialiser threw**, **Verifier rejected**, or **Unknown** when a newer agent sent a reason Otherlode doesn't know. A dash means the class failed only because a supertype did.
- **Carried from** names that supertype.
- **Failing since** and **Last failed** work as for [Failed to load](#failed-to-load), and are a dash for a class that failed only through a supertype.

## Never initialised

The class loaded, but its static initialiser never ran. So nothing used its static methods or fields, and nothing created an instance.

It is listed when a run in scope loaded it, it has a static initialiser the agent counts, and that initialiser has never run. A class without a static initialiser can't be judged this way. A Kotlin `object` always has one.

The row stands for all of the class's methods, so none of them is also on **Never hit**. The agent's docs explain [how classes come to load without initialising](/docs/agent/classes#never-initialised-and-never-instantiated).

## Never instantiated

The class loaded, but no constructor and no instance method ever ran. Otherlode checks the instance methods because libraries such as Gson, Kryo and Objenesis, and Java deserialisation, can create objects without calling a constructor.

Only a class with a constructor and at least one instance method that the agent counts can be listed. That leaves out interfaces, classes with only static methods, and Kotlin file facades. A class that is never initialised is listed there instead.

The row stands for the constructors and instance methods. Static methods can still run, so unused ones stay on **Never hit**.

**Known since** is the date of the newest constructor.

## Unreached clusters

A cluster groups never-hit methods under the one root that leads to them, so deleting the root frees them all. The panel counts clusters. See [Unreached clusters and the code path graph](unreached-clusters).

## Stale

**Stale hit** lists methods and condition paths that ran before, but not in the last 30 days. Change the number with **Stale after (days)**. [Dates](dates#how-exact-a-date-is) says how exact a last hit is. A full read includes code whose last hit came from a run that has since expired. A read with a version or seen-within filter lists only code that the selected runs hit.

It leaves out:

- code Otherlode [never judges](#what-every-finding-shares), and static initialisers;
- code that a run not yet [settled](scope#runs-that-are-not-settled) knows, since a newer hit may be on its way;
- code in a [skipped](#without-evidence) class;
- a condition path with [capped dates](dates#capped-dates), which can't prove a last hit. The page says how many it left out; and
- a condition inside a stale method, or behind a path that is itself listed.

**Stale endpoints** are on the **Endpoints** page, with **Status** set to **Stale**. They were called before, but not within **Stale after (days)**, which is 30 by default. An endpoint with counts behind or a [disabled module](#when-an-endpoint-module-switched-itself-off) is never stale.

## Unused dependencies

A dependency is one library, whatever its versions, merged across your instances. Each has one status, and two of them count as unused. **Unused dependencies** is the **Dependencies** page with **Status** set to **Unused**, which shows those two:

| Status | What it means |
|---|---|
| **Unloaded** | The library was on the startup classpath, and no class was ever loaded from it. Your code may still refer to it. **Sites** counts the places Otherlode knows of, and the open row lists them. |
| **Unreached** | Your code refers to it, but only from methods that were never hit or classes that never loaded. |

Don't remove a library on its status alone. Your code won't compile without a library that it refers to, so take out the code that does first. An empty **Sites** doesn't prove that there is none. Another library may need an unreached one. **Loaded classes** shows how much of it your service did load, such as "12 / 340".

Two more statuses are worth a look, but don't count as unused:

| Status | What it means |
|---|---|
| **Unreferenced** | Classes were loaded from it, but nothing in your code refers to it. |
| **No live reference** | It is either unreferenced or unreached. Otherlode can't tell which, because it doesn't have [all of your code's references](#telling-unreferenced-from-unreached). |

Most libraries with these two are ones your service needs: another library uses them, or a service lookup finds them, as with a JDBC driver. Pick either under **Status** to list them.

The other statuses make no claim that the library is unused:

| Status | What it means |
|---|---|
| **Used** | Classes were loaded from it, and your code has a [live reference](#what-makes-a-reference-live) to it. One is enough. |
| **Loaded** | Classes were loaded from it, but Otherlode can't judge the references. No run that lists it reports them, or the only use came from a [stripped run](scope#stripped-runs). A run that saw none of your classes reports none. For a Java run, check its [`includePackages`](/docs/agent/attach#choose-includepackages). |
| **Stale** | It is on the classpath, and no run in scope loaded a class from it, but an earlier run did. **Last loaded** says when. Only a full read shows this. |
| **Resources only** | It has no classes, like a native library or a jar of web assets, so a load count means nothing. |
| **Failed to load** | It has no live reference, and a class that [failed to load](#dependencies-failed-to-load) refers to it. |
| **Failed to initialise** | It has no live reference, and a class that [failed to initialise](#dependencies-failed-to-initialise) refers to it. |
| **Counts behind** | It would be unused, stale or without a live reference, but a run that could change that hasn't [settled](scope#runs-that-are-not-settled). On the JVM, **Unreferenced** doesn't wait, since it doesn't depend on hit counts. |
| **Without evidence** | It has no live reference, but one comes from a method whose zero count [proves nothing](#without-evidence), or from a method with no hits that is generated or an [unread shape](#what-every-finding-shares). |

### What makes a reference live

A reference from a method is live when the method has been hit. A reference from a class itself, such as its supertype or a field's type, is live when the class has loaded and didn't fail to load or initialise. So a Spring Data interface that extends `JpaRepository` keeps the library in use, although the interface has no code to run.

References in inline methods don't count. **Sites** on a row lists the places in your code that refer to the library. A reference to a class that nothing on the classpath provides is an [absent reference](inventory#absent-references), and the page links to those.

### Telling unreferenced from unreached

To say that nothing refers to a library, Otherlode has to see the code that never loaded as well. So every JVM run that lists the library needs a complete [static baseline](/docs/agent/classes#enable-the-baseline) from an agent that also records the references of classes with no code. If one run doesn't have that, or has seen none of your classes, the library reads **No live reference**.

Go runs need no baseline for this. One that [skipped](/docs/agent/classes#skipped-classes) a package, type or function can't tell the two apart either.

### Go dependencies

A Go dependency is a module in the binary's build info. Go links modules rather than loading classes, so a module that only Go runs list is never **Unloaded**, **Stale** or **Resources only**.

A blank import, such as `import _` for a driver, counts as a live reference. The agent sees only references from the packages it instruments, so a module that only another dependency imports reads **Unreferenced**. See [Go dependencies](/docs/go/dependencies).

### A listing that has not fully arrived

The agent sends its list of dependencies shortly after startup. Until every run in scope has sent its whole list, some dependencies can be missing, and one can read as unloaded although it has been used. The page says "The dependency listing has not fully arrived from 2 instances.", and the dependency counts in the panel carry a `~`.

You may see two other notes:

- "No in-scope run reports what your code references." No library can be judged by its references, so one with loaded classes reads **Loaded**, or **Counts behind** while a Go run is still arriving.
- "Some run that judged a dependency does not record all your code's references." Some libraries read **No live reference** for the reason [above](#telling-unreferenced-from-unreached).

## Dependencies failed to load

These libraries have classes loaded but no live reference, and one of the references comes from a class that [failed to load](#failed-to-load). They have the status **Failed to load** and aren't counted as unused. You need a complete static baseline to see them, because a class that failed to load reports no references itself.

Look at the class first. It may be failing because of this library, for example through a version clash. If the class has been failing for months and nobody needs it, the library may not be needed either. Each reference from the class shows how long it has been failing.

## Dependencies failed to initialise

These are the same, for a class that [failed to initialise](#failed-to-initialise). If a class that failed to load also refers to the library, the status is **Failed to load**. The library may be the cause of the failure, or may be needed again once you fix the class.
