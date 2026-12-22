---
title: Manage API keys
description: Create an ingest or read key, choose when it expires, see when each key was last used, revoke a key, and replace one without a gap.
order: 40
---

An API key lets an agent, a collector or a script talk to Otherlode as your tenant. Only an admin can create or revoke one. Sign in at `https://app.otherlode.dev`, open the tenant menu in the top bar, choose **Admin**, then **API keys**. A viewer who opens the page sees "Only admins can see this page."

## Pick a scope

A key has one scope. You choose it when you create the key, and you can't change it afterwards.

| Scope | Use it for | Where the key goes |
|---|---|---|
| `ingest` | An agent that sends straight to Otherlode, or a collector that forwards what your agents report. It can't read anything back. | The agent's `authToken`, or the collector's forward token. See [Send data to Otherlode](connect). |
| `read` | A script or a tool that calls the read API. It can't send reports. | The `Authorization: Bearer` header of each call. See [Read API](api). |

A key of the wrong scope gets a `403`, with "this route needs an ingest key" from ingest or "this route needs a read key" from the read API.

Use a separate key for each deployment, collector, script or CI job, so that you can revoke one without touching the others.

## Create a key

1. On the **API keys** page, click **Create key**.
2. Enter a **Name**.
3. Choose a **Scope**, **Ingest** or **Read**.
4. Choose an **Expiry**.
5. Click **Create key**.

The sheet then shows the key, once. Click **Copy**, and put the key where it belongs before you click **Done**. If the browser refuses to copy, click the key to select all of it, then copy it yourself.

Otherlode stores only a hash of the key, so neither you nor an operator can see it again. If you lose it, revoke it and create another. The same goes for a key you never saw, because the page closed or reloaded while the sheet was waiting: it can exist, and it then shows in the list as live.

### Choose an expiry

The choices are **No expiry**, **30 days**, **90 days** and **365 days**, counted from the moment you create the key. You can't change the expiry afterwards. The sheet suggests **90 days** for a read key and **No expiry** for an ingest key.

Think twice before you give an ingest key an expiry. Once it expires, ingest answers `401` and stores nothing until you replace the key. Otherlode sends no warning beforehand, so [replace the key](#replace-a-key-without-a-gap) before its date.

### Choose a name

A name tells you what a key is for, such as `shop-collector` or `ci-report`. It has 1 to 64 characters, with no slash, control character or invisible character, and it can't be `.` or `..`.

No two live keys of your tenant can share a name. A taken one gives "a live key already has this name; revoke it or choose another name". Case counts, so `Shop` and `shop` are two names. An expired key keeps its name until you revoke it, and a revoked key gives its name up.

## Read the key list

The page lists your keys that are not revoked, newest first. **Show revoked keys (N)** adds the revoked ones.

- **Prefix** is `otl_` and the next 8 characters of the key. Use it to match a key in a config file or a log to its row. The prefix isn't enough to use the key.
- **Last used** is how long ago the key last authenticated a request, to within about 5 minutes. A key that has never been used reads **never**.
- **Expires** is the date the key stops working, or **never**.
- **Status** is **Live**, **Expired** or **Revoked**.

A key that has expired or been revoked gets a `401`, the same answer as a key that never existed. An expired key stays in the list as **Expired** until you revoke it.

## Revoke a key

Click **Revoke** in the key's row, then **Revoke key** to confirm. Otherlode rejects the key from its next request on.

You can't restore a revoked key. To give an agent, a collector or a script access again, create a new key and put it wherever the old one was used.

A new key can take the name of a revoked one, and two rows then share it. Tell them apart by the prefix and the **Created** time. If you try to revoke from an old row whose name a newer live key has taken, Otherlode revokes nothing and answers "the live key with this name is a newer key than the one shown; reload the list".

## Replace a key without a gap

A new key works beside the old one, so you can swap them without losing a report.

1. Create a new `ingest` key with a name that no live key has, such as `shop-collector-2`.
2. Put the new key where the old one was used. For an agent, that is `OTHERLODE_AUTH_TOKEN` or the `authToken` option; restart the JVM. For a collector, that is its forward token; restart the collector. If you set `OTHERLODE_COLLECTOR_FORWARD_AUTH_TOKEN_FILE`, the collector reads the file again every 30 seconds, so it needs no restart.
3. Confirm that reports arrive with the new key: its **Last used** shows a recent time.
4. Check that nothing still sends with the old key. Wait 10 minutes after you changed the last process, since **Last used** can lag by about 5. The old key's **Last used** should then be from before that change.
5. Revoke the old key.

Replace a `read` key the same way: update each script that calls the API, then revoke the old key.

## Audit events

Each key you create or revoke is recorded in your tenant's [audit log](audit-log), and the event for a new key includes its expiry.
