---
title: Connect a coding agent
description: How to connect a coding agent to Otherlode's MCP server, what it can read, and what each error means.
order: 125
---

Otherlode runs an MCP server, so a coding agent such as Claude Code can read your findings while it works in your code. You can ask which methods of a service never ran in production, then have the agent check a finding against the source.

The agent gets what the [read API](api) serves. It can't change anything in Otherlode, and it can't reach admin actions or the audit log.

| | |
|---|---|
| Address | `https://mcp.otherlode.dev/mcp` |
| Transport | Streamable HTTP |
| Authentication | `Authorization: Bearer` with an API key that has the `read` scope |

## Before you start

Ask an admin for an API key with the `read` scope, which they create [in the web app](api-keys). Put it in the environment variable `OTHERLODE_READ_KEY` on your machine. The examples here name the variable, so the key itself stays out of your config files.

A key reads every service of its tenant. Give each person their own, so you can revoke one without cutting off the others.

## Claude Code

Run this once. The single quotes matter, because they keep your shell from putting the key into the config file:

```bash
claude mcp add --transport http --scope user otherlode https://mcp.otherlode.dev/mcp \
  --header 'Authorization: Bearer ${OTHERLODE_READ_KEY}'
```

Then check the connection:

```bash
claude mcp list
```

The line for `otherlode` ends in `Connected`. If Claude Code warns about a missing environment variable instead, set `OTHERLODE_READ_KEY` in the shell that starts it.

To share the setup with everyone who works in a repository, commit this as `.mcp.json` at its root. Each person sets their own key, and Claude Code asks them to approve the server the first time.

```json
{
  "mcpServers": {
    "otherlode": {
      "type": "http",
      "url": "https://mcp.otherlode.dev/mcp",
      "headers": {
        "Authorization": "Bearer ${OTHERLODE_READ_KEY}"
      }
    }
  }
}
```

## Other agents

Any MCP client that supports streamable HTTP and lets you set a request header can connect. Give it the address and the `Authorization` header from the table above. How a client reads a variable differs, so look up its own syntax before you paste a key into a file you commit.

## Things to ask

- "Which services does Otherlode watch, and since when?"
- "List the methods of `checkout` that never ran in `prod`. Which of them have callers in this repository?"
- "Has anything called `POST /orders/{id}/refund` in the last 90 days?"
- "Which libraries does `checkout` ship but never use?"

A finding says what production did while Otherlode was watching. Code that runs once a year reads as never hit until it runs, so have the agent compare `watched_since` with how often the code should run. [Dates](dates) explains this.

## What the agent can read

Each tool matches one route of the read API, and takes that route's parameters. The name says which: `list_never_hit` is [`/never-hit`](api#get-servicesservicenever-hit), and `get_report` is [`/report`](api#get-servicesservicereport).

| Question | Tools |
|---|---|
| Which tenant and services are there? | `whoami`, `list_services`, `get_report`, `list_instances` |
| Which methods and conditions are unused? | `list_never_hit`, `list_stale_hit`, `list_unreached_clusters` |
| Which classes are unused? | `list_never_loaded`, `list_never_initialized`, `list_never_instantiated` |
| Which endpoints, parameters and libraries are unused? | `list_endpoints`, `list_optional_parameters`, `list_dependencies` |
| Which classes are broken or couldn't be read? They aren't dead code. | `list_failed_to_load`, `list_failed_to_initialize`, `list_absent_references`, `list_unclassified` |
| What did production run, and what have deploys removed? | `list_probes`, `list_classes`, `list_removed` |
| What calls what? | `list_call_edges`, `list_class_call_edges`, `list_method_call_edges`, `list_graph_roots`, `get_graph_closure` |
| Does another service run this method or class? | `list_hit_elsewhere` |

Most lists return 50 rows unless the agent asks for more, up to 500 at a time. Tool calls count towards your tenant's [rate limit](api#rate-limit), together with every other read by API key.

## When something goes wrong

A request the server turns away gets an HTTP error, which your client shows as a failed connection:

| Status | What to do |
|---|---|
| `401` | The key is missing, wrong, expired or revoked. Check that `OTHERLODE_READ_KEY` is set where the agent runs. |
| `403` with "this route needs a read key" | The key has the `ingest` scope. Ask for one with the `read` scope. |

Once connected, a tool call that fails tells the agent the status, the reason and how long to wait, so most agents recover by themselves:

| Status | What it means |
|---|---|
| `202` or `503` | Otherlode is [still computing the result](api#when-a-snapshot-is-not-ready). The agent can try again after the time given. |
| `400` | An argument was wrong, such as a filter the tool doesn't have. |
| `404` | The service, or the environment or version named, doesn't exist or isn't tracked. The reason says which. A service in a namespace needs its `namespace` too. |
| `422` or `504` | The read was too large or took too long. The reason says what to ask for instead. |
| `429` | Your tenant is over its [rate limit](api#rate-limit). |
