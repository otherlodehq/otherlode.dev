---
title: Send data to Otherlode
description: Create an ingest key, point your agents or your collector at ingest.otherlode.dev with it, confirm the service appears, and read what ingest answers.
order: 10
---

Your agents send what they count to `https://ingest.otherlode.dev`, either straight or through a collector you run. Either way you need an ingest key, which tells Otherlode whose data it is.

This page starts from an agent that is already attached. If yours isn't, see [Attach the agent](/docs/agent/attach). To decide whether you need a collector, see [Add a collector](/docs/collector/add).

## Create an ingest key

Only an admin of your tenant can create a key.

1. Sign in at `https://app.otherlode.dev`, open the tenant menu in the top bar, then click **Admin**.
2. Open **API keys** and click **Create key**.
3. Enter a name, choose the scope **Ingest**, and create the key.
4. Copy the key. The page shows it once, with the note "Copy this key now. You will not see it again."

Use one key for each deployment or collector, so you can revoke one without the others. [Manage API keys](api-keys) covers expiry, revoking and replacing.

## Point the agent at ingest

To send straight to Otherlode, set two agent options where the JVM starts, then restart it:

```bash
OTHERLODE_EXPORT_URL=https://ingest.otherlode.dev
OTHERLODE_AUTH_TOKEN=<your ingest key>
```

Give the URL as it is here, with `https://` and no path. The agent adds the paths itself, and it refuses an `http://` URL for an `otherlode.dev` host while a key is set.

Set the agent's `environment` option too, since there is no collector to fill it in. [Configuration](/docs/agent/configuration) lists every way to set the options.

## Or set the collector's forward URL and token

The collector forwards nothing until you set its forward URL. Set these two variables where the collector runs, then restart it:

```bash
OTHERLODE_COLLECTOR_FORWARD_URL=https://ingest.otherlode.dev
OTHERLODE_COLLECTOR_FORWARD_AUTH_TOKEN=<your ingest key>
```

Again, use `https://` and no path. Ingest doesn't listen for plain HTTP, so an `http://` URL gets no answer, and a URL with a path gets a 404.

To keep the key out of the environment, put it in a file and set `OTHERLODE_COLLECTOR_FORWARD_AUTH_TOKEN_FILE` to the file's path. Set only one of the two variables. The collector doesn't start with both.

### Name the environment

A payload names an environment only when its agent has the `environment` option set. To label every payload that passes through one collector, set the collector's own environment:

```bash
OTHERLODE_COLLECTOR_ENVIRONMENT=prod
```

By default the collector fills the name in only when the agent left it blank. Set `OTHERLODE_COLLECTOR_ENVIRONMENT_ACTION=upsert` to make the collector's value win. To keep production and staging apart, run one collector for each.

[Scope and environments](scope) explains how Otherlode uses the name, and what a run with no name looks like.

## Confirm the service appears

An agent sends a batch every 60 seconds by default, so a service can take that long to show. An idle instance shows too, because the agent sends an empty batch to say it is alive.

1. Sign in at `https://app.otherlode.dev`. The **Services** page opens first.
2. Look for the service under the `serviceName` you gave the agent. [Inventory](inventory#the-service-list) describes the columns.

Until a service reports, the page says "No service has reported yet." and links to the [quickstart](/docs/start/quickstart) and, for an admin, to **API keys**. If yours doesn't appear, read the log of whatever sends to Otherlode: the agent's, or the collector's if you run one. [Read what ingest answers](#read-what-ingest-answers) says what each status means, and [Troubleshooting](troubleshooting) goes through the causes by symptom.

### Test runs do not list a service

A service appears only once a production run has reported. If only test JVMs have reported, the service stays off the page, and so does any environment that only test runs reached. The agent's [test runs](/docs/agent/test-runs) page explains how to mark a run as a test run.

## Read what ingest answers

Only a `202` means that Otherlode stored the payload.

| Status | Body | What it means |
|---|---|---|
| 202 | none | Otherlode accepted the payload. |
| 400 or 415 | the reason | The payload is malformed, or its body took more than 15 seconds to arrive. An agent never sends a malformed payload, so something else sent it or changed it on the way. See [backend returned 400](troubleshooting#backend-returned-400). |
| 401 | `{"error":"unauthorized"}` | The `Authorization` header is missing or is not a bearer key, or the key is unknown, revoked or expired. |
| 403 | `{"error":"this route needs an ingest key"}` | The key is valid but has the `read` scope. |
| 403 | `{"error":"redaction_required"}` | Your tenant [requires redacted payloads](require-redaction), and the payload carried no fingerprint, or a malformed one. |
| 403 | `{"error":"redaction_secret_mismatch"}` | Your tenant requires redacted payloads, and the payload carried the fingerprint of another secret. |
| 404 | `404 page not found` | The URL has a path you added, or names `app.otherlode.dev`, which doesn't serve ingest. |
| 413 | `request body too large` | The request body is over 16 MiB. |
| 413 | `payload has too many elements` | The payload holds more entries than the limit for its kind: 500,000 for a delta batch, 100,000 for a manifest chunk, 200,000 for a static baseline chunk and 100,000 for a class listing chunk. Nested entries count too. |
| 429 | `rate limit exceeded` | Your tenant is over [its limit](#the-ingest-limit). |
| 503 | `{"error":"unavailable"}`, `unavailable`, or none | Otherlode couldn't check the request, couldn't store the payload, or was busy. `Retry-After` is 5 seconds or 1. |

A 401, 403 or 404 doesn't fix itself. For a key problem, set a working key where the agent or the collector reads it, and restart that process. For a redaction refusal, see [backend returned 403](troubleshooting#backend-returned-403).

### Where the status shows up

An agent that sends straight to ingest logs a `WARNING` such as `otherlode: delta export failed, will retry next flush`, with `unexpected status <status>` on the line after it. For a `2xx` other than `202`, that line says `answered <status>, not 202, so the payload counts as not stored`, which usually means that the URL reaches something other than ingest.

A collector forwards each payload while the agent waits, and passes the answer on. A refusal reaches the agent with the same status, and any other failure as `503` with `Retry-After: 5`. For a refusal the collector logs a line whose `error` field contains `backend returned <status>`, such as `backend returned 401 Unauthorized`.

### What happens to the payload

The agent keeps a payload that wasn't stored and sends it again on its next flush, so nothing is lost while the process keeps running.

Within one send, the agent makes up to five attempts at a `408`, `429` or `5xx`. It waits out a `Retry-After` of 2 seconds or less, and gives up until the next flush on a longer one. The collector makes one attempt and leaves the rest to the agent.

### The ingest limit

Each tenant has one limit on ingest requests, shared by all its ingest keys and by every agent and collector that sends with them, so a second key doesn't raise it. Over the limit, ingest answers 429 with a `Retry-After` header of up to 600 seconds. The agent sends the payload again, so a short burst loses nothing.

To ask for a higher limit, email [support@otherlode.dev](mailto:support@otherlode.dev). The read API has a [rate limit](api#rate-limit) of its own.
