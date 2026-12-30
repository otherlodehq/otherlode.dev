---
title: Quickstart
description: Attach the agent to one Java or Go service on your machine, send straight to Otherlode with an ingest key, then see the service and its first report.
order: 20
---

Connect one Java, Kotlin, Scala or Go service on your own machine to Otherlode, and see what it reports before you change a deployment. You create an ingest key, start your service with the agent, and then open its first report.

## Before you start

You need:

- A tenant on Otherlode, and the admin role in it. During early access, [request access](/early-access) to get one.
- A service that you can start from a shell, on a machine that can reach `https://ingest.otherlode.dev`. A Java, Kotlin or Scala service has to run on JDK 17 or later, and a Go service has to build with Go 1.26 or later.
- The name of the package your own code lives in, such as `com.acme.shop`, or your Go module's path, such as `example.com/shop`.
- `curl`, if your service is in Java, Kotlin or Scala.

## Create an ingest key

The key tells Otherlode whose data it is receiving.

1. Sign in at `https://app.otherlode.dev`, open the tenant menu in the top bar, then click **Admin**.
2. Open **API keys** and click **Create key**.
3. Enter a name for this machine, such as `quickstart-laptop`, choose the scope **Ingest**, and create the key. With a key for each machine or deployment, you can revoke one without the others.
4. Copy the key. The page shows it only once.

## Put the key in your shell

Run this command, paste the ingest key and press Enter. Nothing shows as you paste. The agent reads the key from this variable, and `read -s` keeps it off the screen and out of your shell history:

```bash
read -rs OTHERLODE_AUTH_TOKEN && export OTHERLODE_AUTH_TOKEN
```

