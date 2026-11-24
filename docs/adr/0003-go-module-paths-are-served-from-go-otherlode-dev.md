---
status: accepted
---

# Go module paths are served from go.otherlode.dev

Decided on 2026-11-24, with collector ADR 0012, which moves the collector's Go module path to `go.otherlode.dev/collector`.

A Worker of its own, `otherlode-go` in `go/`, serves `go.otherlode.dev` as its custom domain. It has no static assets. A `GET` or `HEAD` on a module path, or on any package path under it, with `?go-get=1` gets a page holding one `go-import` tag. The tag names the module root and the git repository in `go/modules.ts`. Without `?go-get=1`, a module path redirects to the module's `/source/` link on the site, and the bare host redirects to `otherlode.dev`. Any other path is a 404. Every answer sends a CSP of `default-src 'none'` and `X-Robots-Tag: noindex`, and the Worker keeps no logs.

The collector's tag names the GitLab mirror. GitHub does not serve the org's repositories to signed-out clients while its spam flag stands, and the Go module proxy fetches as one.

## Considered options

- **Serve the tags from the site's Worker on `otherlode.dev`.** Rejected: each module would claim a top-level site path. Serving them on `go.otherlode.dev` from that Worker would also serve every site page on the subdomain, since its assets answer before the Worker for any path that names one.
- **Static pages with the tag, one per package.** Rejected: every new package would need a page, and a missing one breaks `go get` for that package.
- **Redirect a browser to pkg.go.dev.** Rejected: the site sends people to its own `/source/` links, which already fall back to the mirror.

## Consequences

- Workers Builds deploys only `otherlode-dev`. A change under `go/` goes live through `npx wrangler deploy -c go/wrangler.jsonc`.
- The tag can name another host later. Versions the module proxy already holds stay where they are, and new ones come from the new host.
- The privacy policy needs no change: the Worker sets no cookie, runs no analytics and loads nothing.
