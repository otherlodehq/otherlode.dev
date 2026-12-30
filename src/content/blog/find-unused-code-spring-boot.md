---
title: How to find unused code in a Spring Boot app
description: We ran Spring PetClinic and listed the methods, endpoints and jars it never used. One of them led to a fix that PetClinic has merged. Here's how to do the same with your app.
published: 2026-12-30
---

Unused code is hard to find in a Spring Boot app, because Spring does so much of the calling. Your IDE may not show a caller for a controller method, and a bean can look busy when nothing uses what it returns.

So we looked at what runs. We attached Otherlode to Spring PetClinic, the Spring team's sample app, used the app for 10 minutes and listed what never ran. One item on that list was a cache setting that had done nothing for four years. [Our fix](https://github.com/spring-projects/spring-petclinic/pull/2743) was merged on 14 December 2026.

## Why searching the source isn't enough

Maven has a check for unused dependencies, so we tried it on PetClinic too:

```sh
mvn dependency:analyze
```

It listed `spring-boot-starter-webmvc` and `spring-boot-starter-data-jpa` as unused, along with the other four starters PetClinic runs on. The check looks for classes your code refers to, and a starter has none. Without `spring-boot-starter-webmvc`, PetClinic can't serve a page.

It had nothing to say about `cache-api`, a jar PetClinic kept only for code that never ran. The code referred to the jar, so the jar counted as used. Otherlode counted it as used too, since some of its classes had loaded. What gave it away was the code around it, which never ran.

## What PetClinic never used

A script used the site as a clinic's front desk would. It looked up owners, booked visits and registered pets. This is what Otherlode saw:

| | In the app | Never used |
|---|---|---|
| Methods | 115 | 23 |
| Endpoints | 44 | 28 |
| Jars | 94 | 12 never loaded a class |

"Never used" here means in those 10 minutes, by that script. The list tells you where to look, and you still have to look. We read the code behind each kind.

## Unused code that looks used

PetClinic caches its list of vets. This code was there to create that cache and turn on its statistics:

```java
@Bean
public JCacheManagerCustomizer petclinicCacheConfigurationCustomizer() {
    return cm -> cm.createCache("vets", cacheConfiguration());
}

private javax.cache.configuration.Configuration<Object, Object> cacheConfiguration() {
    return new MutableConfiguration<>().setStatisticsEnabled(true);
}
```

Every part of it has a caller you can point to. Spring calls the bean method, the method returns the lambda, and the lambda calls `cacheConfiguration()`. The hit counts told us something else:

| Code | Hits |
|---|---|
| `petclinicCacheConfigurationCustomizer()` | 1 |
| The lambda it returns | 0 |
| `cacheConfiguration()` | 0 |

Spring asked for the bean once, at startup, and nothing ever called the lambda.

Spring Boot calls a `JCacheManagerCustomizer` only when it sets up a JCache cache manager. PetClinic stopped having one when it [switched from Ehcache to Caffeine](https://github.com/spring-projects/spring-petclinic/commit/f53e0d098ef417a0f6438f91efb24a7d2bf34daf) in 2022. The app compiled and started, and the vets page was still cached. The statistics were gone, and no test or error said so.

The fix deletes the bean and the `cache-api` jar, and turns statistics on with two properties instead. PetClinic now reports its cache hits and misses.

## Methods only the tests call

Otherlode marked `Owner.getPet(String)` and `Vet.addSpecialty` as uncalled, which means it found nothing in the running app that calls them. We searched the source, and the only callers are in PetClinic's tests.

Tests hide this kind of dead code well. The method has callers and it has coverage, so it looks alive from every angle except production.

## Endpoints nobody calls

Of the 28 endpoints that got no requests, 23 belong to the actuator. PetClinic exposes all of its actuator endpoints on purpose, and a comment beside the setting says not to do that in production. If your service copied the setting, this list shows you which of them anyone uses.

Two more are PetClinic's own. `/oups` throws an error on purpose, for a demo. `/vets` returns the vet list as data for other programs, and our script had no reason to ask for it. In your service, an endpoint like that is a question for the teams that might call it.

The last three are Spring's error page and its static file handlers. A real browser would have used the static files, and our script never asked for any.

## Jars that never loaded

Twelve jars never loaded a single class. PetClinic's own build file names none of them. Some examples:

- **`snakeyaml`** comes with Spring Boot's core starter and reads YAML config. PetClinic uses `.properties` files.
- **`checker-qual`** comes with the PostgreSQL driver, which only uses its annotations.
- **Five jars for reading and writing XML** come with Hibernate.

A jar that never loaded can still matter. Another library may need it for a feature you haven't used yet, or a different database or profile may load it. Check which dependency brings it in before you exclude it. `mvn dependency:tree` shows you.

## Before you delete anything

- **Give it time.** Ten minutes suits a demo. On a real service, run the agent for at least a full month, so that month-end jobs get their turn. Run it for longer if you have quarterly or yearly jobs.
- **Watch every instance.** One replica may do work the others never see.
- **Find out why it never ran.** Some code is there for a bad day. Some, like PetClinic's cache setting, was meant to run and doesn't, and deleting it would have hidden the bug.

## Try it on your own app

Otherlode's agent attaches with a JVM flag and a few settings, and you don't change your source code. It needs JDK 17 or later. The [quickstart](/docs/start/quickstart) shows the setup.

Otherlode is in early access. [Ask for early access](/early-access) and see what your app never runs.

## How we ran it

We first found the cache setting in November 2026. For this post we repeated the run with version 0.1.4 of the agent, on [the last PetClinic commit before the fix](https://github.com/spring-projects/spring-petclinic/commit/03af5eaf646207b42d9b51fe55c4ae8c92e7935d), with Spring Boot 4.2.0 and Java 21. The script made 1,304 requests. The agent watched PetClinic's own package, so the method count leaves out Spring and other libraries.
