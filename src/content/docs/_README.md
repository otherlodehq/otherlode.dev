# Docs content

Each folder here is one section of `/docs`. `start/` is written in this
repo. `agent/`, `collector/`, `go/` and `server/` are copied from each
source repo's `docs/site/` by `scripts/sync-docs.sh`. `agent/` is the
Java agent and `go/` the Go agent. Edit `server/` in its source repo.
`agent/`, `collector/` and `go/` hold one folder per release, such as
`agent/v0.2.0/`. Fix a release's folder here when it is wrong about
that release. A file whose name starts with `_`,
like this one, is not a page. The site's README has the page format.
