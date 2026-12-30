---
title: Spring Boot cache metrics missing? PetClinic's were too
description: Spring PetClinic had code to turn on cache statistics, and it never ran. Here's how we found it, and the two properties that make Caffeine's cache metrics appear.
published: 2026-12-30
---

Spring PetClinic is the Spring team's sample application. It caches its list of vets, and a class called `CacheConfiguration` was there to set that cache up. Its comment said:

> This configuration creates the used cache for the application and enables statistics that become accessible via JMX.

The code that did both of those things never ran. We found it with Otherlode, and [our fix](https://github.com/spring-projects/spring-petclinic/pull/2743) was merged into PetClinic on 14 December 2026.

If you came here because `cache.gets` is missing from your own app, and it caches with Caffeine, skip to [the fix](#the-fix). It's two lines.

## What Otherlode showed

We ran PetClinic with the Otherlode agent attached, and a script used the site as a clinic's front desk would. It looked up owners, booked visits and registered pets. Otherlode then listed 13 methods that were never hit. Two of them were in `CacheConfiguration`:

| Code in `CacheConfiguration` | Hits |
|---|---|
| `petclinicCacheConfigurationCustomizer()` | 1 |
| The lambda it returns | 0 |
| `cacheConfiguration()`, which turns statistics on | 0 |

Spring called the first method once, at startup, and got a lambda back. Nothing ever called the lambda.

You could review this class and see nothing wrong. PetClinic compiled and started, and the vets page was cached. The only symptom was a metric that wasn't there.

## Why the code never ran

This is the code, before the fix:

```java
@Bean
public JCacheManagerCustomizer petclinicCacheConfigurationCustomizer() {
    return cm -> cm.createCache("vets", cacheConfiguration());
}

private javax.cache.configuration.Configuration<Object, Object> cacheConfiguration() {
    return new MutableConfiguration<>().setStatisticsEnabled(true);
}
```

Spring Boot calls a `JCacheManagerCustomizer` when it sets up a JCache cache manager, and for that it needs a JCache provider on the classpath. PetClinic used to have one, Ehcache. Then it switched to Caffeine, in [October 2022 for Maven](https://github.com/spring-projects/spring-petclinic/commit/f53e0d098ef417a0f6438f91efb24a7d2bf34daf) and [December 2022 for Gradle](https://github.com/spring-projects/spring-petclinic/commit/f5b1ebc96545df0932111446b0796919fe380391).

The `caffeine` jar on its own is not a JCache provider. So Spring Boot set up a Caffeine cache manager and had no use for the customizer. The JCache API jar was still in the build, so the class went on compiling for four years.

## Check your own app

Call a method that uses the cache, then ask the actuator for the metric:

```sh
curl -i http://localhost:8080/actuator/metrics/cache.gets
```

PetClinic answered with a 404 before the fix. Your app needs `spring-boot-starter-actuator` for this check. Spring Boot doesn't expose the metrics endpoint over HTTP by default, so if yours isn't exposed, set `management.endpoints.web.exposure.include=health,metrics` first. Otherwise you get a 404 either way.

## The fix

This fix is for Caffeine. We deleted the customizer and set two properties. Put your own cache names in the first one, separated by commas:

```properties
spring.cache.cache-names=vets
spring.cache.caffeine.spec=recordStats
```

If you already have a `spec`, add `recordStats` to the end of it, after a comma, so you keep your size and expiry limits. If you configure Caffeine with a `Caffeine` or `CaffeineSpec` bean, turn statistics on in that bean and leave `spec` out, because Spring Boot ignores the bean when the property is set.

You need both properties. We ran PetClinic with each combination and loaded the vets page twice:

| `cache-names` | `recordStats` | Cache metrics |
|---|---|---|
| Not set | Not set | None |
| Not set | Set | None |
| Set | Not set | `cache.size` only |
| Set | Set | `cache.gets`, `cache.puts`, `cache.evictions`, `cache.eviction.weight` and `cache.size` |

**`cache-names` creates the cache at startup.** That is when Spring Boot registers cache metrics. Without it, the Caffeine cache is created the first time something uses it, which is too late.

**`recordStats` makes Caffeine count.** Without it, Micrometer logs a warning at startup: `The cache 'vets' is not recording statistics.`

With both set, the two page loads show up in `cache.gets` as one miss and one hit.

Listing names has a cost. Once you set `cache-names`, a `@Cacheable` method whose cache isn't listed fails with `Cannot find cache named`. List every cache you use.

## Never hit is where you start reading

Otherlode had no idea that PetClinic was missing a metric. It showed us code that never ran, and we read that code to find out why.

Some of the other 11 methods had a good reason. One throws the exception behind PetClinic's "Error" tab, and our script never opened that tab. On a real service, leave the agent running for a few weeks before you read much into a method with no hits, so that rarer work gets its chance to run.

## Look for it in your own service

The agent attaches to a JVM with one flag. It needs JDK 17 or later, and you don't change your source code. The [quickstart](/docs/start/quickstart) shows the setup.

Otherlode is in early access. [Ask for early access](/early-access) and see what your service never runs.

## How we ran it

We first saw this in November 2026. For this post we repeated the run with version 0.1.4 of the agent, on [the last PetClinic commit before the fix](https://github.com/spring-projects/spring-petclinic/commit/03af5eaf646207b42d9b51fe55c4ae8c92e7935d), with Spring Boot 4.2.0 and Java 21. The script ran for 10 minutes and made 1,301 requests. On the merged fix, the same script and the same agent ran with all five cache metrics in place.
