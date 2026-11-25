# otherlode.dev

## Copy and comments

Run the `unslop` skill over any site copy, comment or doc comment
before treating it as finished. That means no em dashes and no stock AI
phrasing, such as "seamless," "robust," "leverage" or "crucial." Site and
marketing copy follows the `copy-style` skill's `marketing.md`, and docs
under `src/content/docs/` follow its `docs.md`.

- **Code comments are rare.** Write one only for a hard constraint or
  surprising consequence that the code and its tests cannot convey. Keep
  it to one line where it fits, and never more than three. Never restate
  what the code does. Never explain why a choice was made or why one
  construct was picked over another (e.g. "use X, not Y"). That reasoning
  goes in an ADR.
- **Doc comments go on exported declarations only.** A declaration its
  module does not export and test code get none. The rule above covers
  them.
- **A doc comment states the contract and stops.** Say what it does or
  returns, what the caller must supply, and any edge a caller would get
  wrong. Most fit in one to three lines. Leave out design history,
  rejected options, how the body works and who calls it.
- **A doc comment describes its own declaration.** It makes no claim
  about what another component does (the agent, collector, server or a
  framework), and it does not list rules or cases as if the list were
  complete: the code and its tests hold the full rules. A code comment
  may still name a value another component requires, as a hard
  constraint.
- **No comment or doc comment cites an ADR.** It says what the code
  does or must do. The reasons stay in the ADR.

## Claims

Every claim on the site must be true of the shipped product today. Don't
describe a feature that is planned, partly built or only in a branch.
Don't invent numbers, customers or testimonials.

## Third parties, cookies and analytics

The privacy policy says the site sets no cookies and loads nothing from
third parties, and names where an early access request goes. Don't add a
third-party request, a cookie, analytics or a new place that form data
goes unless the same commit changes the privacy policy to match. Fonts,
images and scripts are self-hosted. The CSP in `public/_headers` has no
`'unsafe-inline'`, so keep styles and scripts in files; `npm run build`
fails on inline ones.

## Privacy policy

Write the privacy policy in plain English with short sentences. Change it
only to keep it factually accurate. Copy and style passes over the site
leave it alone, since every sentence there is a commitment.

## Docs

The docs at `/docs` come from four places. `src/content/docs/start/` is
written here. `agent/`, `collector/` and `server/` are copied from each
source repo's `docs/site/` by `scripts/sync-docs.sh`. Edit `server/` in
its source repo, since the next sync replaces it. `agent/` and
`collector/` hold one folder per release. Fix a release's folder here
when it is wrong about that release, since its job is to describe that
release's code; the sync never replaces a release already on master. Put
the same fix in the source repo's `docs/site/` when it still applies, or
the next release copies the mistake again.

A change to a how-to or a technical doc is done only after you run every
command, step and check it describes and see the result it promises: the
output, the log line, the page. When a step cannot run as written, such as
a host or a release that does not exist yet, run the nearest local
stand-in and name each substitute in the reply. Where the result differs,
fix the doc. Reading the code is not enough.

## Review

Every code change gets an independent review before it lands on master.
A reviewer that did not write the change reads the diff and the code it
touches, without the author's reasoning, and looks for bugs. Fix or
answer each blocking finding before the change lands. A change to site
copy, docs, an ADR or a copy guide alone needs none, and nor does a code
edit with no behaviour in it, such as a typo or a rename inside one file.

When a loaded skill prescribes how code is built and reviewed, such as
`power-mode`'s review loop, follow it. It adds to this rule and never
replaces it.

## Commits

A commit message never carries a `Claude-Session` line, a session link
or a session id.

## Decisions

Each decision's reasoning, rejected options and consequences live in its
ADR under `docs/adr/`; a new decision gets a new ADR plus a line here.

- [0001](docs/adr/0001-the-docs-are-written-beside-the-code-and-published-here.md): Each repo writes its customer docs in `docs/site/`; a release or deploy opens a pull request that copies them to `/docs` here; the site's own layout and Pagefind, not Starlight; no inline scripts, with `'wasm-unsafe-eval'` added for Pagefind.
- [0002](docs/adr/0002-agent-and-collector-docs-are-kept-per-release.md): Agent and collector docs keep a folder per release, fixed here when wrong about that release and never replaced by a later sync; the latest reads without a version and every release with one; a release menu, a "changed in" line and a changes page with line diffs against the previous release; start and server docs have no versions.
- [0003](docs/adr/0003-go-module-paths-are-served-from-go-otherlode-dev.md): Go module paths live on `go.otherlode.dev`, served by a Worker of their own with no assets; each path's `go-import` tag names the module's git repository, the GitLab mirror while GitHub does not serve it.
- [0004](docs/adr/0004-the-sites-agent-version-is-set-once-in-site-ts.md): The home page and the `start/` docs pin one agent release, set by `agentVersion` in `src/lib/site.ts`; a `start/` page writes `{{agentVersion}}` in its Markdown body; the build fails on a token left in a page.
