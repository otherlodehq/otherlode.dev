---
title: Require redacted payloads
description: Make ingest refuse every payload that did not come through a collector with redaction on and your secret, find the fingerprint it checks, read the refusals, and know what it does not stop.
order: 55
---

If your collector [blanks out string literals](/docs/collector/redaction), one forgotten agent can undo that. An agent that sends straight to `https://ingest.otherlode.dev` skips the collector, so its payloads carry the string literals in your code as they are, and plain keys that undo the collector's re-keying. That usually happens by mistake, such as a test or staging JVM set up in a hurry.

The **Require redacted payloads** setting makes ingest refuse those payloads. While it is on, ingest stores a payload only when it carries the fingerprint of your collector's secret. It is off by default, and only an admin can change it.

The setting catches mistakes. It doesn't stop someone who means to get round it: the fingerprint travels in a plain HTTP header, so anyone who holds one of your ingest keys can copy it into a request. Otherlode doesn't check the payload for literals either. It trusts the collector to have blanked what its settings name.

It also can't keep a payload inside your network. By the time ingest refuses one, the payload has already been sent to Otherlode, literals included, over TLS. Otherlode doesn't store it. To stop such a payload from leaving at all, block `ingest.otherlode.dev` in your network for everything but the collector.

## Before you start

Every collector that sends to your tenant needs redaction on with the same secret, including the collector your test runs go through. Once the setting is on, ingest refuses everything from a collector with redaction off or with another secret, and everything an agent sends straight to it.

## Find the fingerprint

The fingerprint is 16 lowercase hex characters that name your collector's secret without revealing it, such as `3f9a0c27b51e84d6`. The collector logs it once at startup, in the field `secret_fingerprint` of the line that says redaction is on.

Check that line on each collector. If two collectors log different fingerprints, they have different secrets, so give them the same one before you go on.

## Turn the requirement on

1. Sign in at `https://app.otherlode.dev` and open the tenant menu in the top bar, then click **Admin**.
2. Open **Redaction**.
3. Paste the fingerprint into **Fingerprint**.
4. Click **Require redacted payloads**, then confirm in the sheet.

**Require redacted payloads** then reads **On**, and the page shows the fingerprint. Ingest applies the change within about 15 seconds.

A fingerprint in any other form is refused with "Fingerprint must be 16 lowercase hexadecimal characters, the secret_fingerprint the collector logs at startup." A viewer who opens the page sees "Only admins can see this page."

### Data already stored stays as it is

Runs that arrived without redaction keep their literals and plain keys until they pass your tenant's retention period. To remove them sooner, [ask an operator](data-kept#what-an-operator-removes-on-request).

## Change the fingerprint

Change the fingerprint when you change the collector's secret. Ingest checks one fingerprint at a time, so it refuses payloads from any collector whose secret doesn't match the fingerprint in force. To change the secret without refusals:

1. [Stop requiring redacted payloads](#stop-requiring-redacted-payloads).
2. Change the secret on every collector.
3. Turn the requirement on again with the new fingerprint.

You can also change it in one step: open **Redaction**, paste the new value into **New fingerprint**, click **Change the fingerprint** and confirm. Ingest then refuses each collector until its secret matches. The agents send refused payloads again at each flush, so those arrive once the secrets match, as long as the agents are still running.

## Stop requiring redacted payloads

Open **Redaction**, click **Stop requiring redacted payloads**, then **Stop requiring** to confirm. Ingest then accepts payloads with or without a fingerprint. Otherlode clears the fingerprint, so you need it again to turn the requirement back on.

## Read the refused payloads

When ingest has refused anything in the last 24 hours, the **Services** page and each service's overview tell admins so.

The **Refused payloads** table on the **Redaction** page has one row for each reason:

| Row | Reason | Cause |
|---|---|---|
| **No fingerprint, or a malformed one** | `redaction_required` | The payload had no `Otherlode-Redaction` header, more than one, or a value that is not 16 lowercase hex characters. The sender is a collector with redaction off, or an agent that sends straight to ingest. |
| **Another secret's fingerprint** | `redaction_secret_mismatch` | The payload came through a collector with redaction on and a different secret. |

**Last 7 days** counts the payloads refused on the last 7 UTC dates, today included, and can trail by about 10 seconds. **Last refused** is when ingest last refused one for that reason, or "not in the last 30 days".

The table can't name the sender, because Otherlode [keeps nothing else](data-kept#what-otherlode-keeps-about-refused-payloads) from a refused payload: no service, instance, address or key. To find the sender, read the logs on your side.

## Find the sender

Ingest answers a refused payload with `403` and `{"error":"redaction_required"}` or `{"error":"redaction_secret_mismatch"}`.

- **A collector** logs a `WARN` line with `sink refused`. Its `error` field contains `backend returned 403 Forbidden` and names the service and instance that sent the payload. Its `backend_error` field gives the reason. See [backend returned 403](troubleshooting#backend-returned-403) for what to do about each.
- **An agent that sends straight to ingest** logs a `WARNING` at each flush, with `unexpected status 403` on the line after it. Point the agent at your collector.

Either way the agent keeps the payload and sends it again at each flush until ingest accepts it, so nothing is lost while the process keeps running.

## Check what changed

The [audit log](audit-log) records each change to the requirement. **Redaction requirement changed** reads `off → on` with the fingerprint, or `on → off`. **Redaction fingerprint changed** gives the old and new fingerprints. A refusal isn't recorded there.