Stay in this shell for the next steps. For a Java, Kotlin or Scala service, carry on below. For a Go service, go to [Build the agent into a Go service](#build-the-agent-into-a-go-service).

## Attach the agent to a Java, Kotlin or Scala service

Download the agent jar from Maven Central:

```bash
curl -fLO https://repo1.maven.org/maven2/dev/otherlode/otherlode-agent/{{agentVersion}}/otherlode-agent-{{agentVersion}}.jar
```

Start your service with `-javaagent` before `-jar`:

```bash
java \
	-javaagent:otherlode-agent-{{agentVersion}}.jar=serviceName=shop,includePackages=com.acme.shop,environment=local,exportUrl=https://ingest.otherlode.dev,staticBaselineEnabled=true \
	-jar shop.jar
```

Change these to suit your service:

- `serviceName` is the name you want to see in Otherlode. Each new name is a new service, and the free plan [tracks 2](/docs/server/scope#your-plan-tracks-a-fixed-number-of-services), so check the spelling. A name you already use joins that service.
- `includePackages` is your own code's package. To give more than one, separate them with a semicolon and put the whole `-javaagent` flag in quotes, as in `"-javaagent:...,includePackages=com.acme.shop;com.acme.billing,..."`.
- `environment` is a name for where the service runs.

Leave the other two as they are. `exportUrl` is Otherlode's ingest address. `staticBaselineEnabled=true` makes the agent list your classes without loading them, so that Otherlode can report the ones that never load. [Enable the baseline](/docs/agent/classes#enable-the-baseline) says what that costs.

If you start your service with Gradle or in a container, [Attach the agent](/docs/agent/attach) shows where the flag goes.

### Check that the agent started

The agent logs to stderr, and each message starts with `otherlode:`. A healthy start prints one that names the endpoint modules it installed:

```text
INFO: otherlode: installing endpoint modules: javalin-6, javalin-7, jaxrs, jdk-httpserver, ktor-2, ktor-3, micronaut, micronaut-3, servlet, spring-webflux, spring-webmvc, vertx-web
```

If you see no line from the agent at all, the JVM never loaded it. Check that `-javaagent` comes before `-jar`, since the JVM passes anything after `-jar` to your application. See [No line from the agent](/docs/agent/troubleshooting#no-line-from-the-agent).

If you see `includePackages is not set` instead, the option is missing or empty, and the agent has turned itself off. When it can find your main class, the message suggests a package to use. [Choose includePackages](/docs/agent/attach#choose-includepackages) has more on the option.

The JVM may also print `Sharing is only supported for boot loader classes because bootstrap classpath has been appended`. It is harmless, and [The CDS warning](/docs/agent/compatibility#the-cds-warning) explains it.

Now [see the service in Otherlode](#see-the-service-in-otherlode).

## Build the agent into a Go service

The Go agent goes in when you build. In the folder that holds your `main` package, add a file that imports it:

```bash
cat > otherlode.go <<'EOF'
package main

import _ "go.otherlode.dev/go/otherlode"
EOF
```

Add the agent and its build tool to your module:

```bash
go get go.otherlode.dev/go@latest
go get -tool go.otherlode.dev/go/cmd/otherlode-go@latest
go mod tidy
```

If your module has a `vendor` directory, run `go mod vendor` too.

Build with `otherlode-go` in place of `go`, with your module's path in place of `example.com/shop`:

```bash
OTHERLODE_INCLUDE_PACKAGES=example.com/shop go tool otherlode-go build -o shop .
```

If the module has more than one command, see [Build more than one command](/docs/go/build#build-more-than-one-command).

Then start your service:

```bash
OTHERLODE_SERVICE_NAME=shop \
OTHERLODE_ENVIRONMENT=local \
OTHERLODE_EXPORT_URL=https://ingest.otherlode.dev \
./shop
```

`OTHERLODE_SERVICE_NAME` is the name you want to see in Otherlode. Each new name is a new service, and the free plan [tracks 2](/docs/server/scope#your-plan-tracks-a-fixed-number-of-services), so check the spelling. `OTHERLODE_ENVIRONMENT` is a name for where the service runs.

A working Go agent prints nothing. If something is wrong, it prints a line to stderr that starts with `otherlode:`, and [Troubleshooting](/docs/go/troubleshooting) lists them all.

## See the service in Otherlode

Open `https://app.otherlode.dev`. The **Services** page opens first and lists your service under the name you gave it. The agent sends a batch every 60 seconds, even when nothing ran, so the service shows within about a minute of its start. Until then the page says "No service has reported yet."

If the service doesn't appear, read what the agent logged. When ingest refuses a send, the agent logs the status, as in `unexpected status 401`. [Read what ingest answers](/docs/server/connect#read-what-ingest-answers) says what each status means.

Now use your service for a while the way its users do. Call its endpoints and run its jobs, so that the agent counts the code that runs.

## Read the first report

Click your service to open its **Overview**. It says "Computing…" at first, because Otherlode looks for new reports to work out every 5 minutes. The page checks again by itself, so you can leave it open.

Then it lists the findings, each with a count. Good ones to start with are **Never hit**, the methods and condition paths that never ran, **Never called**, the endpoints that received no request, and **Never loaded**, the classes that no process loaded. A Go service has no **Never loaded**, because Go doesn't load classes one at a time.

A dash in place of a count means that Otherlode is still waiting for a run's counts, and so makes no claim yet. It usually clears within a few minutes of the start.

The report trails your data by up to about 20 minutes. On the free plan that holds for a service's first day, and after it the report can trail by about 6 hours. A method you ran just now can stay under **Never hit** for that long.

After a few minutes of use, most of what you see is code that hasn't had its turn yet. [A finding is a lead to check](/docs/start/overview#a-finding-is-a-lead-to-check), and it means more the longer Otherlode has watched the service. Each page of the service shows that time, in amber for the first 30 days.

## Next steps

- To set up a deployment, such as on Kubernetes, see [Attach the agent](/docs/agent/attach), or [Build your app with the agent](/docs/go/build) for Go.
- To move to a newer agent later, see [Upgrade the agent](/docs/agent/attach#upgrade-the-agent), or [the same for Go](/docs/go/build#upgrade-the-agent).
- To decide whether production needs a collector, for example to blank string literals before they leave your network, see [Add a collector](/docs/collector/add).
- To keep production, staging and your own machine apart, see [Scope and environments](/docs/server/scope).
- To find out what each finding claims, and what to check before you delete anything, see [Findings](/docs/server/findings).
- To check in your own tests which methods and endpoints they reach, see [Test your app against the agent](/docs/agent/testkit), or [the Go testkit](/docs/go/testkit).
