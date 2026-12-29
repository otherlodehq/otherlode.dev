---
title: Troubleshooting
description: Look up a log line, a message, an empty page or an HTTP status from Otherlode, with its cause and its fix.
order: 150
---

Search this page for the text you see. Each entry gives the cause and then the fix.

| What's wrong | Go to |
|---|---|
| The collector or the agent logs an error | [The collector logs a refused payload](#the-collector-logs-a-refused-payload), [the agent logs a refused payload](#the-agent-logs-a-refused-payload) |
| Your service isn't in the list | [A service does not appear in the list](#a-service-does-not-appear-in-the-list) |
| A page is empty, or lacks something you expect | [A finding page is empty or lacks a row you expect](#a-finding-page-is-empty-or-lacks-a-row-you-expect) |
| A page doesn't load | [A page does not load](#a-page-does-not-load) |
| A count has a `~` after it | [A count shows a tilde](#a-count-shows-a-tilde) |
| You can't sign in | [Sign-in fails](#sign-in-fails) |
| The API answers an error | [The API answers an error](#the-api-answers-an-error) |

If your text isn't here, it may come from another part: see the [agent's](/docs/agent/troubleshooting) and the [collector's](/docs/collector/troubleshooting) own pages. Or email [support@otherlode.dev](mailto:support@otherlode.dev).

## The collector logs a refused payload

Otherlode didn't store something the collector forwarded. The agent keeps it and sends it again at a later flush, so nothing is lost while the application keeps running and you fix the cause. The exception is a static baseline or class listing that gets a [400](#backend-returned-400).

When Otherlode answers with a `4xx`, the line says `sink refused`:

```json
{"time":"...","level":"WARN","msg":"sink refused delta batch","error":"sink answered Unauthorized: backend returned 401 Unauthorized for service \"demo\" instance \"i1\"","status":401,"unlogged_sink_refusals":0,"backend_error":"unauthorized"}
```

For any other failure it says `sink rejected`:

```json
{"time":"...","level":"ERROR","msg":"sink rejected delta batch","error":"backend returned 503 Service Unavailable for service \"demo\" instance \"i1\"","reason":"server_error","unlogged_sink_failures":0}
```

The text in `error` holds the status, and the service and instance that sent the payload. Find the status below. If `error` has no `backend returned`, Otherlode never answered: look up the `reason`, such as `timeout`, in the [collector's own list](/docs/collector/troubleshooting#sink-rejected).

`backend_error` holds Otherlode's reason for a `401` or `403`. For other statuses the line doesn't say more than the status. The collector logs at most one line a minute for each payload type and cause, so one line can stand for many payloads.

### backend returned 400

Otherlode couldn't accept the content. A collector checks for the same faults before it forwards a payload, so either it is older than Otherlode's checks, or something between them changed the payload.

1. Upgrade the collector.
2. If it goes on, look for a proxy that rewrites or compresses request bodies.
3. If the line says `static baseline` or `class listing`, restart the application afterwards. The agent [doesn't send either again](/docs/agent/data-sent#after-a-failed-send) in the same process once it got a `400`.

The answer's body names the fault. The collector doesn't log it, so you see it only when you send a request yourself, as a `POST` with `Content-Type: application/x-protobuf` and your key in `Authorization: Bearer <key>`.

| Body | What is wrong |
|---|---|
| `malformed delta batch`, `malformed manifest`, `malformed static baseline` or `malformed class listing` | The body isn't valid protobuf. |
| `failed to read body` | The body didn't all arrive, or took more than 15 seconds. |
| `invalid delta batch: missing resource` | The payload doesn't say which service it is from. |
| `invalid delta batch: resource.service_name is empty`, `resource.service_instance_id is empty` or `resource.run_id is empty` | A name that every payload needs is empty. |
| `invalid delta batch: resource.service_name is "..", which no URL path can name`, or the same for `resource.service_namespace` | Neither can be `.` or `..`. |
| `invalid delta batch: resource.run_id is 5000 bytes, over the 1024-byte limit` | The limit covers `service_name`, `service_version`, `service_instance_id`, `environment`, `run_id`, `service_namespace` and `agent_version`. |
| `invalid delta batch: resource.environment holds a NUL byte` | The same fields can't hold a NUL byte. |
| `invalid delta batch: deltas[3].first_seen_at is out of range` | A time is before 1970 or after the year 9999. Check the clock on the application's host. Other lists and times read the same way. |
| `invalid manifest: classes_failed_to_initialize[0].reason is not set` | A failed class gives no reason. |
| `invalid manifest: dependencies[0].identities is empty` | A dependency has no identity. |
| `invalid static baseline: scanned_at is not set` | For a class listing, `listed_at is not set`. |
| `invalid static baseline: chunk_index is out of range for chunk_count` | Also `chunk_count must be at least 1` and `chunk_index is negative`, and the same for a class listing. |

A body that starts with `invalid` names the kind of payload next: `delta batch`, `manifest`, `static baseline` or `class listing`. The faults in `resource` can come with any of them.

**`backend returned 415`** means the wrong headers. The body is `unsupported content type` when `Content-Type` isn't `application/x-protobuf`, or `unsupported content encoding` when the request is compressed. The collector sends neither, so look for a proxy that compresses or rewrites requests.

### backend returned 401

The body is `{"error":"unauthorized"}`. Otherlode doesn't accept the collector's forward key:

- It is missing, or it isn't an Otherlode key. Those start with `otl_`.
- It was revoked or has expired. The **API keys** page marks such a key **Revoked** or **Expired**. You can't extend a key.

[Create an ingest key](api-keys#create-a-key) and give it to the collector:

- in the file that `OTHERLODE_COLLECTOR_FORWARD_AUTH_TOKEN_FILE` names, which the collector reads again every 30 seconds, or
- in `OTHERLODE_COLLECTOR_FORWARD_AUTH_TOKEN`. Restart the collector afterwards.

### backend returned 403

The key works, but Otherlode refuses the payload. `backend_error` says why.

#### this route needs an ingest key

The collector has a `read` key. Give it an `ingest` key instead, as for a [401](#backend-returned-401).

#### redaction_required

Your tenant [requires redacted payloads](require-redaction), and this one came without a valid `Otherlode-Redaction` header. The line's `error` names the service and instance it is from. The cause is one of these:

- **The collector has redaction off.** [Turn it on](/docs/collector/redaction) with your tenant's secret.
- **An agent sends straight to Otherlode**, such as one in a test JVM. Point it at a collector that has redaction on. An agent on its own is always refused.
- **A proxy drops the header, or adds a second one.** Let `Otherlode-Redaction` through unchanged.

#### redaction_secret_mismatch

The collector has redaction on, with a different secret from the one your tenant requires. Compare the `secret_fingerprint` the collector logs when it starts with the fingerprint on the **Redaction** page.

If the collector has the wrong secret, give it the one your other collectors use. If you changed the secret on purpose, [change the fingerprint](require-redaction#change-the-fingerprint).

### backend returned 404

The body is `404 page not found`. The request didn't reach ingest. Set the forward URL to exactly this:

```text
OTHERLODE_COLLECTOR_FORWARD_URL=https://ingest.otherlode.dev
```

- `app.otherlode.dev` doesn't take payloads.
- Don't add a path. The collector adds `/v1/otherlode/deltas`, `/v1/otherlode/manifest`, `/v1/otherlode/static-baseline` and `/v1/otherlode/class-listing` itself.
- A proxy in between has to pass those four paths on.

**`backend returned 405`** means that the request reached ingest and wasn't a `POST`. Something changed it on the way.

### backend returned 413

The payload is too large. The collector logs only the status, and there are two limits:

| Body | Limit |
|---|---|
| `request body too large` | 16 MiB |
| `payload has too many elements` | A number of entries for [each kind of payload](connect#read-what-ingest-answers) |

A proxy of yours can answer 413 too, with a lower limit. Check that first and raise it: the agent's payloads are [under 8 MiB](/docs/agent/data-sent#chunk-caps), so it needs no more than that.

Without a proxy, the likely cause is a single class with more entries than the limit. The agent splits its payloads far below the limits, but never splits a class. Email [support@otherlode.dev](mailto:support@otherlode.dev) with the time of the collector's line, and we can look up which limit it hit. A class that large can't be sent, so [leave it out](/docs/agent/troubleshooting#a-class-is-too-large-to-send) with `excludePackages`.

Until its counts get through, the instance shows **Counts behind since**, or **No counts received yet** if none ever did, and Otherlode [doesn't call code it knows unused](scope#runs-that-are-not-settled).

### backend returned 429

The body is `rate limit exceeded`. Your tenant sent more requests than its [ingest limit](connect#the-ingest-limit) allows. All your keys share that limit, so another key doesn't help.

If it clears up by itself, do nothing: a short burst loses nothing. If it keeps happening, email [support@otherlode.dev](mailto:support@otherlode.dev) to ask for a higher limit.

### backend returned 502, 503 or 504

Otherlode, or a proxy in between, was unavailable or busy. This normally clears by itself, and the agent sends the payload again. If it goes on for more than a few minutes, check your proxy, then email [support@otherlode.dev](mailto:support@otherlode.dev).

A 502 or 504 can come from a proxy you run. Treat a `backend returned 500` the same way. Otherlode answers 503 in these cases:

| Body | `Retry-After` | What happened |
|---|---|---|
| `{"error":"unavailable"}` | 5 | Otherlode couldn't check the key, or whether your tenant requires redaction. Your key may be fine. |
| `unavailable` | 5 | The sender gave up while Otherlode was looking up your tenant's request limit. |
| none | 5 | Otherlode couldn't store the payload. |
| none | 1 | Otherlode was busy with other payloads. |

### backend returned 200

`backend returned 200 OK, not 202` means that something other than Otherlode answered, such as a proxy with a default page. Only a `202` means that a payload was stored. Check `OTHERLODE_COLLECTOR_FORWARD_URL`, as for a [404](#backend-returned-404).

## The agent logs a refused payload

An agent that sends straight to Otherlode, with no collector, logs a `WARNING` with the status on the line after it:

```text
WARNING: otherlode: delta export failed, will retry next flush
dev.otherlode.shaded.export.ExportFailedException: otherlode: unexpected status 401 from https://ingest.otherlode.dev/v1/otherlode/deltas
```

Look the status up among the entries above, such as [401](#backend-returned-401), [403](#backend-returned-403), [404](#backend-returned-404), [413](#backend-returned-413), [429](#backend-returned-429) and [503](#backend-returned-502-503-or-504). Where one says to fix the collector's forward URL or key, fix the agent's `exportUrl` or `OTHERLODE_AUTH_TOKEN` and restart the application.

`answered 200, not 202, so the payload counts as not stored` means that `exportUrl` reaches something other than Otherlode, such as a proxy.

The agent's page has [the rest of its log lines](/docs/agent/troubleshooting).

## A service does not appear in the list

"No service has reported yet." means that your tenant has no service at all. "No service matches the filter." means that the **Filter** box hides them. Otherwise go through these in order.

### The first report has not arrived

An agent sends its first report within 60 seconds of starting, or within its `flushIntervalSeconds` if you changed that. If it takes longer, see [Nothing reaches Otherlode or the collector](/docs/agent/troubleshooting#nothing-reaches-otherlode-or-the-collector).

### The payloads are refused

Look for `sink refused` or `sink rejected` in the collector's log, or for `export failed` in the agent's if you run no collector. The [entries above](#the-collector-logs-a-refused-payload) say how to fix each.

### Only test runs have arrived

A service appears once a production run has reported. An agent started by the testkit, or with `testRun` on, reports [test runs](/docs/agent/test-runs), which never list a service and add to no finding. Run the service without `testRun`.

### The key belongs to another tenant

A service shows up only in the tenant whose key sent it. The tenant menu in the top bar names the tenant you're in. On its **API keys** page, look for a **Prefix** that matches the start of the key you gave the agent or the collector, such as `otl_ab12cd34`. If it isn't there, the key is another tenant's. Create one here, or [sign in to the other tenant](sign-in#the-tenant-picker).

### The service is listed under another name

A **Name not set** badge, or a name such as `unknown_service:java`, means that nobody named the service. Every unnamed service in a namespace shows as that one row, so yours may be merged with others. Set `OTHERLODE_SERVICE_NAME` or `OTEL_SERVICE_NAME` and restart it. An admin can then [delete the old service](data-kept#delete-a-service). See [Service identity](/docs/agent/configuration#service-identity).

A service without a namespace is under "not named" when your other services have one.

### The service is not tracked

"Not tracked" after the name means that you have more services than [your plan tracks](scope#your-plan-tracks-a-fixed-number-of-services). Otherlode stores what the service sends but shows no findings for it. The API answers `404` with `{"error":"service not tracked"}`.

- **If you see services you don't recognise**, their names probably change at each start, for example because they contain a pod name. Give the service a fixed name, then [delete the others](data-kept#delete-a-service).
- **Otherwise** delete a service you don't need, or email [support@otherlode.dev](mailto:support@otherlode.dev) to raise the limit. A service that stops reporting gives up its place after 30 days, if another one is waiting.

You may have come here from a line that starts like one of these. The agent and the collector each repeat theirs about once an hour for a service, and no setting of theirs changes it:

```text
otherlode: Otherlode stores this service's payloads but does not track the service, because the tenant's plan tracks no more services
```

```json
{"time":"2026-10-29T08:28:22.418Z","level":"WARN","msg":"backend stores the service's payloads but does not track the service, because the tenant's plan tracks no more services","notice":"service-over-cap","namespace":"","service":"checkout"}
```

The same lines about an environment, with the notice `environment-not-tracked`, mean that the service reports from [more than 10 environments](scope#a-service-watches-at-most-10-environments).

## A finding page is empty or lacks a row you expect

A finding covers only the runs in [scope](scope), and only code that those runs can prove something about. Check the scope first.

### The page is empty or shows an error after you change the scope

The runs you picked may not exist. "Environment not found" or "Version not found" in an error says so. If the **Environment** picker shows `(unknown)` after a name, such as `staging (unknown)`, the service never reported from it, or it was deleted. `(not tracked)` means that it is past the [limit of 10](scope#a-service-watches-at-most-10-environments). Pick another environment, or **All environments**, and clear any version or seen-within filter.

You may also see "No instances in this scope.", "No class failed to load in this scope." or "No class failed to initialise in this scope." The last two are good news as long as the scope has instances.

### Every finding shows a dash

`–` for **Never hit** with the tooltip "0 methods judged" means that Otherlode knows none of the service's code, so it can't say whether any is unused. The overview says "0 methods judged" too. The usual causes:

- **The include setting matches none of your packages.** A Java agent counts only the packages in [`includePackages`](/docs/agent/attach#choose-includepackages), and a Go build only those in [`OTHERLODE_INCLUDE_PACKAGES`](/docs/go/configuration). Compare the setting with the package names in your source, correct it, and restart or rebuild the service.
- **The run has only just started.** Its first methods arrive within a few flush intervals. If the dash stays, check the include setting.
- **Every run is [kept out of every finding](#an-instance-is-kept-out-of-every-finding).** The badge on the **Instances** page says why.

Each count has its own reason. "0 endpoints judged" beside a number for **Never hit** means that the agent found no endpoints, which is right for a service that serves none. If yours does, see [which frameworks the agent covers](/docs/agent/endpoints).

### The overview shows no graph

| Message | Cause and fix |
|---|---|
| "No run in scope." | No run matches the scope. [Change it](#the-page-is-empty-or-shows-an-error-after-you-change-the-scope). |
| "Nothing judged." | Runs match, but all of them are [kept out of every finding](#an-instance-is-kept-out-of-every-finding). **Instances** in the evidence list then reads "2, all kept out of every finding". |
| "No endpoints or entry methods to draw" | The runs reported nothing to start a graph from. If a line such as "A grpc-java server started" follows, the service uses a [framework the agent doesn't cover](inventory#framework-markers). If a line such as "chi-5: The build did not weave the module" follows, an [endpoint module is off](inventory#modules-that-are-switched-off). |

### The call graph is too large to resolve

"The call graph is too large to resolve." means that Otherlode gave up on this scope's **Unreached clusters** and code path graph. It doesn't mean that there are none. Every other finding is unaffected.

Clear any version or seen-within filter and **Known for at least (days)**, because the unfiltered page [allows a larger graph](unreached-clusters#a-graph-too-large). If you still see it, email [support@otherlode.dev](mailto:support@otherlode.dev) with the service's namespace, name and environment.

### Never loaded is empty

Otherlode can list a class that never loaded only if the agent sent a list of all your classes. Turn on [`staticBaselineEnabled`](/docs/agent/classes#enable-the-baseline) and wait for the scan to finish.

To see whether that has happened, look at **Instances** in the evidence list, in the top bar. "3, all with a complete baseline" is what you want. "3, 2 with a complete baseline" is enough for a finding, but the third instance can hold rows back while it is live and has sent no counts. If no instance has a complete baseline, the page stays empty.

If there is no **Never loaded** item at all, the service is written in Go, which [sends no such list](findings#counts-in-the-panel). [Never loaded](findings#never-loaded) lists every condition.

### A class is under Failed to load and not under Never loaded

The JVM tried to load the class and couldn't, so Otherlode doesn't call it unused. Fix the deployment. The overview counts these, such as "2 classes failed to load", and the **Failed to load** item appears only when there are some. See [Failed to load](findings#failed-to-load).

### A class is under Failed to initialise and not under Never initialised

The JVM found the class and couldn't use it, because its static initialiser threw or the verifier rejected it. Its code could never run, so Otherlode doesn't call it, or a class that fails because of it, unused. The **Reasons** column says which of the two it was, and **Carried from** names the superclass or interface that failed. The overview counts these, such as "2 classes failed to initialise". See [Failed to initialise](findings#failed-to-initialise).

### A method or endpoint reads without evidence

A method has 0 hits and isn't under **Never hit**, or an endpoint reads **Without evidence** and not **Never called**. The overview counts them, such as "3 methods and conditions without evidence". Otherlode can't tell whether the code was unused or a hit went unreported. The overview says which it is:

| The overview says | What to do |
|---|---|
| "1 instance with the verifier unwatched" | The agent couldn't watch this JVM for classes that fail verification. Look in its log for `classes the JVM's verifier rejects will not be named on this JVM` or `reading the verifier's rejections failed`. |
| "1 instance with an unplaced verification failure" | Some class failed verification, and the agent couldn't tell which. Look for a `VerifyError` in the application's log. |
| "1 instance skipped a class" or "2 skipped classes" | The agent couldn't count anything in a class. See below. |

For the first two, the finding comes back once another run that can prove it reports the same code, for example after a restart.

**A skipped class** holds back every finding about its code, whatever other instances report. An endpoint isn't affected. To fix it:

1. Find the reason in the agent's log. The agent logs a line for each class, such as `otherlode: instrumentation failed for com.acme.shop.Report, class will run uninstrumented`. [A class is skipped](/docs/agent/troubleshooting#a-class-is-skipped) explains each. A Go agent can skip a whole package.
2. Fix it and restart the application.
3. The findings don't come back by themselves, because Otherlode remembers that the class was skipped, even after that run has expired. Use a version or seen-within filter that leaves the old run out, or email [support@otherlode.dev](mailto:support@otherlode.dev) to have the environment deleted.

[Without evidence](findings#without-evidence) has the full rules.

### A method or condition is not under Never hit

Usually it is in one of these places:

- **Another row covers it.** A condition inside a method that never ran isn't listed on its own, nor is a method of a class that was [never initialised or instantiated](findings#never-hit).
- **It is routine.** "1 condition not listed, since its untaken path is routine", or "3 conditions not listed, since their untaken paths are routine", has a **Show** link.
- **It is never judged**, because it is an [inline or generated method](findings#what-every-finding-shares), or compiler output the agent doesn't recognise, which the overview counts as "in unread shapes".
- **Its counts are behind.** The overview says so, such as "3 methods and conditions with counts behind". [Wait for the run to settle](scope#runs-that-are-not-settled).
- **A run lost its history**, which holds back every such finding. The evidence list has a **History lost** line. [What to do](scope#runs-that-lost-their-history).

### Rows vanish after you set Known for at least or Stale after

"1 condition path was left out because its dates are not known for the whole service." With more than one, it reads "4 condition paths were left out because their dates are not known for the whole service." Otherlode can't tell how old these are, so a filter by days leaves them out. Clear **Known for at least (days)** to see them on **Never hit**. **Stale hit** always leaves them out. The API counts them as `capped_hidden`.

The sentence can show with no filter set. Then a run that might have held the only hit has been deleted, and Otherlode no longer calls those paths never hit. See [Capped dates](dates#capped-dates).

### An instance is kept out of every finding

A **Collector older than agent** badge on the **Instances** page means that your collector dropped fields it didn't know. Otherlode can't tell what is missing, so it bases no finding on that run. **Upgrade the collector to the agent's version or later.** Runs that start after that count. See [the collector's own warning](/docs/collector/troubleshooting#the-collector-warns-that-it-dropped-fields-it-does-not-know).

Until the old run expires:

- What it did use is still protected: Otherlode doesn't list code as unused if such a run hit, called or loaded it. [How findings are judged](how-it-works#a-run-with-dropped-or-unknown-fields-makes-no-claim) has the full list.
- The evidence list says how many there are: **Stripped runs** reads "1 run, kept out of every finding", and **Instances** something like "3, 2 judged with a complete baseline, 1 kept out of every finding".
- The badge describes the instance's latest run only. An instance with the badge can still count through an earlier run, and then **Instances** doesn't call it kept out.

A service whose runs are all like this is still in the service list.

### A run carried fields Otherlode does not know

An **Otherlode older than agent** badge means that the agent is newer than Otherlode, and sent something that Otherlode can't read yet. The run is left out of findings as [above](#an-instance-is-kept-out-of-every-finding).

You don't have to change anything. Runs that start once Otherlode has caught up count in full. If new runs keep getting the badge, email [support@otherlode.dev](mailto:support@otherlode.dev).

### A never-called endpoint is missing

If it reads **Module disabled** on the **Endpoints** page, the agent stopped counting that framework's requests in at least one run, so nobody knows whether the endpoint was called. The notice **Endpoint modules switched off** on the same page [gives the reason](inventory#modules-that-are-switched-off). Fix it, and then [leave the old run out](findings#when-an-endpoint-module-switched-itself-off) to get the finding back.

If it reads **Counts behind** or **Without evidence**, see [the entry on evidence](#a-method-or-endpoint-reads-without-evidence).

### The dependency lists look short

"The dependency listing has not fully arrived from 2 instances." An agent sends its list of dependencies shortly after startup, so wait a little. A dependency can be missing until then, or read as unloaded although it was used.

Two other notes can show there: "No in-scope run reports what your code references." and "Some run that judged a dependency does not record all your code's references." Both mean that Otherlode can say less about whether your code [references a dependency](findings#a-listing-that-has-not-fully-arrived).

### A finding you did not expect appears on a new service

The top bar shows how long the service has been watched, such as "12 days", in amber for the first 30 days. Code that runs once a month reads as never hit until it runs. Wait until your weekly and monthly jobs have run before you act on a row. See [Watched since](dates#watched-since).

## A count shows a tilde

A `~` after a count means that some instance hasn't sent its whole list of dependencies yet, so the count can still change. What the page lists is right, but the list may lack something.

You'll see it after **Unused dependencies**, **Dependencies failed to load**, **Dependencies failed to initialise**, **Dependencies**, **Absent references** and **Not seen in production**, and in the service list. On the **Instances** page, the instances it is waiting for read `incomplete` under **Dependencies**.

## A page does not load

| Message | Cause and fix |
|---|---|
| "Computing…" | Otherlode hasn't worked out this page yet, usually because the service, environment or version is new. Leave the page open: it [checks again every 30 seconds](how-it-works#when-a-page-says-computing). |
| "Last refresh failed" and a time | Otherlode tries again by itself, within minutes or after an hour. |
| "Your account could not be loaded. Unavailable. Try again in a moment." | Otherlode couldn't check your session. Reload the page. |
| "Otherlode could not be reached. Try again in a moment." | Your browser is offline, or can't connect to Otherlode. If the page is titled **Sign in to Otherlode**, choose **Sign in** once you're back online. |

Any page can say that something "could not be loaded", followed by a reason:

| Reason | Cause and fix |
|---|---|
| "Another read of live findings is running; try again." | Otherlode works out a filtered page [one at a time](how-it-works#pages-worked-out-as-you-open-them), and yours didn't get its turn. Try again. |
| "The read did not finish in the time allowed." | The page took too long to work out. Clear the version or seen-within filter, and **Known for at least (days)**. |
| "The scope is too large to read live." | The same, but trying again won't help. |
| "Rate limit exceeded." | Your tenant is reading too much at once. Wait a moment. |
| "Service not found." | The address names a service that your tenant doesn't have. |
| "Internal error." | Otherlode failed. If it goes on, email [support@otherlode.dev](mailto:support@otherlode.dev) with the address of the page. |

## Sign-in fails

The page **Sign-in did not complete** shows one of these messages, and its address ends with the code, such as `/login?error=expired`. **Try again** starts over.

| Message | Cause and fix |
|---|---|
| "The sign-in attempt expired. Try again." `expired` | You took more than 10 minutes, finished in a different browser, or block cookies for `app.otherlode.dev`. On the page that asks you to choose a tenant, it means that you took more than 5 minutes or had chosen already. |
| "The sign-in response did not match this browser. Try again." `state` | You probably began a second sign-in in another tab. Finish in one tab. |
| "Sign-in was cancelled." `denied` | You, or your sign-in provider, cancelled it. |
| "Sign-in could not be completed. Try again in a moment." `unavailable` | Otherlode or the sign-in service had a problem, or too many people signed in at once, for example from the same office network. Wait a minute. |
| "No user is set up for you here. An admin or an operator must add your email before you can sign in. If you could sign in here before, ask an admin to delete your user and add it again." `no_account` | See [No user is set up for you here](#no-user-is-set-up-for-you-here). |
| "Your tenant requires single sign-on. Sign in again through your company's single sign-on. If you do not see it, ask your admin." `sso_required` | See [Your tenant requires single sign-on](#your-tenant-requires-single-sign-on). |
| "Impersonated sign-ins are not accepted here." `impersonated` | Someone else signed in on your behalf. Sign in yourself. |
| "That way of signing in is not accepted here. Sign in with Google, Microsoft, GitHub or your company's single sign-on." `method_not_allowed` | Use one of the four. |
| "Sign-in needs one of your organizations picked, which this page cannot do. Ask your admin." `organization_choice` | Your single sign-on didn't say which organization you belong to. Ask an admin to check the [SSO connection](sso#set-up-an-sso-connection). |
| "Sign-in failed." | Try again. If it goes on, email [support@otherlode.dev](mailto:support@otherlode.dev) with the page's address. |

On the page **Choose a tenant**, "This choice expired. Sign in again." means that five minutes have passed, so choose **Back to sign in**, and "The tenants could not be loaded. Try again in a moment." that Otherlode couldn't read the list.

### No user is set up for you here

- **Nobody has added you.** Ask an admin to [add your email](users#add-a-user). It has to be the email that your Google, Microsoft, GitHub or company account reports, and the provider must have verified it.
- **You could sign in before.** Your account at the provider was probably deleted and created again. Your user in Otherlode still belongs to the old one, so an admin has to delete the user and add it again.
- **You signed in through your company, and expected a user to be created.** [Just-in-time provisioning](sso#provision-users-just-in-time) is off, or your email isn't on one of the tenant's verified domains.
- **Your company's single sign-on isn't linked to a tenant**, or no longer is. Ask an admin to check the **Single sign-on** page.
- **The tenant is being deleted.**

### Your tenant requires single sign-on

Google, Microsoft and GitHub don't work for a tenant that [enforces SSO](sso#enforce-sso). On the sign-in page, enter your company email, so that it sends you to your company's own sign-in.

If it doesn't, your email isn't on one of the tenant's verified domains, or the SSO connection is down. Ask an admin to check both. If no admin can sign in either, email [support@otherlode.dev](mailto:support@otherlode.dev).

### You are suddenly on the sign-in page

Your session ended, and the page doesn't say why. The usual reason is 7 days without use, or 30 days since you signed in. Sign in again. [How a session ends](sign-in#how-a-session-ends) lists the other reasons.

### Sign-out failed

"Sign-out failed, so you are still signed in. Try again." Choose **Sign out** again.

## Only admins can see this page

"Only admins can see this page." shows for a viewer on **Users**, **API keys**, **Single sign-on**, **Redaction** and **Audit log**. Ask an admin to [change your role](users#change-a-role), then reload the page.

## The API answers an error

[Read API](api#errors) lists every status with its cause. The ones people ask about most:

| Status and `error` | Cause and fix |
|---|---|
| `401` "unauthorized" | The key is missing, unknown, revoked or expired. The header has to read `Authorization: Bearer <key>`. |
| `403` "this route needs a read key" | You used an `ingest` key. [Create a `read` key](api-keys#create-a-key). |
| `403` "this needs an admin" | No key can use this route. Users, keys, SSO, redaction and the audit log work only in the web app, for an admin. |
| `403` "cross-origin request" | A page on another site sent the change. Make it in the web app. |
| `404` "service not found" | Check the namespace and the name in the path against the **Services** page. |
| `404` "service not tracked" | See [The service is not tracked](#the-service-is-not-tracked). |
| `404` "environment not found" or "version not found" | Check the spelling against the environments on the **Services** page, or the versions on the service's **Instances** page. A version goes once Otherlode has [deleted its runs](data-kept#what-otherlode-deletes-on-a-schedule). |
| `404` "environment not tracked" | The environment is past the [limit of 10](scope#a-service-watches-at-most-10-environments). |
| `404` "404 page not found", as plain text | The path has a typo, or you called `ingest.otherlode.dev`. The read API is on `app.otherlode.dev`, under `/api/v1/`. |
| `422` "the call graph of this scope is too large to resolve" | See [The call graph is too large to resolve](#the-call-graph-is-too-large-to-resolve). |
| `422` "the scope is too large to read live" | Drop `active_within_days`, and ask for [something a snapshot serves](api#live-reads). |
| `429` "rate limit exceeded" | Wait for `Retry-After`, and send fewer requests at once. See [the limit](api#rate-limit). |
| `503` "unavailable" | Otherlode couldn't check the key, which may be fine. Try again after `Retry-After`. |
| `400` | The message names the parameter and what it takes, such as "limit must be between 1 and 5000", "active_within_days must be a whole number from 1 to 36500" or `routine must be "exclude" or "include"`. |
