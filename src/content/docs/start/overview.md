---
title: How Otherlode fits together
description: What Otherlode finds, the parts that find it and where each one runs, what leaves your network, and how far to trust a finding.
order: 10
---

Otherlode finds the code in your Java, Kotlin, Scala and Go services that production doesn't use. An agent inside each process counts what runs. Otherlode adds up the counts from every instance of a service and shows you the code that none of them ran.

To see it work on a service of your own, follow the [quickstart](/docs/start/quickstart).

## What it finds

Each finding names a piece of code and says what Otherlode has not seen happen to it. These are the main kinds. The ones marked JVM don't apply to Go code:

- **Never hit**: a method, or one path of a condition, that never ran.
- **Never called**: an endpoint that received no request.
- **Never supplied** (JVM): an optional parameter that every caller leaves at its default.
- **Never loaded** (JVM): a class that no process loaded.
- **Never initialised** and **Never instantiated** (JVM): a class that loaded, but whose static state nothing used, or that nothing created an instance of.
- **Stale hit**: a method or path that has run before, but not lately.
- **Unused dependencies**: a library that shows no live use.
- **Unreached clusters**: a group of never-hit methods that all go if you delete the one at the root.

[Findings](/docs/server/findings) covers every kind, with what each one claims and what it needs.

## The parts, and where each one runs

**The agent** runs inside each process of your service. It counts how often each method runs, which way each condition goes and how often each endpoint is called, and sends the counts out every 60 seconds. There are two:

- **The Java agent** covers Java, Kotlin and Scala. You attach it with the `-javaagent` flag when the JVM starts, and you don't change your code.
- **The Go agent** goes in when you build. You add one import to your `main` package and [build with `otherlode-go`](/docs/go/build) in place of `go`.

**Otherlode** is hosted. It stores what your agents send, adds it up and works out the findings. You read them in the web app, with the [`otherlode` command](/docs/cli/start) or through the [read API](/docs/server/api).

**The collector** is an optional service that you run in your own network, between your agents and Otherlode. With one, your ingest key and the route to the internet stay in one place, and it can blank the string literals in your conditions and switch cases before they leave. [Add a collector](/docs/collector/add) helps you decide whether you need it.

Both agents and the collector are open source under the Apache 2.0 licence. The Java agent is on [GitLab](https://gitlab.com/otherlodehq/otherlode-agent) and [GitHub](https://github.com/otherlodehq/otherlode-agent), and so is the collector, on [GitLab](https://gitlab.com/otherlodehq/otherlode-collector) and [GitHub](https://github.com/otherlodehq/otherlode-collector). The Go agent is on [GitLab](https://gitlab.com/otherlodehq/otherlode-go).

## What leaves your network

The agent sends the names of your classes, methods, routes and libraries, the text of your conditions, and the counts. A condition can hold a string literal from your code, which leaves as you wrote it unless a collector blanks it. The full lists are in What the agent sends, for the [Java agent](/docs/agent/data-sent) and the [Go agent](/docs/go/data-sent).

Otherlode keeps the data in Google Cloud's London region. [What Otherlode keeps](/docs/server/data-kept) says what it stores and when it deletes it, and the [privacy policy](/privacy) covers personal data.

## A finding is a lead to check

A finding says that code didn't run in the processes the agent watched, for as long as it watched them. The code may still be needed. A job that runs once a quarter, a failover path or a handler for a rare error reads as unused until the day it runs.

So before you act on a finding, check how long the service has been [watched](/docs/server/dates#watched-since) and which [environments](/docs/server/scope) reported. [How findings are judged](/docs/server/how-it-works) explains how far to trust one.

## Next steps

- To connect the rest of your services, see [Send data to Otherlode](/docs/server/connect).
- To add the people you work with, see [Manage users and roles](/docs/server/users) and [Set up single sign-on](/docs/server/sso).
