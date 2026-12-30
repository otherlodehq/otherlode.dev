---
title: Inventory
description: The service list, the seven Inventory pages of a service, what each column and status means, and how class, handler and namespace names read.
order: 110
---

Use the Inventory pages to see what Otherlode holds for a service: which instances report, which classes, endpoints and dependencies it knows, and what your deploys have removed. They follow the [scope](scope) you picked. The [findings](findings) are worked out from the same data.

Every page except **Instances** is usually read from a [stored snapshot](how-it-works#the-report-and-finding-pages-are-read-from-stored-snapshots). **As of** says when that was worked out, and it can trail what your agents have sent. A page with no snapshot yet says "Computing…" and lists nothing.

## The service list

`https://app.otherlode.dev` opens on the list of your tenant's services. It covers every environment, whatever scope you last used.

A service appears once a production run has reached Otherlode. One that only [test runs](/docs/agent/test-runs) reached never does. The **Filter** box matches part of a namespace or a service name.

| Column | What it shows |
|---|---|
| **Service** | The service name, which opens its Overview in the environment you last picked for it in this browser. "Not tracked" means your tenant is past its [service limit](scope#your-plan-tracks-a-fixed-number-of-services). Such a service has no findings and doesn't open. |
| **Never hit**, **Never called**, **Never loaded**, **Unused dependencies** | The number of findings across every environment, as a link to that finding's page. `–` means there is no count: Otherlode is still computing it, the last refresh failed, some counts haven't arrived, or [nothing was judged](troubleshooting#every-finding-shows-a-dash), which the tooltip says. It also means that no environment is watched. A service with only Go runs has no count for **Never loaded**. |
| **Environments** | The service's watched environments. "2 not tracked" counts those past the [limit of 10](scope#a-service-watches-at-most-10-environments), and its tooltip names them. |
| **Instances** | The number of instances with a production run, in any environment. |
| **Last seen** | How long ago a production run last reported, or "never" when all its runs have expired. |
| **Watched for** | How long the service has been [watched](dates#watched-since), counted from its earliest environment. |

A `~` after a count means that [a dependency listing hasn't fully arrived](findings#a-listing-that-has-not-fully-arrived), so the count can still change.

Admins also see here when ingest refused payloads in the last 24 hours because your tenant [requires redacted payloads](require-redaction).

### Namespaces

A service is known by its namespace and its name together. Two services with the same name in two namespaces are two rows with separate data. Case counts in both, so `Shop` and `shop` are two namespaces.

When your services span more than one namespace, the list groups them. Services without one come last, under "not named".

A service opens at `/namespaces/{namespace}/services/{service}`, or at `/services/{service}` when it has no namespace.

### Services with no name

A **Name not set** badge marks a service whose name starts with `unknown_service`, which is what an agent sends when nobody named the service. Several unnamed services in one namespace merge into one. To name yours, set the agent's [`serviceName` and `serviceNamespace`](/docs/agent/configuration). See [The service is listed under another name](troubleshooting#the-service-is-listed-under-another-name).

## The Inventory group

The side panel of every service page lists the seven Inventory pages with a count beside each: [Instances](#instances), [Classes](#classes), [Endpoints](#endpoints), [Dependencies](#dependencies), [Absent references](#absent-references), [Unclassified](#unclassified-classes) and [Removed](#removed). The links keep your scope.

### The class filter

Classes, Endpoints, Unclassified classes and Removed have a **Class** box. It keeps the rows whose full class name contains the text, in any letter case, so `cart`, `Cart` and `com.acme.shop.` all find `com.acme.shop.CartService`. For a nested class, `Outer.Inner` and `Outer$Inner` both work. On Endpoints it matches the handler's class, so an endpoint with no known handler never matches. On Removed it hides every endpoint and dependency.

## Instances

The Instances page tells you which processes are reporting, and whether anything about them holds findings back. It lists each instance that has a run in scope, most recently seen first.

An instance is one instance ID, which the agent [sets or you choose](/docs/agent/configuration), and each process start under it is a new run. **Version**, **Environment**, **Ended cleanly** and **Latest run** describe the in-scope run that started last. The other columns cover all of the instance's in-scope runs.

| Column | What it shows |
|---|---|
| **Instance** | The instance ID, with a badge when something holds findings back. |
| **Version** | The service version, or a dash when the run reported none. |
| **Environment** | The environment. "not named" means that nothing named one. |
| **Last seen** | The latest report. |
| **Baseline** | `complete` when some run holds a complete [static baseline](/docs/agent/classes#never-loaded), `incomplete` when a scan has started to arrive and none is complete, or `none`. An earlier run's baseline still counts after a restart. |
| **Dependencies** | `listed` when every run has sent its whole dependency listing. Otherwise, or when a run lost its history, `incomplete`. |
| **Ended cleanly** | `yes` when the agent sent its final flush at shutdown. A process that is still running reads `no`, and so does one that was killed. |
| **Runs** | The number of runs. |
| **Latest run** | The run ID. |
| **First seen** | When Otherlode first saw the instance, whatever the scope. |

The badges mean:

| Badge | What it means |
|---|---|
| **Starting** | The application is still loading its classes. Until that is done, Otherlode [calls nothing the run knows unused](scope#runs-that-are-not-settled). |
| **No counts received yet** | Otherlode has heard from the run but has none of its counts. The effect is the same. |
| **Counts behind since** a time | Some of the run's counts haven't reached Otherlode. The effect is the same. |
| **An earlier run is not settled** | One of the three above holds for an older run. |
| **History lost**, **An earlier run lost its history** | The run's counts name classes that Otherlode [has no record of](scope#runs-that-lost-their-history), so no zero-count claim is made while it is in scope. |
| **Collector older than agent** | The collector dropped fields it didn't know, so the run is [in no finding](how-it-works#a-run-with-dropped-or-unknown-fields-makes-no-claim). See [what to do](troubleshooting#an-instance-is-kept-out-of-every-finding). |
| **Otherlode older than agent** | The run sent fields Otherlode doesn't know, so it is in no finding either. See [what to do](troubleshooting#a-run-carried-fields-otherlode-does-not-know). |

## Classes

The Classes page lists each class that has loaded in scope and has code to count, by class name. A class that never loaded isn't here. Look under [Never loaded](findings#never-loaded). The agent [leaves out](/docs/agent/classes#classes-the-agent-leaves-out) proxies and other generated classes.

| Column | What it shows |
|---|---|
| **Class** | The class, as a link to [its page](#the-class-page). See [How names read](#how-names-read). |
| **Methods**: **Total** | The methods Otherlode judges. Inline and generated methods, methods of an [unread shape](how-it-works#some-code-is-stored-and-shown-but-never-judged) and static initialisers are left out, so a class made only of those shows 0. |
| **Methods**: **Never ran** | The methods listed on [Never hit](findings#never-hit). A method that the class's own finding covers isn't counted here. |
| **Conditions**: **Total** | The conditions Otherlode judges, one for each place in the code. |
| **Conditions**: **Path never ran** | The conditions with at least one outcome that never ran. |
| **Routed** | `yes` when a method of the class handles an endpoint in scope. A filter keeps the routed or the unrouted classes. |
| **Finding** | **Never initialised**, **Never instantiated** or **Failed to initialise**, or a dash. |

The rows add up to the totals in the report.

### The class page

A class's page shows the counts from its row, its [graph](unreached-clusters#the-class-page-graph) and its methods. When Otherlode holds some of the class's zeros back, the counts say so: **In its class finding**, **Counts behind**, **Withheld** and **Without evidence**.

A class that never loaded has a page too, which names its finding **Never loaded**. The page's address holds the JVM class name, as `/services/{service}/classes/{class}`.

## Endpoints

The Endpoints page lists every endpoint the agent found, with its status and its calls. The agent's [endpoints page](/docs/agent/endpoints) says which frameworks it covers. If your service has routes and the page lists none, see [Framework markers](#framework-markers).

| Column | What it shows |
|---|---|
| **Status** | One of the seven statuses below. |
| **Endpoint** | The HTTP method, or `ANY` for an endpoint that takes every method, and the route template, such as `/orders/{id}`. A template that is a regular expression or a servlet mapping such as `*.do` shows as written, with the label **Regular expression** or **Servlet pattern**. |
| **Handler** | The handler's class and method. A dash means no instance could name it. |
| **Calls** | The calls summed over every run in scope. |
| **Last called** | When the endpoint was last called, or "never". |
| **Instances** | The number of instances in scope that reported the endpoint. |

The rows are grouped by status, with never called first. Choose **Status** in the header to reverse them. The statuses that claim nothing come last either way. [Outside routes](findings#outside-routes), which a framework registers for itself, are listed apart and aren't in the page's total.

Each endpoint has one status:

| Status | What it means |
|---|---|
| **Never called** | A run registered the endpoint, and no call to it has been counted or recorded. See [Never called](findings#never-called). |
| **Stale** | The endpoint was called, but not within **Stale after (days)**. |
| **Live** | The endpoint was called within **Stale after (days)**. |
| **Module disabled** | An [endpoint module](#modules-that-are-switched-off) was off in some run, so calls may have been missed. |
| **Counts behind** | A run that knows the endpoint has counts that [haven't all arrived](scope#runs-that-are-not-settled). |
| **Without evidence** | The endpoint has no calls, but no run that reports it is [evidence](findings#without-evidence) that it had none. |
| **Not judged** | The data can't say. The agent found the endpoint only when a request reached it and that count was lost, or only a [stripped run](how-it-works#a-run-with-dropped-or-unknown-fields-makes-no-claim) saw it called, or its last call has no reliable date. |

A recent call wins: an endpoint called within **Stale after (days)** reads **Live**, even when a module was off or counts are behind.

The page has three filters besides **Class**: **Status**, **Stale after (days)**, which defaults to 30 and counts back from **As of**, and **Framework**, which needs the framework's exact name.

### Modules that are switched off

When the agent couldn't count a framework's requests in some run, the notice **Endpoint modules switched off** names the module and the reason, followed by any detail the agent gave. On a [full read](scope#what-a-version-or-seen-within-filter-changes) the module stays listed after the run expires.

| The notice reads | What happened |
|---|---|
| "The framework release differs from the one the module was built for" | The agent hit a release it doesn't fit. The error follows, such as `java.lang.NoSuchMethodError`. |
| "A hook matched no method on the framework class it hooks" | The module found nothing to attach to, so it counts nothing there. |
| "The module's advice threw", "The module's transform threw, or a framework class it hooks failed to weave" or "Walking the framework's route objects threw" | The module failed while it was working. |
| "The build did not weave the module" | A Go build left the module out. |
| "The runtime has no dispatch point the module counts requests at" | A Micronaut runtime that the agent can't count on. The module lists no endpoints. |
| "The module has more routes than it can count" | The service has too many routes for the module. |
| "The agent's configuration kept the module off" | You switched it off. |
| "The agent did not say why" or "A kind Otherlode does not name; a newer agent sent it" | Otherlode doesn't know the reason. |

One run with a module off is enough to make its endpoints read **Module disabled**, and sometimes every endpoint of the service. [When an endpoint module switched itself off](findings#when-an-endpoint-module-switched-itself-off) says which are affected, and how to see findings again once it is fixed.

### Framework markers

A framework the agent has no module for reports no endpoints, which looks the same as a service that serves none. To tell the two apart, the agent reports a [marker](/docs/agent/endpoints#frameworks-with-no-module) when it sees such a framework, and the page lists it in a notice titled "Framework markers".

A marker says only what its label says. A JVM marker means the agent saw the framework's routing set up, and a Go marker means the binary links the framework's package. Neither proves that your service serves routes with it.

| Label | What the agent saw |
|---|---|
| A grpc-java server started | A grpc-java server started, an in-process server included. |
| An Armeria server started | An Armeria server started. |
| Undertow's own RoutingHandler configured | Undertow's own `RoutingHandler` configured, whether or not the server started. |
| Javalin 5's own Jetty server started | Javalin 5's own Jetty server started. |
| A Spring WebFlux router turned into a handler without a DispatcherHandler | A Spring WebFlux router turned into a handler by `RouterFunctions.toHttpHandler` or `toWebHandler`, whether or not it was served. |
| A Play server started | A Play server started. |
| A Helidon 4 web server serving its HttpRouting started | A Helidon 4 `WebServer` started. Helidon MP starts the same server for its JAX-RS resources. |
| Struts 2's dispatcher started | Struts 2's dispatcher started. |
| Grails' dispatcher servlet configured to serve | Grails created the dispatcher servlet that serves its URL-mapped controllers, whether or not requests are accepted. |
| The binary links gin | A Go binary links `github.com/gin-gonic/gin`. |
| The binary links chi | A Go binary links `github.com/go-chi/chi` or its `/v5` module. |
| The binary links echo | A Go binary links `github.com/labstack/echo`, or its `/v4` or `/v5` module. |
| The binary links gorilla/mux | A Go binary links `github.com/gorilla/mux`. |
| The binary links gRPC | A Go binary links `google.golang.org/grpc`. A service that is only a client does too. |

"A newer agent reported marker" and an id means that Otherlode doesn't know the marker yet. A marker goes when the runs that reported it expire. A marker isn't listed when the agent's version already counts what it reports. The report's [`framework_markers`](api#get-servicesservicereport) field gives the same list.

## Dependencies

The Dependencies page lists each library that a run in scope found, grouped by status. The agent's [dependencies page](/docs/agent/dependencies) says what counts as a dependency and how the agent identifies one.

| Column | What it shows |
|---|---|
| **Dependency** | Its `group:artifact` and versions. A shaded jar is one dependency with several identities, so it shows several lines. |
| **Loaded classes** | `12 / 340` when the jar's class count is known, and `12` when it isn't. The first figure is the most that any one run in scope loaded. |
| **Discovery** | How the agent found it: `startup classpath`, `class load` or both, or `build info` for a Go module. |
| **Known since** | When Otherlode first learned of the dependency. |
| **Last loaded** | When a run last loaded a class from it, or "never". This can be long before the dependency was last [used](dates#what-each-date-means). |
| **Sites** | The number of places in your code that reference the dependency. A dash for a status that doesn't rest on references, and for an unloaded or stale dependency when Otherlode knows of none. |

A Go module shows a dash for the loaded columns, since Go doesn't load classes.

### When the page lists no dependency

The usual reason is that the service ships as one shaded jar. Your own classes are in that jar, so the agent treats all of it as your code, and the libraries inside it aren't dependencies. The agent logs a line that ends with "its 212 classes outside the include rules are not reported as a dependency". To see dependencies, run the service with its libraries as separate jars, or as a Spring Boot jar, which keeps them whole inside it.

Otherwise the service may have no libraries, or the agent may not have [listed them yet](/docs/agent/dependencies#when-a-dependency-is-listed).

### Dependency statuses

The first two are the **Unused** group, which the counts include. [Unused dependencies](findings#unused-dependencies) says what each status needs.

| Status | What it means |
|---|---|
| **Unloaded** | On the startup classpath, and no run loaded a class from it. |
| **Unreached** | Referenced only from methods never hit or classes never loaded. |
| **Unreferenced** | Nothing in your code references it. Another library may use it. |
| **No live reference** | Nothing live references it, and Otherlode can't tell whether anything references it at all. |
| **Failed to load**, **Failed to initialise** | Only classes that [failed to load](findings#dependencies-failed-to-load) or [failed to initialise](findings#dependencies-failed-to-initialise) reference it. Review it before you remove it. |
| **Used** | A method with hits or a loaded class references it. |

The rest claim nothing:

| Status | What it means |
|---|---|
| **Counts behind** | It would be one of the findings, but a run has counts that [haven't all arrived](scope#runs-that-are-not-settled). |
| **Without evidence** | It would be one of the findings, but no run is [evidence](findings#without-evidence) for the zeros behind it, or a method that references it is generated or an unread shape. |
| **Stale** | On the startup classpath, and no run in scope loaded a class from it, though an earlier run did. |
| **Loaded** | Classes were loaded from it, and no run that lists it reports what your code references. A dependency that only a [stripped run](how-it-works#a-run-with-dropped-or-unknown-fields-makes-no-claim) loaded, referenced or used reads this way too. |
| **Resources only** | The jar holds no classes, as with a native library or web assets. |

### Where your code references it

Open a row to see **First loaded** and the places in your code that reference the dependency.

**Site** names the class, and the method when the reference sits in one. "(class level)" means it sits in no single method, and "(generated)" means the method is generated or an unread shape. **Class** says whether that class is loaded, never loaded, failed, or has counts behind. For a class that failed to load it gives the date, such as "Failed to load since 1 Jun 2026".

### Where a dependency comes from

**Brought in by**, in an open row, shows which of your direct dependencies bring the jar onto the classpath, according to your build's SBOM. The agent's [dependencies page](/docs/agent/dependencies#reading-your-applications-sbom) says how it reads the SBOM and matches each jar to a component.

| The line reads | What it means |
|---|---|
| Names joined by `›`, one line for each path | A direct dependency of your application, then each component between it and the jar. The jar itself is left out. A name's tooltip gives its `group:name` and version. |
| **Declared directly** | The jar is a direct dependency of your application. |
| **No path in the SBOM** | The agent matched the jar, but nothing in the SBOM leads to it. A path doesn't run through a component that the SBOM marks `optional` or `excluded`, unless the run found that component's jar. |
| **Not in the SBOM** | No component fits the jar. |
| **More than one SBOM component** | The agent couldn't pick one component: more than one fits, or it couldn't read the jar's hash while the SBOM gives hashes. |
| **No SBOM** | The agent looked for an SBOM and found none. |
| **SBOM unreadable** | The agent found an SBOM it couldn't read. The reason follows. |
| **SBOM not read** | No run gave an SBOM result for the dependency, as with an agent that doesn't read SBOMs. |

The paths describe one build: that of the newest run in scope that matched the jar against an SBOM. **SBOM of** names its version. When two paths are equally short, you see only one of them.

A jar whose identity has no group, such as `jaxb-runtime`, shows the `group:name` from the SBOM when the agent matched it. The API gives the same facts in the row's [`sbom` field](api#get-servicesservicedependencies).

## Absent references

The Absent references page lists classes that your code references and no class loader could find, with the places that reference them. That is often harmless: the code checks for an optional library that you don't ship. The class belongs to no dependency, so the Dependencies page doesn't list it. The agent's [dependencies page](/docs/agent/dependencies#absent-references) describes how it finds one.

## Unclassified classes

The Unclassified page lists classes that a static baseline found, that never loaded, and that Otherlode still can't call dead. They are in no finding.

| Column | What it shows |
|---|---|
| **Bucket** | `unreadable` when the scan found the class file and couldn't read or resolve it. `unprobed` when the class has nothing to count, such as an interface with only abstract methods. |
| **Reason** | The agent's own text for why. |

A class leaves the list once a run loads it. On a full read, a load by any earlier production run counts too. A class that a live run [not yet settled](scope#runs-that-are-not-settled) could still have loaded isn't listed until that run settles or stops.

The page needs a complete [static baseline](/docs/agent/classes#never-loaded). `otherlode-go` sends none, so the page lists nothing for Go.

## Removed

After a deploy that deletes code, look here to check that the code is gone. The page lists the classes, methods, endpoints and dependencies that every live run of the environment proves absent. They are left out of every finding. [Removed code](findings#removed-code) says what counts as proof, and why some deleted code isn't listed.

| Column | What it shows |
|---|---|
| **Kind** | `Class`, `Method`, `Constructor`, `Endpoint` or `Dependency`. |
| **Name** | The name, as the other pages show it. |
| **Stopped** | How long ago the last run that held it was last seen. |

A removed class is one row, and its methods have none of their own.

A row leaves the list when the runs that held the code [expire](data-kept#the-retention-period), since Otherlode keeps no record of a removal. It also leaves when the code comes back in a later run. Restored code keeps the dates it had, so code that was never hit before reads as never hit since Otherlode first knew it.

The page is empty when you name a version or a seen-within window, because the runs you selected [had the code](scope#a-version-or-seen-within-read-keeps-removed-code).

## How names read

Otherlode shows names the way your source wrote them, where the agent sent enough to work that out. Otherwise you see the name the compiler gave. A name's tooltip holds the full class name.

### Classes

| Class | How it reads |
|---|---|
| An ordinary class | Its simple name, with its package. |
| A Kotlin file with top-level functions, compiled as `CheckoutServerKt` | The source file, `CheckoutServer.kt`. |
| A Kotlin facade over several files | Its simple name, then "multi-file facade". Each file's own part reads as its source file. |
| An anonymous class or an object expression | "`HttpHandler` anonymous class in `main`", or "object expression in `main`". It leads with the interface it implements, or its superclass. |
| A local class | "`Local`, a local class in `main`". |

Classes that would read the same because one method creates them all are numbered, as in "second `HttpHandler` anonymous class in `main`". So are lambdas that one method creates on the same line. After "tenth" the number follows, as in "anonymous class 11 in `main`".

### Handlers

An endpoint's handler reads as its class and method, such as `OrderController.checkout`, with two exceptions:

- **A top-level Kotlin function** has no class, so its file follows: `handleCheckout in CheckoutServer.kt`.
- **A lambda** reads by its interface, the method that creates it and its line: "`HttpHandler` lambda in `main` at line 59". A Kotlin function type such as `Function1` tells you nothing, so it is left out. The lambda's parameters follow, such as `(exchange: HttpExchange)`.

### Signatures

A signature reads in Kotlin when the class's source file ends in `.kt`, and in Java otherwise.

| Source | Example |
|---|---|
| Kotlin | `(total: Double, currency: String, decimals: Int): String` |
| Java | `(double total, String currency, int decimals): String` |

A class built without debug information shows types and no parameter names. A Kotlin signature never shows `?`, because the class file doesn't record nullability for every member, so don't read a type without one as non-null. A lambda's signature leaves out the values it captures.

### Verbs and environments

An endpoint that takes every method reads `ANY` in the web app and `*` in the API. An environment or a namespace that nobody named reads "not named". In the API, that environment is `none`.
