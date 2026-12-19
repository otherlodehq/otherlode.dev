import { describe, expect, it } from 'vitest';
import { diffMarkdown } from './docs-diff';
import {
  buildDocs,
  clashingTitles,
  compareVersionsDescending,
  docHref,
  lastChange,
  pagerLabel,
  releaseChanges,
  sourceOf,
  titleInSection,
  versionedHref,
  type DocsEntry,
  type DocsSection,
} from './docs-model';

const sections: DocsSection[] = [
  { id: 'start', title: 'Start', noun: 'start', source: { repo: 'otherlode.dev', path: 'src/content/docs/start' }, versioned: false },
  { id: 'agent', title: 'Java agent', noun: 'Java agent', source: { repo: 'otherlode-agent', path: 'docs/site' }, versioned: true },
  { id: 'go', title: 'Go agent', noun: 'Go agent', source: { repo: 'otherlode-go', path: 'docs/site' }, versioned: true },
];

function entry(id: string, body = 'Same text.', title = id.split('/').at(-1)!, order = 100): DocsEntry {
  return { id, body, data: { title, description: '', order } };
}

describe('compareVersionsDescending', () => {
  it('orders by number, not as text', () => {
    expect(['v0.9.0', 'v0.10.0', 'v0.2.1'].sort(compareVersionsDescending)).toEqual(['v0.10.0', 'v0.9.0', 'v0.2.1']);
  });
});

describe('buildDocs', () => {
  it('groups pages by section and release, newest release first', () => {
    const all = buildDocs(
      [entry('agent/v0.1.0/attach'), entry('agent/v0.2.0/attach'), entry('start/how-it-works')],
      sections,
    );
    expect(all.map((s) => s.section.id)).toEqual(['start', 'agent']);
    expect(all[1].versions.map((v) => v.version)).toEqual(['v0.2.0', 'v0.1.0']);
    expect(all[1].versions[0].docs[0].slug).toBe('attach');
  });

  it('refuses a page in a versioned section outside a release folder', () => {
    expect(() => buildDocs([entry('agent/attach')], sections)).toThrow(/release folder/);
    expect(() => buildDocs([entry('agent/latest/attach')], sections)).toThrow(/release folder/);
  });

  it('refuses the slug the changes page takes', () => {
    expect(() => buildDocs([entry('agent/v0.1.0/changes')], sections)).toThrow(/changes page/);
  });

  it('shows no section that has no release yet', () => {
    const all = buildDocs([entry('agent/v0.1.0/attach'), entry('start/how-it-works')], sections);
    expect(all.map((s) => s.section.id)).toEqual(['start', 'agent']);
  });

  it('refuses a page outside every section', () => {
    expect(() => buildDocs([entry('other/page')], sections)).toThrow(/not a section/);
  });
});

describe('sourceOf', () => {
  it('points a release page at its folder here and any other page at its source repo', () => {
    const all = buildDocs([entry('agent/v0.1.0/guides/attach'), entry('start/how-it-works')], sections);
    expect(sourceOf(all[1].versions[0].docs[0])).toBe('otherlode.dev/src/content/docs/agent/v0.1.0/guides/attach.md');
    expect(sourceOf(all[0].versions[0].docs[0])).toBe('otherlode.dev/src/content/docs/start/how-it-works.md');
  });
});

describe('a Go agent page', () => {
  it('is edited in its release folder here, not in the GitLab repository', () => {
    const all = buildDocs([entry('go/v0.1.0/attach')], sections);
    expect(sourceOf(all[0].versions[0].docs[0])).toBe('otherlode.dev/src/content/docs/go/v0.1.0/attach.md');
  });
});

describe('links', () => {
  it('leaves the version out of the latest release and keeps it for older ones', () => {
    const [agent] = buildDocs([entry('agent/v0.1.0/attach'), entry('agent/v0.2.0/attach')], sections);
    const [latest, old] = agent.versions.map((v) => v.docs[0]);
    expect(docHref(agent, latest)).toBe('/docs/agent/attach');
    expect(docHref(agent, old)).toBe('/docs/agent/v0.1.0/attach');
    expect(versionedHref(latest)).toBe('/docs/agent/v0.2.0/attach');
  });
});

