---
title: Read API
description: How to read your findings as JSON, with every route, parameter, field, limit and error.
order: 120
---

The read API gives you what the web app shows, as JSON, so a script, a dashboard or a CI check can use it. Every route answers `GET` and changes nothing.

The base URL is `https://app.otherlode.dev/api/v1`. The host `ingest.otherlode.dev` is only for agents and collectors, and answers `404` to every API path.

Admin actions and the [audit log](audit-log) aren't in the read API. They need an admin signed in to the web app, and no key reaches them. Nor are [reports of wrong findings](findings#report-a-wrong-finding), which need someone signed in to the web app.

## Make a request

Ask an admin for an API key with the `read` scope, which they create [in the web app](api-keys), and send it as a bearer token. [`/me`](#get-me) is the quickest check that it works:

```bash
curl -H "Authorization: Bearer $OTHERLODE_READ_KEY" https://app.otherlode.dev/api/v1/me
```

This asks for the methods of the service `checkout` that production never ran:

```bash
curl -H "Authorization: Bearer $OTHERLODE_READ_KEY" \
  "https://app.otherlode.dev/api/v1/services/checkout/never-hit?environment=prod&kind=method"
```

The answer looks like this, with some fields of the row left out:

```json
{
  "rows": [
    {
      "kind": "method",
      "class_name": "com.acme.PromoCodes",
      "method_name": "apply",
      "method_descriptor": "(Ljava/lang/String;)Ljava/lang/String;",
      "line": 69,
      "instances_known": 3,
      "first_known_at": "2026-08-19T08:30:14Z",
      "dates_capped": false,
      "source_file": "PromoCodes.kt",
      "parameter_names": ["code"]
    }
  ],
  "total": 1,
  "capped_hidden": 0,
  "watched_since": "2026-08-19T08:30:12Z",
  "as_of": "2026-10-06T14:00:12Z",
  "from_snapshot": true
}
```

Compare a finding with `watched_since` before you act on it. Code that runs once a month reads as never hit until it runs. [Dates](dates) explains this.

A request can also answer `202`, which means that Otherlode is [still computing the result](#when-a-snapshot-is-not-ready), or `429`, which means that you're over the [rate limit](#rate-limit). Both say in `Retry-After` how many seconds to wait. A script should handle both.

## Routes

`/me` and `/services` stand alone. Every other route belongs to a service and goes after its [path](#name-a-service-in-the-path).

| Route | What it returns |
|---|---|
| [`/me`](#get-me) | The tenant your key belongs to. |
| [`/services`](#get-services) | Your services and their environments, with counts of their findings if you ask. |
| [`/report`](#get-servicesservicereport) | Every count behind a service's overview. |
| [`/instances`](#get-servicesserviceinstances) | The instances that reported, and the state of each. |
| [`/never-hit`](#get-servicesservicenever-hit) | Methods and conditions that never ran. |
| [`/stale-hit`](#get-servicesservicestale-hit) | Methods and conditions that ran, but not lately. |
| [`/never-loaded`, `/never-initialized`, `/never-instantiated`](#class-finding-routes) | Classes that were never used. |
| [`/failed-to-load`, `/failed-to-initialize`](#class-finding-routes) | Classes that are broken in a deployment. They aren't dead code. |
| [`/unreached-clusters`](#get-servicesserviceunreached-clusters) | Groups of code that only code that never ran leads to. |
| [`/endpoints`](#get-servicesserviceendpoints) | Endpoints, with their calls and status. |
| [`/optional-parameters`](#get-servicesserviceoptional-parameters) | Optional parameters, with the calls that left them out. |
| [`/dependencies`](#get-servicesservicedependencies) | Libraries, with their status and the code that references them. |
| [`/absent-references`](#get-servicesserviceabsent-references) | Classes your code references that couldn't be found. |
| [`/classes`](#get-servicesserviceclasses) | Method and condition counts for each class. |
| [`/probes`](#get-servicesserviceprobes) | The hit count of every method, branch outcome and optional parameter. |
| [`/unclassified`](#get-servicesserviceunclassified) | Classes that a scan found and the agent couldn't read or probe. |
| [`/removed`](#get-servicesserviceremoved) | Code that your latest deploys no longer contain. |
| [`/call-edges`](#get-servicesservicecall-edges), [`/class-call-edges`](#get-servicesserviceclass-call-edges), [`/method-call-edges`](#get-servicesservicemethod-call-edges) | The call graph, whole or around one class or method. |
| [`/hit-elsewhere`](#get-servicesservicehit-elsewhere) | Your other services that ran a method or a class of the same name. |
| [`/graph-roots`](#get-servicesservicegraph-roots), [`/graph-closure`](#get-servicesservicegraph-closure) | The entries into your code, and what each one leads to. |

## Name a service in the path

A service is known by its namespace and name together, so the same name in two namespaces is two services. Take both from [`/services`](#get-services).

| Service | Path |
|---|---|
| `namespace` is `null` | `/api/v1/services/{service}/...` |
| `namespace` is set | `/api/v1/namespaces/{namespace}/services/{service}/...` |

Both forms work for every route of a service and return the same thing. This page writes only the first.

Percent-encode each value once, as one path segment. A `/` in a name becomes `%2F`, as in `/api/v1/namespaces/team%2Fa/services/checkout/report`. Case matters: `Shop` and `shop` are two namespaces.

## Parameters many routes take

A route ignores a parameter it doesn't take, so check the spelling when a filter seems to do nothing.

### Scope parameters

Every route of a service except `/hit-elsewhere` takes these three. They choose the runs the answer covers, and [Scope and environments](scope) explains the choice.

| Parameter | What it keeps |
|---|---|
| `environment` | Runs in that environment. Upper and lower case are the same, so `PROD` matches `prod`. `none` means the runs that named none. The [dates](dates) in the answer are then that environment's too. |
| `version` | Runs that reported exactly that version. |
| `active_within_days` | Runs Otherlode heard from in the last so many days, a whole number from 1 to 36500. |

An empty value is the same as leaving the parameter out, so an unset variable in a script (`environment=`) reads every environment. An environment that the service never reported from, or a version that none of its stored runs has, gets a [`404`](#errors).

A **full read** is a request without `version` and `active_within_days`. It also counts the hits, calls and loads of runs that Otherlode has since deleted, and it leaves out code you have [removed](#get-servicesserviceremoved). A request with either parameter answers only for the runs it selects. Decide what to delete from a full read. [Scope](scope#what-a-version-or-seen-within-filter-changes) has the details.

### Paging

Every route that returns a list takes `limit` and `offset`, except `/services` and `/instances`, which return everything at once.

| Parameter | Default | Range |
|---|---|---|
| `limit` | 500 | 1 to 5000 |
| `offset` | 0 | 0 or more |

`total` in the answer counts the matching rows across all pages. To read them all, raise `offset` by `limit` until it reaches `total`. The order of the rows is fixed.

Otherlode can replace the stored result while you page, and then the pages don't fit together. If `as_of` changes between two pages and `from_snapshot` is `true` on either of them, start again from the first page. Two pages with `from_snapshot` `false` always differ in `as_of`, so don't start again for those.

### Filters shared by list routes

| Parameter | Routes | What it keeps |
|---|---|---|
| `class_prefix` | Every list route of a service except `/instances`, `/dependencies`, `/absent-references`, `/class-call-edges`, `/method-call-edges`, `/graph-roots` and `/graph-closure` | Rows whose class name starts with the prefix. That is the handler's class on `/endpoints`, the root's on `/unreached-clusters` and the caller's on `/call-edges`. On `/removed` it drops every endpoint and dependency. |
| `class_contains` | The same routes as `class_prefix` | Rows whose class name contains the text, in any letter case. A `$` counts as a dot, in the text and in the name. It matches the same class as `class_prefix`, and a row must pass both when you send both. |
| `known_for_days` | `/never-hit`, `/never-initialized`, `/never-instantiated`, `/unreached-clusters`, `/dependencies`, `/endpoints` | Code first known at least that many days ago, from 1 to 36500. |

A row with [capped dates](dates#how-a-filter-treats-a-capped-row) stays when its first known date is old enough. Otherwise `known_for_days` leaves it out, and `/never-hit`, `/dependencies` and `/endpoints` count it in `capped_hidden`.

On `/never-hit` and `/unreached-clusters`, `known_for_days` makes the request a [live read](#live-reads).

## How fresh an answer is

Most answers come from a stored snapshot, which is fast. The rest are worked out when you ask, which can be slow or fail on a large service. Every route of a service except `/instances` and `/hit-elsewhere` says which it was: `from_snapshot` is `true` or `false`, and `as_of` is when Otherlode read the data. Day filters such as `days` count back from `as_of`.

### Routes read from a snapshot

Every route of a service except `/instances` and `/hit-elsewhere` reads a snapshot when the request has no `active_within_days` and names one of these:

- no `environment` and no `version`
- an `environment` and no `version`
- an `environment` and one of its 3 newest versions, by when the version's latest production run there started

On the Team and Enterprise plans, the findings in a snapshot trail your data by up to about 20 minutes, and counts and dates such as `hits_total` and `last_hit_at` by up to about 2 hours. On the free plan, both trail by up to about 6 hours, except in a service's [first 24 hours](how-it-works#the-report-and-finding-pages-are-read-from-stored-snapshots), when it trails as on the other plans. They can trail by more when Otherlode has a backlog. [How findings are judged](how-it-works#the-report-and-finding-pages-are-read-from-stored-snapshots) says what starts a refresh.

### When a snapshot is not ready

A new service, environment or version has no snapshot at first, and every scope loses its snapshot when Otherlode changes how it judges findings. The routes then answer `202` with `Retry-After: 60` and no rows:

```json
{"status": "computing", "last_failed_at": null}
```

This isn't an error. Otherlode looks for missing snapshots every 5 minutes, so ask again in a minute or two.

`last_failed_at` is when Otherlode last tried to compute this snapshot and failed. After a failure it usually waits an hour before it tries that service again. A failure in another environment or version of the service holds this one back too, and leaves `last_failed_at` `null`.

### Live reads

These requests are never read from a snapshot, so Otherlode works them out when you ask:

- any request with `active_within_days`
- a `version` with no `environment`, or one that isn't among the environment's 3 newest
- `/never-hit` and `/unreached-clusters` with `known_for_days`
- a service or environment that only [test runs](/docs/agent/test-runs) reached

Otherlode runs one live read at a time, for all its customers. Those of your tenant, from keys and the web app, wait for each other first, and then for the shared turn. A live read can fail in three ways:

- It answers `503` when it waited 20 seconds and didn't get its turn. Try again after `Retry-After`.
- It answers `504` when it hadn't finished 54 seconds after the request arrived, waiting included. The same request is likely to fail again.
- It answers `422` when the service has too much data for the server's memory.

After a `504` or a `422`, send a request that a snapshot serves. Naming an environment or a version doesn't make a live read any smaller, because Otherlode loads the whole service either way. A shorter `active_within_days` doesn't always make it smaller either.

`/instances` reads current data too, but it takes no turn and has none of these limits.

## Rate limit

All your tenant's read keys share these limits, so a second key doesn't raise them:

- **Rate.** You can send 40 requests in quick succession, and after that 10 a second. Every route counts, `/me` included. An operator can set another rate for your tenant.
- **At the same time.** Otherlode works on 2 of your requests at once. Up to 8 more can wait, for at most 5 seconds each. So keep at most 10 requests open.

Past either limit you get `429` with `Retry-After`, a whole number of seconds from 1 to 600. Wait that long and send the request again. A request refused for the second limit still counts towards the rate.

```json
{"error": "rate limit exceeded"}
```

Otherlode can run on two servers, which count separately, so you may get up to twice these limits. Calls to Otherlode's MCP server with a read key count too. Requests from the web app don't. They have their own limit, 6 at once and 30 waiting, and no rate.

## Errors

An error is JSON with one field, `error`. The exceptions are a path that names no route, which gets a plain-text `404`, and a method other than `GET`, which gets a plain-text `405`.

```json
{"error": "service not found"}
```

| Status | `error` | What happened |
|---|---|---|
| `400` | Names the parameter and what it takes, such as "limit must be between 1 and 5000", "offset must be 0 or greater", "days must be a whole number from 1 to 36500" or `kind must be "method" or "branch"` | The parameter has a value the route doesn't take. |
| `400` | "class is required" | A route needs that parameter and it's missing. `/class-call-edges` and `/hit-elsewhere` need `class`, and `/method-call-edges` also needs `method_name` and `method_descriptor`. `/hit-elsewhere` takes those two together or not at all. |
| `400` | "service must not contain a NUL character", "service must be valid UTF-8" | The named part of the path, or the named parameter, isn't valid text. |
| `401` | "unauthorized" | There is no `Authorization` header, it isn't `Bearer <key>`, or the key is unknown, revoked or expired. A session cookie doesn't help when the header is there, even an empty one. |
| `403` | "this route needs a read key" | The key has the `ingest` scope. |
| `404` | "service not found" | Your tenant has no service with that namespace and name, or you encoded a name twice. |
| `404` | "service not tracked" | The service is past the [number your plan tracks](scope#your-plan-tracks-a-fixed-number-of-services). |
| `404` | "environment not found" | The service never reported from the `environment` you named, or the environment was deleted. |
| `404` | "environment not tracked" | The environment is past the [limit of 10](scope#a-service-watches-at-most-10-environments). |
| `404` | "version not found" | No stored run has the `version` you named. When you named an environment too, no stored run there has it. |
| `422` | "the call graph of this scope is too large to resolve" | Only the call graph and cluster routes answer this. See [A graph too large](unreached-clusters#a-graph-too-large). |
| `422` | "the scope is too large to read live" | A [live read](#live-reads) needs too much memory. |
| `429` | "rate limit exceeded" | You're over the [rate limit](#rate-limit). |
| `500` | "internal error" | Otherlode failed. |
| `503` | "unavailable" | Otherlode couldn't check your key, which may still be valid. Try again after `Retry-After`, 5 seconds. |
| `503` | "another read of live findings is running; try again" | A [live read](#live-reads) didn't get its turn. Try again after `Retry-After`, 5 seconds. |
| `504` | "the read did not finish in the time allowed" | A [live read](#live-reads) took too long. |

`/call-edges`, `/class-call-edges` and `/method-call-edges` can answer `200` for a scope where `/unreached-clusters`, `/graph-roots` and `/graph-closure` answer `422`, because clusters also need the calls your tests make. A live read gives up on a smaller call graph than a snapshot does, so a scope can be too large live and fine from its snapshot.

## Fields you will see everywhere

Times are RFC 3339 in UTC, such as `2026-09-24T21:40:10Z`. A value that doesn't exist is `null`, and an empty list is `[]`. The word `unknown` in place of a kind or a status means that a newer agent sent something Otherlode has no name for yet.

| Field | Meaning |
|---|---|
| `watched_since` | When the service first reported in the environment you named, or in any of them when you named none. `null` when nothing matches. |
| `first_known_at` | When a run first reported that the item exists. |
| `first_hit_at`, `last_hit_at` | When Otherlode first and last saw it run. Endpoints have `first_called_at` and `last_called_at`, optional parameters `first_omitted_at` and `last_omitted_at`, and dependencies `first_loaded_at` and `last_loaded_at`. A last date can trail the real one by up to an hour. See [Dates](dates). |
| `dates_capped` | `true` when the dates come only from the runs in scope. The real first date can be earlier, and the real last date later. A dependency with capped dates has no `last_loaded_at`. |
| `instances_known` | How many instances have a run in scope that knows the item. |

### How things are identified

Names are the agent's own, and there are no numeric IDs. Two rows are the same thing when these match:

| Thing | Identified by |
|---|---|
| Class | Its binary name, such as `com.acme.OrderService` or `com.acme.Outer$Inner`. |
| Method | Its class, its name and its descriptor, such as `(Ljava/lang/String;I)V`. |
| Endpoint | `verb`, `route_template` and `template_kind`. |
| Dependency | `identity_key`, the sorted `group:artifact` pairs of the library, joined with commas. A backslash, colon or comma inside a name has a backslash before it. |
| Instance and run | `instance_id` and `run_id`. |

The agent's pages on [classes](/docs/agent/classes), [endpoints](/docs/agent/endpoints) and [dependencies](/docs/agent/dependencies) say how each name is formed.

### When zero hits is not a finding

Rows on `/probes`, on the call graph routes and in clusters carry raw counts. A `hits_total` of 0 there doesn't mean that the code is dead. Read [`/never-hit`](#get-servicesservicenever-hit) for that, since it applies every rule. These fields say why Otherlode makes no claim:

| Field | Meaning when `true` |
|---|---|
| `counts_behind` | A run that knows the code isn't [settled](scope#runs-that-are-not-settled), so some of its hits may not have arrived. |
| `without_evidence` | No run that knows the code [could prove](findings#without-evidence) that it never ran. |
| `recorded_hit` | On a full read, the code was hit in a run that may since have been deleted. It counts as hit, whatever `hits_total` says. |

`generated_by` names the compiler feature that [wrote the code](/docs/agent/methods-and-branches#generated-methods), and `unread_shape` marks code whose [shape the agent can't read](/docs/agent/methods-and-branches#unread-shapes). Otherlode shows code with either mark and never judges it. Both read `none` for ordinary code.

- `generated_by` is `enum`, `data_class`, `default_impls`, `record`, `jvm_overloads`, `multifile_facade`, `case_class`, `static_forwarder`, `scala_object`, `value_class`, `kotlinx_serialization`, `trait_forwarder`, `class_delegation` or `go_generated_file`.
- `unread_shape` is `case_class`, `static_forwarder`, `scala_object`, `scala_enum`, `multifile_facade`, `coroutine_machinery`, `string_switch`, `kotlinx_serializer_object`, `value_class` or `trait_forwarder`.

## Your tenant and services

### `GET /me`

Names the tenant your key belongs to.

```json
{"tenant": "acme", "user": null, "agent": false}
```

`user` is `{"email", "role"}` for someone signed in to the web app, with `role` `admin` or `viewer`. A key belongs to no user, so it gets `null`. `agent` is `false` for a key and for the web app.

### `GET /services`

Lists every service a production run has reported, ordered by namespace and then name, with services that have no namespace first. Test runs count towards nothing here, and a service that only test runs reached is missing, though its own routes answer.

```json
{
  "services": [
    {
      "namespace": null,
      "name": "checkout",
      "instances": 3,
      "last_seen_at": "2026-10-06T14:02:51Z",
      "watched_since": "2026-08-19T08:30:12Z",
      "environments": [
        {"name": "prod", "watched_since": "2026-08-19T08:30:12Z"},
        {"name": "staging", "watched_since": "2026-09-02T11:47:30Z"}
      ],
      "not_tracked_environments": []
    }
  ],
  "not_tracked_services": [
    {
      "namespace": null,
      "name": "reports",
      "instances": 1,
      "last_seen_at": "2026-10-06T13:40:02Z"
    }
  ]
}
```

| Field | Meaning |
|---|---|
| `instances` | How many instances had a production run. One that restarted counts once. |
| `last_seen_at` | When Otherlode last heard from a production run. `null` when no instance is left. |
| `watched_since` | The earliest `watched_since` of the environments. |
| `not_tracked_environments` | Environments past the [limit of 10](scope#a-service-watches-at-most-10-environments). No finding counts their runs, though `instances` and `last_seen_at` do. |
| `not_tracked_services` | Services past the [number your plan tracks](scope#your-plan-tracks-a-fixed-number-of-services). Otherlode stores their runs and judges nothing from them. Their own routes answer `404` with "service not tracked". |

#### Add each service's finding counts

`/services?include=findings` adds a `findings` object to each entry of `services`. It saves you a `/report` request for each service. The counts are the ones `/report` gives with no `environment`, from the same snapshot.

```json
{
  "status": "ready",
  "as_of": "2026-10-06T14:00:12Z",
  "platforms": ["jvm"],
  "methods": {"known": 912, "never_hit": 41, "counts_behind": 0},
  "branch_sites": {"with_never_hit_outcome": 17, "counts_behind": 0},
  "classes": {"declared": 230, "loaded": 224, "never_loaded": 6, "counts_behind": 0},
  "endpoints": {"known": 28, "never_called": 3, "counts_behind": 0},
  "dependencies": {
    "known": 64,
    "unloaded": 2,
    "unreferenced": 1,
    "unreached": 0,
    "no_live_reference": 4,
    "counts_behind": 0,
    "listing_complete": true,
    "instances_awaiting_listing": 0
  }
}
```

Each count means what it means in the [report](#get-servicesservicereport). A zero finding beside a `counts_behind` above zero may not stay zero: that much code is [waiting for a run's counts](findings#what-every-finding-shares). A zero finding with nothing known says nothing about your code, because [Otherlode judged none of it](troubleshooting#every-finding-shows-a-dash). For classes, that means `declared` and `loaded` are both zero. Look at `status` first:

| `status` | Meaning |
|---|---|
| `ready` | The counts are there. |
| `computing` | The snapshot [isn't ready](#when-a-snapshot-is-not-ready). There are no counts, only `last_failed_at`. |
| `none` | Otherlode watches no environment of the service, so there is nothing to count. |

## A service as a whole

### `GET /services/{service}/report`

Every count behind the overview page, in one object. It takes only the [scope parameters](#scope-parameters), and it repeats `namespace`, `service`, `version` and `active_within_days` so you can see what it covers.

[Findings](findings), [Inventory](inventory) and [Unreached clusters](unreached-clusters) say what each finding means. Two counts share a name and differ in what they add up to: `methods.known` includes the methods Otherlode makes no claim about, and `branch_sites.known` doesn't.

**`methods`** counts methods that can be judged. Static initialisers are left out. `known` is the sum of the others.

| Field | Which methods it counts |
|---|---|
| `hit` | Methods that ran. |
| `never_hit` | Methods that never ran. |
| `in_class_findings` | Methods that never ran because their class was never initialised or never instantiated. The class is listed instead. |
| `in_never_hit_code` | Lambda bodies created in a method that never ran. [`/never-hit`](#get-servicesservicenever-hit) lists that method instead. |
| `unjudged_constructors` | Constructors of a class that no run constructed and that isn't a finding itself, such as the private constructor of a class with only static methods. |
| `counts_behind`, `without_evidence` | Methods with no hits and [no claim](#when-zero-hits-is-not-a-finding) either. |

**`branch_sites`** counts conditions and switches. `known` is `all_outcomes_hit` plus `with_never_hit_outcome`.

| Field | Which conditions it counts |
|---|---|
| `all_outcomes_hit` | Conditions where every outcome ran. |
| `with_never_hit_outcome` | Conditions with an outcome that never ran. |
| `in_never_hit_code` | Conditions inside code that a finding already lists. |
| `routine` | Conditions whose only outcomes that never ran are [routine](/docs/agent/methods-and-branches#routine-outcomes). |
| `withheld` | Conditions with no hits on an outcome that has no branch key, in an environment that has lost a production run. That run may have [held the hit](dates#capped-dates). |
| `counts_behind`, `without_evidence` | Conditions with an outcome that has no hits and [no claim](#when-zero-hits-is-not-a-finding). |

**`classes`**

| Field | Which classes it counts |
|---|---|
| `declared` | Classes Otherlode knows your JVM code has. |
| `loaded` | JVM classes that loaded. |
| `never_loaded`, `never_initialized`, `never_instantiated` | Classes on the [route of that name](#class-finding-routes). |
| `failed_to_load` | Classes that failed to load. They are in neither `declared`, `loaded` nor `never_loaded`. |
| `failed_to_initialize` | Classes that failed to initialise. They did load, so they are in `declared` and `loaded`, and in no class finding. |
| `all_inline_or_generated` | Classes with nothing in them that can be judged. |
| `unreported` | Classes that the agent found loaded and reported in no other way. They count as loaded. |
| `counts_behind` | Classes in a complete baseline that no run loaded, but that a run in scope [may still turn out to have loaded](findings#never-loaded). They are in none of the other counts. |
| `skipped` | Classes the agent [skipped](/docs/agent/classes#skipped-classes), so nothing that rests on missing hits is claimed about them. On a full read this includes classes a deleted run skipped. A Go run can skip a whole package, which counts every type and file in it. |

**`endpoints`**

| Field | Which endpoints it counts |
|---|---|
| `known` | Endpoints Otherlode can judge, including those in `without_evidence` and `never_called_outside`. |
| `called` | Endpoints that were called. |
| `never_called` | Endpoints with the status `never-called`, except the [outside routes](findings#outside-routes). |
| `never_called_outside` | Outside routes with the status `never-called`. |
| `without_evidence` | Endpoints with no calls and [no claim](#when-zero-hits-is-not-a-finding). |
| `module_disabled` | Endpoints with no calls, whose module switched itself off. They are in no other count. |
| `counts_behind` | Endpoints with no calls that an [unsettled run](scope#runs-that-are-not-settled) knows. They are in no other count. |

`known` can be more than `called` plus `never_called`. Endpoints that Otherlode learned of only from a request, and then lost the count of, are in `known` alone.

**`dependencies`** has `known`, a count for each [dependency status](#get-servicesservicedependencies) with underscores in place of hyphens, and `absent_references`. Four more fields say how far to trust them:

| Field | Meaning |
|---|---|
| `split_available` | `false` when Otherlode couldn't tell unreferenced libraries from unreached ones, usually because a run sent no complete [static baseline](/docs/agent/classes#enable-the-baseline). |
| `listing_complete` | `false` while some run hasn't sent its whole list of dependencies, so counts can be too low. |
| `instances_awaiting_listing` | How many instances have such a run. |
| `references_recorded` | `true` when some run reports what your code references. A run that saw none of your classes doesn't. |

A 0 in `unreferenced` or `unreached` means none only when `split_available` and `listing_complete` are both `true`.

**`instances`** counts instances, so one that restarted counts once.

| Field | Which instances it counts |
|---|---|
| `total` | Instances with a run that a finding can use. |
| `listed` | Instances on [`/instances`](#get-servicesserviceinstances). This adds those with only [stripped runs](scope#stripped-runs). |
| `with_complete_baseline` | Instances that sent a complete static baseline. |
| `ended_cleanly` | Instances whose latest run shut down cleanly. |
| `silent_without_final_flush` | Instances whose latest run didn't, and hasn't been heard from for an hour or for three flush intervals, whichever is longer. |
| `unsettled` | Instances with a run that isn't [settled](scope#runs-that-are-not-settled). |
| `verifier_unwatched` | Instances with a run whose agent couldn't see classes the JVM's verifier rejected. |
| `unplaced_verification` | Instances with a run that reported a rejected class it couldn't name. |
| `with_skipped_class` | Instances with a run in scope that skipped a class. |
| `history_lost` | Instances with a run in scope that [lost its history](#get-servicesserviceinstances). |
| `call_edges_not_recorded` | Instances with a Go run in scope that didn't [mark its call edges as recorded](unreached-clusters#go-methods-with-callers-not-recorded). |

A run counted in `verifier_unwatched` or `unplaced_verification` can't prove that anything never ran.

**`unreached_clusters`** has `state`, `count`, `methods_attributed`, `called_only_by_tests`, `test_only_unconfirmed`, `called_from_outside_scope`, `callers_not_recorded` and `largest`. When `state` is `graph_too_large`, the others are all `null`: Otherlode [didn't compute the clusters](unreached-clusters#a-graph-too-large), which doesn't mean there are none. Otherwise `state` is `ok`. `largest` is `{"root", "members_total"}` for the biggest cluster, with a `root` as on [`/unreached-clusters`](#get-servicesserviceunreached-clusters), or `null`.

**`disabled_endpoint_modules`** lists each endpoint module that was off, as `{"module", "kind", "kind_label", "reason", "instances"}`. A module that is off doesn't count calls, so its endpoints can't be judged. `kind_label` is a sentence you can show, and `reason` is the agent's own text. On a full read, the list includes modules that only a deleted run had off, with `instances` 0.

| `kind` | Why the module was off |
|---|---|
| `linkage_error` | The framework's version differs from the one the module was built for. |
| `advice_failed` | The module's own code threw. |
| `transform_failed` | The module, or a framework class it changes, couldn't be instrumented. |
| `route_walk_failed` | Reading the framework's routes threw. |
| `hook_unmatched` | The framework class has no method the module knows how to hook. For a Go run, the build didn't weave the module. |
| `too_many_routes` | The module has more routes than it can count. |
| `configured_off` | Your configuration turned it off. |
| `routes_not_counted` | The runtime gives the module no place to count requests. |
| `unspecified` | The agent gave no kind. |

**`framework_markers`** lists frameworks that the agent saw and whose endpoints Otherlode can't account for, as `{"id", "kind", "label", "classes", "instances"}`. `kind` is `started`, `configured` or, for a Go binary, `linked`. `label` is a sentence you can show, and `classes` names the classes or Go packages that prove it. See [Framework markers](inventory#framework-markers).

The rest:

| Field | Meaning |
|---|---|
| `platforms` | `go`, `jvm` or both, for the runs a finding can use. The field is missing when there is no such run. |
| `probes` | `inline` and `generated` count what the counts above leave out. `no_debug_info` counts code in classes that carry no line numbers. |
| `optional_parameters` | `known`, `never_supplied` and `always_supplied`. |
| `removed` | How many `classes`, `methods`, `endpoints` and `dependencies` are on [`/removed`](#get-servicesserviceremoved). No other count includes them. |
| `test_runs` | `count` and `last_seen_at` of the service's test runs, in every environment and version. |
| `stripped_runs` | How many [stripped](scope#stripped-runs) production runs the service has, in every environment and version. |
| `unread_shapes` | How many `methods` and `outcomes` have each [unread shape](#when-zero-hits-is-not-a-finding), and the `agent_versions` that sent them. |

### `GET /services/{service}/instances`

One row for each instance with a run in scope, last seen first. The rows are in `instances`. The route has no paging and is always up to date, so the answer has no `as_of`.

Most fields describe the instance's latest run in scope, the one that started last.

| Field | Meaning |
|---|---|
| `instance_id`, `run_id`, `version`, `environment`, `agent_version` | The instance and its latest run. `version` is `null` and `environment` is `none` when the run named none. |
| `runs` | How many of its runs are in scope. |
| `first_seen_at`, `last_seen_at` | When Otherlode first heard from the instance, and last heard from a run in scope. |
| `ended_cleanly` | `true` once the latest run's shutdown report arrived. |
| `deltas_received` | `true` once the latest run has sent counts. |
| `counts_behind_since` | When the latest run first said that some of its hits hadn't reached Otherlode. `null` when none are missing. |
| `starting` | `true` while the latest run is live and its application is still loading its classes. |
| `baseline` | `complete`, `incomplete` or `none`: the best [static baseline](/docs/agent/classes#never-loaded) of any run in scope. |
| `dependencies_listed` | `true` when every run in scope sent its whole list of dependencies. |
| `fields_stripped` | `true` when the latest run is [stripped](scope#stripped-runs), so no finding uses it. |
| `unknown_fields` | `true` when that is because its agent is newer than Otherlode. |
| `history_lost` | `true` when Otherlode deleted the run's data while its process kept running, so its counts name classes Otherlode has no record of. |
| `earlier_run_history_lost` | `true` when that happened to an earlier run in scope. |
| `earlier_run_unsettled` | `true` when an earlier run in scope isn't [settled](scope#runs-that-are-not-settled). |

A run that lost its history holds back every finding of its scope that rests on zero hits, except those about classes of the other platform, Go or the JVM. That ends when the run leaves the scope, which on a full read is when it expires. Restarting the process doesn't end it.

## Findings

### `GET /services/{service}/never-hit`

Methods and conditions that no run in scope ran. What each claim needs is in [Never hit](findings#never-hit).

| Parameter | Effect |
|---|---|
| `kind` | `method` or `branch` keeps only methods or only conditions. |
| `routine` | `include` adds [routine outcomes](/docs/agent/methods-and-branches#routine-outcomes), such as a null default that was never null. The default is `exclude`. |

It also takes [`class_prefix`, `class_contains` and `known_for_days`](#filters-shared-by-list-routes), and `known_for_days` makes it a live read. For optional parameters, use [`/optional-parameters`](#get-servicesserviceoptional-parameters). `kind=optional_argument` gets a `400` that says so.

The rows are in `rows`, by class, method and descriptor. A method comes before its conditions. A condition is one row however many outcomes it has, in the shape of a [site row](#site-rows). A method row has these fields, plus the [method naming fields](#method-naming-fields):

| Field | Meaning |
|---|---|
| `kind` | `method`. |
| `class_name`, `method_name`, `method_descriptor` | The method. |
| `line` | Its line, or `-1` when the class carries no line numbers. |
| `inlined_from_class_name` | The class the code was inlined from, or `null`. |
| `routes` | The endpoints the method handles, each `{"verb", "route_template", "template_kind", "template_kind_label"}`, as on [`/endpoints`](#get-servicesserviceendpoints). |
| `instances_known`, `first_known_at`, `dates_capped` | As in [every response](#fields-you-will-see-everywhere). |
| `generated_by`, `unread_shape` | The [marks](#when-zero-hits-is-not-a-finding). `unread_shape` is always `none` here. |
| `branch_index`, `branch_key` | Always `null`. |

`capped_hidden` counts what the list leaves out because its dates or its history can't be trusted. That is outcomes that `known_for_days` can't place, and outcomes without a branch key in an environment that has lost a production run. The second kind is counted even without `known_for_days`. See [Capped dates](dates#capped-dates).

### `GET /services/{service}/stale-hit`

Code that ran once, but not in the last `days` days. The rows are like those of [`/never-hit`](#get-servicesservicenever-hit).

| Parameter | Effect |
|---|---|
| `days` | How long ago the last hit must be, from 1 to 36500. The default is 30. |
| `kind` | As on `/never-hit`. |
| `order` | `last_hit`, the default, puts the stalest first. `class` uses the order of `/never-hit`. |

It also takes `class_prefix` and `class_contains`. A method row adds `first_hit_at`, `last_hit_at` and `hits_total`. On a full read `hits_total` can be 0, when the runs that hit the method have been deleted. The answer repeats the `days` it used. Rows with capped dates are left out and counted in `capped_hidden`.

### Code the finding holds back

`/never-hit`, `/never-loaded`, `/endpoints` and `/dependencies` answer `held_back`, so that you can tell a short list from one that is still filling up:

| Field | What it counts |
|---|---|
| `counts_behind` | Code with no hits that a run which isn't [settled](scope#runs-that-are-not-settled) knows. |
| `without_evidence` | Other code with no hits and [no claim](#when-zero-hits-is-not-a-finding). `null` on `/never-loaded`, which has no such count. |

Both cover the whole scope, whatever the class, status or framework filter, and equal the counts in the [report](#get-servicesservicereport). On `/never-hit`, `kind` narrows them to methods or conditions. `held_back` is `null` when `from_snapshot` is `false`, so read the report then. `/endpoints` and `/dependencies` also list that code as rows with a status of their own, unless you filter by `status`.

### Site rows

A site is one condition: a conditional jump or a switch. Its row lists every outcome of the site, and `in_finding` marks the ones that put it on the list. `/never-hit` and `/stale-hit` return site rows, and so does an [`untaken_outcome`](#get-servicesserviceunreached-clusters) cluster.

| Field | Meaning |
|---|---|
| `kind` | `branch`. |
| `class_name`, `method_name`, `method_descriptor`, `line` | The method that holds the site, and the site's line. |
| `site_key` | The agent's key for the site, or `null`. |
| `condition` | The condition as a list of `{"kind", "text"}`. Join the texts with nothing between them. `kind` is `code`, `string_literal` or `placeholder`. |
| `guard` | The `branch_index` of the outcome this site sits behind, or `null`. When that outcome is itself a finding, this site isn't listed. |
| `outcomes` | The outcomes, described below. |

It also has `instances_known`, `inlined_from_class_name`, `routes` and the [method naming fields](#method-naming-fields). Each outcome has `first_known_at`, `first_hit_at`, `last_hit_at`, `dates_capped` and these:

| Field | Meaning |
|---|---|
| `in_finding` | `true` when this outcome is the finding. |
| `branch_index`, `branch_key` | The agent's index and key for the outcome. Without a key, which is `null`, its dates are [capped](dates#capped-dates). |
| `role` | `taken`, `fall_through`, `case`, `default` or `loop_body`, or `null`. |
| `case_key`, `case_label` | For a switch case. `case_label` is a list like `condition`. |
| `hits_total` | Hits in the runs in scope. |
| `guarded_lines` | Lines that run only through this outcome, each `{"source_file", "first_line", "last_line"}`. |
| `partly_guarded_lines` | Lines that also hold code reached another way. |
| `routine` | `none`, `null_default`, `throw_only`, `finally_copy` or `error_return`. |
| `unread_shape` | As in [When zero hits is not a finding](#when-zero-hits-is-not-a-finding). An outcome with one is never `in_finding`. |

### Class finding routes

Each of these lists classes in `classes`, by class name, and takes `class_prefix` and `class_contains`.

| Route | What it lists |
|---|---|
| `/never-loaded` | Classes that a complete [static baseline](/docs/agent/classes#enable-the-baseline) found and no run loaded. Go classes are never listed, because the Go agent sends no baseline. |
| `/never-initialized` | Classes that loaded, but whose static initialiser never ran. |
| `/never-instantiated` | Classes that loaded and have a constructor and an instance method, none of which ever ran. |
| `/failed-to-load` | Classes that the JVM couldn't define. |
| `/failed-to-initialize` | Classes that the JVM rejected in verification or whose static initialiser failed, and their subtypes, which fail with them. |

Treat the last two as deployment problems to fix. They are never dead code.

A class that failed to load isn't on `/never-loaded`, and nor is one that a run which isn't [settled](scope#runs-that-are-not-settled) may have loaded. [Findings](findings#never-loaded) has every condition.

`/never-initialized` and `/never-instantiated` also take `known_for_days` and return `watched_since`. Rows on the first three routes have the [class naming fields](#class-naming-fields) and these:

| Field | Meaning |
|---|---|
| `class_name` | The class. |
| `methods` | Its method names, without a static initialiser. |
| `methods_generated_by`, `methods_unread_shape` | The [marks](#when-zero-hits-is-not-a-finding) of each method, in the order of `methods`. |
| `instances_declaring` | On `/never-loaded`, how many instances have the class in their baseline. |
| `instances_loading` | On the other two, how many instances loaded it. |
| `first_known_at` | On the other two, when the method that decides the finding was first known. |

A row on `/failed-to-initialize` has the fields below. A row on `/failed-to-load` has the same, without `reasons` and `carried_from`.

```json
{
  "class_name": "com.acme.pay.Gateway",
  "reasons": ["static-initializer-threw"],
  "carried_from": [],
  "instances_naming": 2,
  "first_failed_at": "2026-09-30T06:13:02Z",
  "last_failed_at": "2026-10-06T14:02:51Z",
  "failing_for_days": 6
}
```

| Field | Meaning |
|---|---|
| `reasons` | `static-initializer-threw`, `verifier-rejected` or `unknown`. Empty for a class that fails only because a supertype does. |
| `carried_from` | The supertypes whose failure this class shares. |
| `instances_naming` | How many instances the class failed on. |
| `first_failed_at`, `last_failed_at`, `failing_for_days` | When it was first and last reported as failed, and the whole days from the first to `as_of`. They are `null` when only a supertype was reported. See [Failure dates](dates#failure-dates). |

### `GET /services/{service}/unreached-clusters`

[Unreached clusters](unreached-clusters), largest first. The clusters are in `clusters`, and `limit`, `offset` and `total` count clusters. It takes `class_prefix` and `class_contains`, which match the root's class, and `known_for_days`, which makes it a live read.

| Field | Meaning |
|---|---|
| `root` | The code the cluster hangs from, described below. |
| `members_total` | How many methods the cluster has, those of `whole_classes` included. |
| `whole_classes` | Classes that are entirely in the cluster: `class_name`, `methods_total`, the [class naming fields](#class-naming-fields), and `finding`, which is `never_loaded`, `never_initialized`, `never_instantiated` or `null`. |
| `members` | The other methods, as [graph nodes](#graph-nodes). |
| `never_loaded_classes` | How many of the cluster's classes only a complete static baseline knows. |
| `test_callers` | Calls from your tests into the cluster. `caller` names the test method and its `line`, and `callee` is a [graph node](#graph-nodes). |
| `test_callers_total` | How many there are. |
| `test_only_unconfirmed` | `true` when a test calls an `uncalled` root and no run in scope has a [complete list of its classes](unreached-clusters#test-callers), so a caller in production that never loaded can't be ruled out. |

`members` and `test_callers` hold at most 200 entries each. The totals are always the full number.

The root is a [graph node](#graph-nodes) with these fields as well:

| Field | Meaning |
|---|---|
| `root_kind` | `reached_from_hit`, `uncalled`, `called_only_by_tests`, `called_from_outside_scope`, `callers_not_recorded`, `untaken_outcome` or `class_finding`. [Root kinds](unreached-clusters#root-kinds) explains each. |
| `reached_from` | For `reached_from_hit` and `class_finding`, the code that ran and calls the root. |
| `site` | For `untaken_outcome`, the [site row](#site-rows) of the outcome. The root's method fields name the method that holds it, and that method did run. |
| `finding` | For `class_finding`, the finding, as in `whole_classes`. The root is then a class, with an empty `method_name` and `method_descriptor`. |
| `outside_caller` | Why code Otherlode can't see [may call the method](/docs/agent/call-graph#outside-callers), or `null`. |
| `routes` | The endpoints the method handles. |

`outside_caller` is `{"kind", "type_name"}`. `type_name` is the type, variable or package that gives the reason, and can be empty.

| `kind` | Reason |
|---|---|
| `overrides_method` | The method overrides one from outside your code. |
| `callback_annotation` | It carries an annotation that frameworks look for. |
| `package_variable` | A Go package variable's initialiser refers to it. |
| `linkname` | A `//go:linkname` directive names it. |
| `cgo_export` | An `//export` directive exports it to C. |
| `assembly` | Its Go package has assembly, which may call it. |

## Inventory

### `GET /services/{service}/endpoints`

Every endpoint, in `endpoints`. A path and a regular expression with the same text are two endpoints.

| Parameter | Effect |
|---|---|
| `status` | Keeps one status, from the table below. The default is `all`. |
| `days` | Where `live` ends and `stale` begins, from 1 to 36500. The default is 30. |
| `outside` | `exclude` leaves out [outside routes](findings#outside-routes), and `only` keeps just those. |
| `framework` | Keeps one framework module, such as `jdk-httpserver`. |
| `order` | `route`, the default, sorts by verb, route and template kind. `never_called_first` and `live_first` sort by status. |

It also takes [`class_prefix`, `class_contains` and `known_for_days`](#filters-shared-by-list-routes). Page with `order=route`, since a call that arrives can move a row under the other two.

`never_called_first` puts `never-called` first, then `stale`, then `live`, and `live_first` reverses that. The strongest case leads: the longest-known never-called endpoint, the least recently called stale one, the most recently called live one. The statuses that claim nothing come last.

`status` is the first of these that fits:

| `status` | Meaning |
|---|---|
| `live` | It was called in the last `days` days. |
| `module-disabled` | A run had the endpoint's module switched off, so not every call was counted. `module_disabled` says more. |
| `counts-behind` | A run that knows it isn't [settled](scope#runs-that-are-not-settled), so calls may be missing. |
| `never-called` | It was registered, it has no calls, and at least one run [is evidence](findings#without-evidence) of that. |
| `without-evidence` | It would be `never-called`, but no run is evidence that it had no calls. |
| `stale` | It was called, but not in the last `days` days. |
| `not-judged` | Anything else, such as an endpoint found by a request whose count was lost, one that only a [stripped run](scope#stripped-runs) saw called, or one whose last call has a [capped date](dates#capped-dates). |

| Field | Meaning |
|---|---|
| `instances_known`, `first_known_at`, `first_called_at`, `last_called_at`, `dates_capped` | As in [every response](#fields-you-will-see-everywhere). |
| `verb` | The HTTP method, or `*` when the endpoint takes any. |
| `route_template` | The route, as the agent normalises it. A regular expression or servlet pattern is as the framework wrote it. |
| `template_kind` | `path`, `regex` or `servlet_pattern`. Only a `path` template is a path. |
| `template_kind_label` | The kind as text you can show, such as `Regular expression`. |
| `verbatim_template` | The route as the framework spells it. |
| `framework` | The endpoint module that reported it. |
| `discovery_source` | `registration` when the framework declared the route, or `dispatch` when a request revealed it. |
| `calls_total` | Calls in the runs in scope. |
| `call_recorded` | `true` on a full read when the endpoint was ever called. It then counts as called, even if `calls_total` is 0 because the runs were deleted. |
| `counts_behind` | `true` when there are no calls and a run that isn't settled may still deliver some. It can be `false` when `status` is `counts-behind`, for an endpoint that has some calls. |
| `module_disabled` | `true` when a run in scope, or on a full read any run of the environment, had the endpoint's module off. It is `true` for every endpoint when a module failed before it reported any endpoint, since nobody knows which routes it had. A module you turned off yourself, one that doesn't count routes, and a Go module the build didn't weave don't have that wider effect. |
| `handler_included` | `false` for an [outside route](findings#outside-routes), whose handler your include rules don't cover. `true` for one of your own. The field is missing when Otherlode can't tell. |
| `handler_class`, `handler_method`, `handler_descriptor` | The method that handles the endpoint, or `null` when the agent couldn't tell. |

The naming fields of the handler are here too, with `handler_` in front: every [method naming field](#method-naming-fields) except `class_source_file`. `handler_line` is the line of a handler that is a lambda, and `0` otherwise.

`capped_hidden` is always 0 without `known_for_days`.

### `GET /services/{service}/optional-parameters`

Every optional parameter the agent counts, in `optional_parameters`, by class, method, descriptor and parameter index. `status` can be `all`, the default, `never-supplied` or `always-supplied`, and the route takes `class_prefix` and `class_contains`. The conditions on each claim are in [Never supplied](findings#never-supplied).

A row has the [method naming fields](#method-naming-fields), `instances_known`, `first_known_at`, `first_omitted_at` and `last_omitted_at`, and these:

| Field | Meaning |
|---|---|
| `class_name`, `method_name`, `method_descriptor`, `line` | The function that takes the parameter. |
| `parameter_index`, `parameter_name` | Its position, from 0, and its name, or `null` when the class carries no debug information. |
| `omissions_total` | Calls that left the parameter out. |
| `target_hits_total` | Calls of the function, or `null` when no run in scope counts them. |
| `inline`, `overridable` | Whether the function is inline, and whether it can be overridden. |
| `generated_by`, `unread_shape` | The [marks](#when-zero-hits-is-not-a-finding) of the function. |

### `GET /services/{service}/dependencies`

Every library that a run in scope listed, in `dependencies`, in the order of the statuses below and then by `identity_key`.

`status` keeps one status. `unused` keeps the two that say a library was never loaded or that only code that never ran refers to it, and `all` is the default. The route also takes `known_for_days`.

| `status` | In `unused` | Meaning |
|---|---|---|
| `unloaded` | Yes | It was on the classpath at startup and no class was ever loaded from it. |
| `unreferenced` | No | A class was loaded, but nothing in your code references it. Another library may use it. |
| `unreached` | Yes | Your code references it only from code that never ran. |
| `no-live-reference` | No | One of the last two, without a static baseline to say which. |
| `failed-to-load` | No | It has no live reference, and a class that failed to load references it. |
| `failed-to-initialize` | No | The same, for a class that failed to initialise. |
| `counts-behind` | No | It would be `stale`, unused or `no-live-reference`, but a run isn't [settled](scope#runs-that-are-not-settled). |
| `without-evidence` | No | It would be `unreached` or `no-live-reference`, but the zero counts [prove nothing](findings#without-evidence). |
| `stale` | No | No run in scope loaded a class from it, but an earlier run did, at `last_loaded_at`. Only a full read gives this. Any other calls it `unloaded`. |
| `used` | No | Code that ran references it. |
| `loaded` | No | A class was loaded, and Otherlode can't say more. |
| `resources-only` | No | It holds no classes. |

Go modules have no loads, so one that only Go runs list is never `unloaded`, `stale` or `resources-only`. [Unused dependencies](findings#unused-dependencies) has the full rules.

While `listing_complete` is `false`, some of the `instances_awaiting_listing` instances haven't sent their whole list. Every row is right, but some libraries can be missing.

| Field | Meaning |
|---|---|
| `identity_key`, `status` | The library, as in [How things are identified](#how-things-are-identified), and its status. |
| `first_known_at`, `first_loaded_at`, `last_loaded_at`, `dates_capped` | As in [every response](#fields-you-will-see-everywhere). The two loaded dates are `null` when no class was ever loaded. |
| `identities` | The libraries in the jar, each `{"group_id", "artifact_id", "versions"}` with every version seen. A shaded jar has several. |
| `loaded_classes_total` | The most classes any run in scope loaded from it. |
| `class_count` | How many classes the jar holds, or `null` when no run said. |
| `discovery_sources` | How the agent found it: `startup_classpath`, `load`, or `build-info` for a Go module. |
| `sites` | Up to 50 places in your code that reference it, for `unreached`, `no-live-reference`, `without-evidence`, `failed-to-load` and `failed-to-initialize`. For `unloaded` and `stale` too, where an empty list doesn't mean that nothing references it. Empty for every other status. |
| `sites_total` | How many there are. |
| `sbom` | What your build's SBOM says, described below. |

`first_loaded_at` and `last_loaded_at` are about loading classes, which mostly happens at startup. They don't say when the library was last used.

A site has `class_name`, `method_name`, `method_descriptor`, `line` and the [method naming fields](#method-naming-fields). `method_name` and `method_descriptor` are `null` when the class itself holds the reference. These flags say why it isn't a live reference:

| Field | Meaning when `true` |
|---|---|
| `never_loaded` | The class was [never loaded](findings#never-loaded). |
| `counts_behind` | No run loaded the class, but one that isn't settled may have. |
| `failed_to_load` | The class failed to load. `failed_since` is when it first did, or `null`. |
| `failed_to_initialize` | The class failed to initialise. |
| `generated` | The method is generated or in a shape the agent can't read. |

#### What the SBOM says

`sbom` comes from the newest run in scope that lists the library and could match it. `version` is that run's service version, so you know which build it describes. [Dependencies](/docs/agent/dependencies) explains how the agent reads an SBOM.

| `match` | Meaning |
|---|---|
| `matched` | The jar is one component of the SBOM. `coordinates` names it, as `{"group", "name", "version"}`. |
| `not-listed` | No component fits the jar. |
| `ambiguous` | The agent couldn't settle on one component. |
| `no-sbom` | The newest run that looked found no SBOM. |
| `unreadable` | It found one and couldn't read it. `reason` says why. |
| `not-read` | No run in scope gave a result, for example because its agent doesn't read SBOMs. |

`paths` shows what brings a `matched` library in. It has one path for each of your direct dependencies that does, the shortest one, as a list of components from the direct dependency down to this one. A direct dependency has a path of one. A path leaves out components that the SBOM marks optional or excluded, unless the run matched one, so a library that only those bring in has no paths. A component that the SBOM refers to but doesn't describe has its reference as its `name`, a `null` `group` and an empty `version`. `paths` is empty, and `coordinates` is `null`, for every other `match`.

### `GET /services/{service}/absent-references`

Classes your code references that no class loader could find, often because an optional library isn't there. They are in `absent_references`, by class name, each with `class_name`, `sites` and `sites_total` as on [`/dependencies`](#get-servicesservicedependencies). `listing_complete` and `instances_awaiting_listing` mean the same as there.

### `GET /services/{service}/classes`

One row for each class with code in scope, in `classes`, by class name.

| Parameter | Effect |
|---|---|
| `class` | Keeps the class with exactly this name. |
| `routed` | `true` keeps classes that handle an endpoint, and `false` the others. |

It also takes `class_prefix` and `class_contains`. A row has the [class naming fields](#class-naming-fields) and these:

| Field | Meaning |
|---|---|
| `class_name` | The class. |
| `methods`, `branch_sites` | The counts of the [report](#get-servicesservicereport), for this class. |
| `routed` | `true` when a method of the class handles an endpoint. |
| `finding` | `never_initialized`, `never_instantiated` or `null`. |
| `failed_to_initialize` | `true` when the class is on [`/failed-to-initialize`](#class-finding-routes). |

### `GET /services/{service}/probes`

The raw counts behind the findings: every method, branch outcome and optional parameter that Otherlode knows, with its hits. A zero here [isn't a finding](#when-zero-hits-is-not-a-finding) by itself.

| Parameter | Effect |
|---|---|
| `kind` | Keeps `method`, `branch` or `optional_argument`. |
| `class` | Keeps the class with exactly this name. |
| `routed` | `true` keeps code whose method handles an endpoint, and `false` the rest. |
| `include_generated` | `true` adds [generated code](/docs/agent/methods-and-branches#generated-methods), which is left out by default. |
| `include_unread` | `true` adds code with an [unread shape](/docs/agent/methods-and-branches#unread-shapes), which is left out by default. |

It also takes `class_prefix` and `class_contains`. The rows are in `probes`, by class, method, descriptor and kind. Every row has `instances_known`, `first_known_at`, `first_hit_at`, `last_hit_at`, `dates_capped`, the [method naming fields](#method-naming-fields), `counts_behind`, `without_evidence`, `recorded_hit`, `generated_by` and `unread_shape`, and these:

| Field | Meaning |
|---|---|
| `kind`, `class_name`, `method_name`, `method_descriptor`, `line` | What was counted, and where. |
| `hits_total` | Hits in the runs in scope. For an optional parameter, the calls that left it out. |
| `inline` | `true` inside a Kotlin inline function, whose hits are never judged. |
| `inlined_from_class_name`, `routes` | As on [`/never-hit`](#get-servicesservicenever-hit). |

A `method` row can have `outside_caller`, as on a [cluster root](#get-servicesserviceunreached-clusters).

A `branch` row is one outcome. It has the fields of an outcome and its site from [site rows](#site-rows) (`branch_index`, `branch_key`, `role`, `case_key`, `case_label`, `guarded_lines`, `partly_guarded_lines`, `routine`, `site_key`, `condition` and `guard`), and these:

| Field | Meaning |
|---|---|
| `site_index` | The agent's index for the site. |
| `in_never_hit_code` | `true` when a finding already covers the code this sits in. |
| `claim_withheld` | `true` for an outcome without a branch key in an environment that has lost a production run. That run may have held its only hit, so don't show the outcome as never hit. |

An `optional_argument` row has `parameter_index`, `parameter_name`, `overridable` and, for a Scala constructor's default, `target_class_name`.

### `GET /services/{service}/unclassified`

Classes that a static scan found and the agent couldn't read or probe, in `classes`, by class name. Nothing is claimed about them. The route takes `class_prefix` and `class_contains`. Each row has `class_name`, `reason`, which is the agent's own text, and `bucket`:

- `unreadable`: the class file couldn't be read.
- `unprobed`: the class has nothing to count, such as an interface with only abstract methods.

### `GET /services/{service}/removed`

Classes, methods, endpoints and dependencies that every live run proves gone, so no finding lists them. [Removed](inventory#removed) says what proves it. Only a full read lists any: with `version` or `active_within_days`, `total` is 0. The route takes `class_prefix` and `class_contains`.

Each row in `rows` has a `kind` and `stopped_at`, which is when Otherlode last heard from a run that held the thing. The other fields depend on the kind:

| `kind` | Fields |
|---|---|
| `class` | `class_name` and the [class naming fields](#class-naming-fields) |
| `method` | `class_name`, `method_name`, `method_descriptor`, `line` and the [method naming fields](#method-naming-fields). `line` is `0` except for a lambda body. |
| `endpoint` | `verb`, `route_template`, `template_kind` and `template_kind_label` |
| `dependency` | `identity_key` and `identities` |

A method of a removed class has no row of its own. Rows are sorted by kind in the order of the table, and then by the fields that [identify the thing](#how-things-are-identified), byte by byte.

## Call graph

### Graph nodes

A graph node is one method in the call graph. `/call-edges` returns two for each call, and clusters are made of them. It has `class_name`, `method_name`, `method_descriptor`, `line`, `hits_total`, the [method naming fields](#method-naming-fields), the fields in [When zero hits is not a finding](#when-zero-hits-is-not-a-finding), and:

| Field | Meaning |
|---|---|
| `never_loaded` | `true` for a method in a class that only a static baseline knows. Its `line` is `0`. |

On a node, `counts_behind` is also `true` when a [stripped run](scope#stripped-runs) hit the method, and it's `false` once a full read has a recorded hit. A node with `counts_behind` or `without_evidence` and no hits counts as neither hit nor never hit in the clusters.

### `GET /services/{service}/call-edges`

Every call Otherlode knows between the methods in scope, in `edges`. It takes `class_prefix` and `class_contains`, which match the caller's class. Two methods can have several rows, such as a call and a creation. See [Call graph](/docs/agent/call-graph).

| Field | Meaning |
|---|---|
| `caller`, `callee` | The two methods, as [graph nodes](#graph-nodes). |
| `kind` | `call`, or `creates` when the caller makes a lambda or a body class that runs later. |
| `virtual` | `true` for a virtual call. There is already one row for each override in scope. |
| `declared_owner` | The class the caller's code names, which differs from the callee's class for an inherited or overridden method. |
| `guard` | The `branch_index` of the outcome that must run before the call, or `null`. |
| `captured_count` | For a lambda, how many leading parameters are values it captured. `0` otherwise. |

Rows are sorted by caller, callee, `kind`, `virtual`, `captured_count` and `guard`.

### `GET /services/{service}/class-call-edges`

The rows of `/call-edges` with either end in one class. `class` is required and matches the name exactly. A class with no calls gets an empty list.

```bash
curl -H "Authorization: Bearer $OTHERLODE_READ_KEY" --get \
  --data-urlencode "class=com.acme.Cart" \
  "https://app.otherlode.dev/api/v1/services/checkout/class-call-edges"
```

### `GET /services/{service}/method-call-edges`

The rows of `/call-edges` that have one method as `caller` or `callee`, so you can see what it calls and what calls it. `class`, `method_name` and `method_descriptor` are all required and match exactly.

```bash
curl -H "Authorization: Bearer $OTHERLODE_READ_KEY" --get \
  --data-urlencode "class=com.acme.Cart" \
  --data-urlencode "method_name=add" \
  --data-urlencode "method_descriptor=(Lcom/acme/Item;)V" \
  "https://app.otherlode.dev/api/v1/services/checkout/method-call-edges"
```

### `GET /services/{service}/hit-elsewhere`

Your tenant's other services that have run a method with this class, name and descriptor, in `services`, by namespace and name. Use it before you delete a never-hit method from a library that several services share. `class` is required, and all three match exactly. Send `class` alone to ask about any method of the class, as for one that [never loaded](#class-finding-routes).

```bash
curl -H "Authorization: Bearer $OTHERLODE_READ_KEY" --get \
  --data-urlencode "class=com.acme.Cart" \
  --data-urlencode "method_name=add" \
  --data-urlencode "method_descriptor=(Lcom/acme/Item;)V" \
  "https://app.otherlode.dev/api/v1/services/checkout/hit-elsewhere"
```

```json
{
  "services": [{"namespace": null, "name": "orders", "last_hit_at": "2026-09-24T21:00:00Z"}],
  "environments": [{"name": "staging", "last_hit_at": "2026-09-23T08:15:00Z"}],
  "not_tracked_services": [{"namespace": null, "name": "reindex"}]
}
```

The route compares names only, so the code can differ between the services. It reads the current data, over every production environment Otherlode watches, and takes no scope or paging parameters. `environments` lists the environments of the service you asked about that have run it, by name.

A service that is [not tracked](scope#your-plan-tracks-a-fixed-number-of-services) is never in `services`, even if it ran the method. `not_tracked_services` names your tenant's other services in that state, so check them yourself.

### `GET /services/{service}/graph-roots`

The places where your code is entered, which the [code path graph](unreached-clusters#the-code-path-graph) draws from. A root is an endpoint, or an entry method: a method that ran, that no endpoint handles, and that nothing which ran or may have run calls. `main`, a scheduled job and a message listener are typical. The methods that a static initialiser calls are entry methods too, when nothing that ran calls into its class.

[Outside routes](findings#outside-routes) aren't roots. Endpoints come first, in the order of `/endpoints`, and entry methods after them.

| Parameter | Effect |
|---|---|
| `status` | Keeps the roots with one flag: `dead`, `cluster-under` or `stale`. The default is `all`. |
| `search` | Keeps the roots that lead to a match. The text is looked for, ignoring case, in the route and the verb, and in the class and method names of everything the root reaches. For Kotlin functions outside a class, it's looked for in the file name too. `ANY` finds endpoints that take any verb. |
| `days` | When code counts as stale, from 1 to 36500. The default is 30. |

The roots are in `roots`. `total` counts those that match, and `roots_total` counts them all.

| Field | Meaning |
|---|---|
| `kind` | `endpoint` or `method`. |
| `status` | For an endpoint, its [status](#get-servicesserviceendpoints). For a method, `never-loaded`, `not-judged`, `never-hit`, `stale` or `live`. |
| `dead` | `true` for an endpoint that is never called. Always `false` for a method. |
| `stale` | `true` for a stale endpoint or method. |
| `cluster_under` | `true` when the root leads to an [unreached cluster](#get-servicesserviceunreached-clusters). |

For an endpoint whose handler Otherlode counts, `dead` and `stale` follow the handler's hits, so they can differ from `status`.

An endpoint root also has `verb`, `route_template`, `template_kind`, `template_kind_label` and `handler`, a `{"kind", "class_name", "method_name", "method_descriptor"}` or `null`. A method root has `class_name`, `method_name`, `method_descriptor`, `hits_total`, `recorded_hit` and `last_hit_at`.

```bash
curl -H "Authorization: Bearer $OTHERLODE_READ_KEY" --get \
  --data-urlencode "status=dead" \
  "https://app.otherlode.dev/api/v1/services/checkout/graph-roots"
```

### `GET /services/{service}/graph-closure`

Everything a set of roots leads to: endpoints, methods, classes and the edges between them. This asks what one endpoint can reach:

```bash
curl -H "Authorization: Bearer $OTHERLODE_READ_KEY" --get \
  --data-urlencode 'root={"kind":"endpoint","verb":"POST","route_template":"/checkout"}' \
  "https://app.otherlode.dev/api/v1/services/checkout/graph-closure"
```

The answer holds at most `budget` methods, the ones nearest the roots. When `cut` is `true`, there were more, and `methods_total` says how many.

| Parameter | Effect |
|---|---|
| `root` | A JSON object that names a root. Repeat it for up to 100. |
| `cluster` | A JSON object that names one [unreached cluster](#get-servicesserviceunreached-clusters), to start from all its code. |
| `budget` | How many methods to return, from 1 to 2000. The default is 500. |
| `days` | As on `/graph-roots`. |
| `status`, `search`, `limit`, `offset` | Without `root` or `cluster`, these pick the roots as `/graph-roots` does. With either, `status`, `search` and `offset` get `400`, and `limit` has no effect. |

With `search`, the methods on the way to each match come before the nearest ones, so a match deep under a root isn't cut off first.

A `root` is one of these:

- `{"kind": "endpoint", "verb", "route_template", "template_kind"}`. `template_kind` is `path` if you leave it out. Send the one `/graph-roots` gave you when it is something else.
- `{"kind": "method", "class_name", "method_name", "method_descriptor"}`.
- `{"kind": "class", "class_name"}`, for the class's static initialiser.

A `cluster` is `{"root_kind", "class_name", "method_name", "method_descriptor", "branch_index", "branch_key"}`. The answer's own `cluster` fields have this shape, so you can send one back. Leave out the method for a `class_finding` root. `branch_index` is required for an `untaken_outcome` root and `branch_key` goes with it.

A root that isn't in the graph is listed in `roots_not_found`. When none of them is, you get `400` with "no root names a node of the graph".

| Field | Meaning |
|---|---|
| `roots` | The roots the answer starts from, in the shape of `root`. |
| `roots_total` | How many roots matched. When it's more than `roots` holds, page through the rest or raise `budget`. |
| `methods_total` | How many methods the roots reach in all. |
| `cut` | `true` when that is more than `budget`. |
| `endpoints` | The endpoints, as on [`/endpoints`](#get-servicesserviceendpoints). |
| `methods`, `classes`, `edges` | Described below. |

The answer also repeats `budget` and `days`.

Each entry of `methods` has `class_name`, `method_name`, `method_descriptor` and `status`, as on a method root, and:

| Field | Meaning |
|---|---|
| `entry` | `true` for an entry method. |
| `naming` | The [method naming fields](#method-naming-fields), or `null`. |
| `probe` | The method's row on [`/probes`](#get-servicesserviceprobes), or `null` when it has none. |
| `node` | Without a `probe`, its [graph node](#graph-nodes) if some call names it. |
| `outcomes` | Its branch outcomes, as on `/probes`. |
| `stub` | `true` when Otherlode has no count for the method itself. It knows only the method's outcomes, or only that it handles an endpoint. |
| `cluster` | The unreached cluster it belongs to, or `null`. |
| `roots_cluster` | `true` when it is the root of that cluster. |
| `outcome_clusters` | How many clusters start at one of its outcomes. |

Each entry of `classes` has `class_name`, and:

| Field | Meaning |
|---|---|
| `naming` | The [class naming fields](#class-naming-fields), or `null`. |
| `finding` | `never_loaded`, `never_initialized`, `never_instantiated` or `null`. |
| `initialiser_ran`, `initialiser_hits` | Whether the static initialiser ran, and how often. |
| `cluster`, `roots_cluster` | As on a method. |

Each entry of `edges` has `from` and `to`, which name an endpoint, a method or a class in the shape of `root`, and:

| Field | Meaning |
|---|---|
| `kind` | `call`, `creates`, `handles` from an endpoint to its handler, or `initialises` into or out of a static initialiser. |
| `virtual` | `true` for a virtual call. |
| `shown` | `true` for an `initialises` edge between two classes that no call already links. The web app draws only those of the `initialises` edges. It is `false` on every other edge. |

## Shared row fields

These fields describe a class or a method as its source does, so you can show `OrderService.kt` or "lambda in `main`" in place of a compiler's name. They come from the newest run in scope that knows the code.

### Method naming fields

| Field | Meaning |
|---|---|
| `source_file` | The source file. For code inlined from another class, that class's file. |
| `class_source_file` | The source file of the row's own class. |
| `parameter_names` | The parameter names in order, or `[]` when the class file has none. |
| `generic_signature` | The generic signature as the class file has it, or empty. |
| `extension_receiver` | `true` when the first parameter is a Kotlin extension receiver. |
| `lambda_body` | `true` for the body of a lambda. |
| `lambda_interface` | The interface the lambda implements, or `null`. |
| `captured_count` | How many of a lambda body's leading parameters are values it captured. |
| `created_in` | For a lambda body or a method of a body class, the `{"class_name", "method_name"}` that creates it. Otherwise `null`. |
| `creation_ordinal` | A number that tells apart several lambdas or body classes of one creator, or `null` when nothing else could be meant. |
| `body_kind` | The kind of class, when it's written inside a method: `anonymous_class`, `object_expression`, `local_class` or `lambda_class`. Otherwise `none`. |
| `body_interface` | The interface or superclass of an anonymous class or object expression, or `null`. |
| `source_name` | The name a local class has in the source. Empty for any other class. |
| `kotlin_kind` | `none`, `kotlin_class`, `file_facade`, `synthetic_class`, `multifile_facade` or `multifile_part`. |

A row about Go code also has these. They are missing for the JVM, and when the agent's name for the code doesn't read as Go.

| Field | Meaning |
|---|---|
| `go_kind` | `type`, or `file` for the functions of one source file. |
| `go_package` | The import path, such as `example.com/shop/orders`. |
| `go_name` | The type, such as `Service`, or the file, such as `place.go`. |
| `go_signature` | The signature as Go writes it, such as `Place(ctx context.Context, o *orders.Order) error`. |

### Class naming fields

A row about a class has `created_in`, `body_kind`, `source_name`, `source_file`, `kotlin_kind`, `body_interface` and `creation_ordinal`, and for Go `go_kind`, `go_package` and `go_name`. They mean the same.
