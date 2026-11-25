---
status: accepted
---

# The site's agent version is set once, in site.ts

Decided on 2026-11-25.

The home page and the docs under `start/` show commands that download one agent release, pinned by its number. `agentVersion` in `src/lib/site.ts` sets that number. The home page reads it directly. A page under `start/` writes `{{agentVersion}}` in its Markdown body, and a remark plugin puts in the version that `astro.config.mjs` passes to it as an option. The plugin changes nothing in front matter or in pages outside `start/`, since a release's folder describes its own release (ADR 0002). After the build, `scripts/check-tokens.mjs` fails when a page still holds the word `agentVersion`.

## Considered options

- **Download the latest release instead of a pinned one.** Rejected: Maven Central has no address for the latest version, and its old `LATEST` search redirect fails. GitLab's latest-release link serves a file only when each release link sets a fixed path. A latest download also gives a different jar on different days, which a command pasted into a Dockerfile should not, and `SHA256SUMS` names the versioned files.
- **Write the version into each page by hand.** Rejected: a release left the pages naming the old jar until someone noticed.
- **Replace the token in every page.** Rejected: a token in a synced release page would show the site's current version instead of that release's own.
- **Read `site.ts` inside the plugin.** Rejected: Astro caches each page's rendered Markdown and renders it again only when the page or the config changes, so a version bump left the quickstart on the old version. An option puts the version in the config.

## Consequences

- A release changes `agentVersion` alone for the home page and the `start/` docs.
- The token works only in a Markdown body. In front matter it stays as written, and the build fails.
- A running `astro dev` shows the old version until it restarts.