describe('releaseChanges and lastChange', () => {
  const [agent] = buildDocs(
    [
      entry('agent/v0.1.0/attach', 'First.'),
      entry('agent/v0.1.0/old'),
      entry('agent/v0.2.0/attach', 'First.'),
      entry('agent/v0.2.0/options'),
      entry('agent/v0.3.0/attach', 'Second.'),
      entry('agent/v0.3.0/options'),
    ],
    sections,
  );

  it('lists what each release added, changed and removed, newest first', () => {
    const changes = releaseChanges(agent);
    expect(changes.map((c) => c.version)).toEqual(['v0.3.0', 'v0.2.0']);
    expect(changes[0].changed.map((c) => c.doc.slug)).toEqual(['attach']);
    expect(changes[0].added).toEqual([]);
    expect(changes[1].added.map((d) => d.slug)).toEqual(['options']);
    expect(changes[1].removed.map((d) => d.slug)).toEqual(['old']);
    expect(changes[1].changed).toEqual([]);
  });

  it('counts a title change as a change', () => {
    const [a] = buildDocs([entry('agent/v0.1.0/attach', 'x', 'Attach'), entry('agent/v0.2.0/attach', 'x', 'Attach it')], sections);
    expect(releaseChanges(a)[0].changed).toHaveLength(1);
  });

  it('names the release that last touched a page, but never the oldest', () => {
    const at = (version: string, slug: string) =>
      agent.versions.find((v) => v.version === version)!.docs.find((d) => d.slug === slug)!;
    expect(lastChange(agent, at('v0.3.0', 'attach'))).toEqual({ version: 'v0.3.0', kind: 'changed' });
    expect(lastChange(agent, at('v0.3.0', 'options'))).toEqual({ version: 'v0.2.0', kind: 'added' });
    expect(lastChange(agent, at('v0.2.0', 'attach'))).toBeUndefined();
  });
});

describe('diffMarkdown', () => {
  it('marks added and removed lines', () => {
    expect(diffMarkdown('a\nb\n', 'a\nc\n')).toEqual([
      { kind: 'same', text: 'a' },
      { kind: 'del', text: 'b' },
      { kind: 'add', text: 'c' },
    ]);
  });

  it('folds unchanged lines far from a change', () => {
    const before = Array.from({ length: 20 }, (_, i) => `line ${i}`).join('\n') + '\n';
    const after = before.replace('line 10\n', 'line ten\n');
    const lines = diffMarkdown(before, after, 2);
    expect(lines[0]).toEqual({ kind: 'skip', count: 8 });
    expect(lines.at(-1)).toEqual({ kind: 'skip', count: 7 });
    expect(lines.filter((l) => l.kind === 'same')).toHaveLength(4);
  });
});

describe('clashingTitles and titleInSection', () => {
  const all = buildDocs(
    [
      entry('start/overview', 'x', 'Overview'),
      entry('start/troubleshooting', 'x', 'Troubleshooting'),
      entry('agent/v0.1.0/endpoints', 'x', 'Endpoints'),
      entry('agent/v0.1.0/goattach', 'x', 'Go attach'),
      entry('agent/v0.1.0/kept', 'x', 'Kept page'),
      entry('agent/v0.2.0/endpoints', 'x', 'Endpoints'),
      entry('agent/v0.2.0/attach', 'x', 'Attach'),
      entry('agent/v0.2.0/kept', 'x', 'Kept page'),
      entry('go/v0.1.0/endpoints', 'x', 'Endpoints'),
      entry('go/v0.1.0/attach', 'x', 'Go attach'),
      entry('go/v0.1.0/troubleshooting', 'x', 'Troubleshooting'),
    ],
    sections,
  );
  const at = (id: string, version: string | undefined, slug: string) =>
    all.find((s) => s.section.id === id)!.versions.find((v) => v.version === version)!.docs.find((d) => d.slug === slug)!;

  it('finds titles that more than one section has at its latest version', () => {
    expect([...clashingTitles(all)].sort()).toEqual(['Endpoints', 'Troubleshooting']);
  });

  it('ignores a title that another section shares only in an older release', () => {
    expect(clashingTitles(all).has('Go attach')).toBe(false);
  });

  it('ignores a title that one section keeps across its releases', () => {
    expect(clashingTitles(all).has('Kept page')).toBe(false);
  });

  it('adds the section to a clashing title and keeps a unique one bare', () => {
    const clashes = clashingTitles(all);
    expect(titleInSection(clashes, at('go', 'v0.1.0', 'endpoints'))).toBe('Endpoints (Go agent)');
    expect(titleInSection(clashes, at('agent', 'v0.2.0', 'endpoints'))).toBe('Endpoints (Java agent)');
    expect(titleInSection(clashes, at('agent', 'v0.2.0', 'attach'))).toBe('Attach');
    expect(titleInSection(clashes, at('start', undefined, 'troubleshooting'))).toBe('Troubleshooting (Start)');
  });

  it('labels a pager link with its section only across a section boundary', () => {
    const from = at('agent', 'v0.2.0', 'attach');
    expect(pagerLabel(from, at('agent', 'v0.2.0', 'endpoints'))).toBe('Endpoints');
    expect(pagerLabel(from, at('go', 'v0.1.0', 'endpoints'))).toBe('Endpoints (Go agent)');
  });
});
