import { describe, expect, it, vi } from 'vitest';
import worker from './index';
import { githubServes, gitlabUrl, githubUrl, handleSource, parseSourcePath, probeTtlSeconds, type ProbeCache, type SourceDeps } from './source';

function memoryCache(): ProbeCache & { entries: Map<string, Response> } {
  const entries = new Map<string, Response>();
  return {
    entries,
    async match(key) {
      return entries.get(key.url)?.clone();
    },
    async put(key, response) {
      entries.set(key.url, response);
    },
  };
}

function github(status: number): typeof fetch {
  return vi.fn(async () => new Response(null, { status })) as unknown as typeof fetch;
}

function deps(fetchFn: typeof fetch, cache: ProbeCache | null = memoryCache()): SourceDeps & { pending: Promise<unknown>[] } {
  const pending: Promise<unknown>[] = [];
  return { fetch: fetchFn, cache: cache ?? undefined, waitUntil: (p) => pending.push(p), pending };
}

function get(path: string, method = 'GET'): Request {
  return new Request(`https://otherlode.dev${path}`, { method, headers: { 'cf-connecting-ip': '192.0.2.1', cookie: 'a=b' } });
}

describe('parseSourcePath', () => {
  it('reads each known repository, with or without a trailing slash', () => {
    expect(parseSourcePath('/source/agent')).toEqual({ repo: 'otherlode-agent', rest: [] });
    expect(parseSourcePath('/source/collector/')).toEqual({ repo: 'otherlode-collector', rest: [] });
    expect(parseSourcePath('/source/go/')).toEqual({ repo: 'otherlode-go', rest: [] });
    expect(parseSourcePath('/source/cli')).toEqual({ repo: 'otherlode-cli', rest: [] });
    expect(parseSourcePath('/source/site')).toEqual({ repo: 'otherlode.dev', rest: [] });
  });

  it('keeps the segments after the repository', () => {
    expect(parseSourcePath('/source/agent/blob/master/README.md')).toEqual({
      repo: 'otherlode-agent',
      rest: ['blob', 'master', 'README.md'],
    });
  });

  it('refuses other paths, unknown repositories and unsafe segments', () => {
    expect(parseSourcePath('/sources/agent')).toBeNull();
    expect(parseSourcePath('/source/')).toBeNull();
    expect(parseSourcePath('/source/server')).toBeNull();
    expect(parseSourcePath('/source/constructor')).toBeNull();
    expect(parseSourcePath('/source/agent/blob/master/..')).toBeNull();
    expect(parseSourcePath('/source/agent/a%2F..%2Fb')).toBeNull();
    expect(parseSourcePath('/source/agent//x')).toBeNull();
    expect(parseSourcePath('/source/agent/@evil.example')).toBeNull();
  });
});

describe('githubUrl and gitlabUrl', () => {
  it('map a repository front page', () => {
    const path = { repo: 'otherlode-agent' as const, rest: [] };
    expect(githubUrl(path)).toBe('https://github.com/otherlodehq/otherlode-agent');
    expect(gitlabUrl(path)).toBe('https://gitlab.com/otherlodehq/otherlode-agent');
  });

  it('map file, folder and raw paths', () => {
    for (const kind of ['blob', 'tree', 'raw']) {
      const path = { repo: 'otherlode-agent' as const, rest: [kind, 'master', 'benchmark-overhead', 'OTEL-COMPARISON.md'] };
      expect(githubUrl(path)).toBe(`https://github.com/otherlodehq/otherlode-agent/${kind}/master/benchmark-overhead/OTEL-COMPARISON.md`);
      expect(gitlabUrl(path)).toBe(`https://gitlab.com/otherlodehq/otherlode-agent/-/${kind}/master/benchmark-overhead/OTEL-COMPARISON.md`);
    }
  });

  it('maps a release to its tag on GitLab', () => {
    const path = { repo: 'otherlode-collector' as const, rest: ['releases', 'tag', 'v0.1.0'] };
    expect(gitlabUrl(path)).toBe('https://gitlab.com/otherlodehq/otherlode-collector/-/tags/v0.1.0');
  });

  it('sends any other GitLab path to the project front page', () => {
    expect(gitlabUrl({ repo: 'otherlode-agent', rest: ['issues'] })).toBe('https://gitlab.com/otherlodehq/otherlode-agent');
    expect(gitlabUrl({ repo: 'otherlode-agent', rest: ['blob'] })).toBe('https://gitlab.com/otherlodehq/otherlode-agent');
  });
});

describe('githubServes', () => {
  it('is true only for a 200', async () => {
    expect(await githubServes('otherlode-agent', deps(github(200)))).toBe(true);
    for (const status of [301, 404, 429, 500]) {
      expect(await githubServes('otherlode-agent', deps(github(status)))).toBe(false);
    }
  });

  it('counts a network error as down', async () => {
    const failing = vi.fn(async () => {
      throw new TypeError('network');
    }) as unknown as typeof fetch;
    expect(await githubServes('otherlode-agent', deps(failing))).toBe(false);
  });

  it('sends a bare HEAD to the repository and nothing from the visitor', async () => {
    const fetchFn = github(200);
    await handleSource(get('/source/agent/blob/master/README.md'), deps(fetchFn));
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const [url, init] = (fetchFn as unknown as ReturnType<typeof vi.fn>).mock.calls[0];
    expect(url).toBe('https://github.com/otherlodehq/otherlode-agent');
    expect(init.method).toBe('HEAD');
    expect(init.redirect).toBe('manual');
    expect(init.headers).toBeUndefined();
    expect(init.signal).toBeInstanceOf(AbortSignal);
  });

  it('caches the answer per repository, with the probe lifetime as its max-age', async () => {
    const cache = memoryCache();
    const fetchFn = github(404);
    const d = deps(fetchFn, cache);
    expect(await githubServes('otherlode-agent', d)).toBe(false);
    await Promise.all(d.pending);
    expect(await githubServes('otherlode-agent', d)).toBe(false);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    const entry = cache.entries.get('https://otherlode.dev/__source-probe/otherlode-agent');
    expect(entry?.headers.get('cache-control')).toBe(`max-age=${probeTtlSeconds}`);
    await githubServes('otherlode-collector', d);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });

  it('probes every time when no cache is available', async () => {
    const fetchFn = github(200);
    const d = deps(fetchFn, null);
    await githubServes('otherlode-agent', d);
    await githubServes('otherlode-agent', d);
    expect(fetchFn).toHaveBeenCalledTimes(2);
  });
});

describe('handleSource', () => {
  it('redirects to GitHub while GitHub serves the repository', async () => {
    const response = await handleSource(get('/source/agent'), deps(github(200)));
    expect(response?.status).toBe(302);
    expect(response?.headers.get('location')).toBe('https://github.com/otherlodehq/otherlode-agent');
    expect(response?.headers.get('cache-control')).toBe('no-store');
  });

  it('redirects to the GitLab mirror while GitHub does not', async () => {
    const response = await handleSource(get('/source/agent/blob/master/README.md'), deps(github(404)));
    expect(response?.status).toBe(302);
    expect(response?.headers.get('location')).toBe('https://gitlab.com/otherlodehq/otherlode-agent/-/blob/master/README.md');
  });

  it('redirects the Go agent, which has no GitHub repository, to GitLab', async () => {
    const response = await handleSource(get('/source/go/tree/master/cmd'), deps(github(404)));
    expect(response?.status).toBe(302);
    expect(response?.headers.get('location')).toBe('https://gitlab.com/otherlodehq/otherlode-go/-/tree/master/cmd');
  });

  it('answers HEAD as well as GET', async () => {
    const response = await handleSource(get('/source/collector', 'HEAD'), deps(github(200)));
    expect(response?.status).toBe(302);
  });

  it('leaves other methods and paths to the caller without probing', async () => {
    const fetchFn = github(200);
    expect(await handleSource(get('/source/agent', 'POST'), deps(fetchFn))).toBeNull();
    expect(await handleSource(get('/source/server'), deps(fetchFn))).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
  });
});

describe('the Worker', () => {
  const assets = { fetch: vi.fn(async () => new Response('asset', { status: 404 })) };
  const env = { ASSETS: assets, CONTACT_ENDPOINT: '', CONTACT_TOKEN: '' } as never;

  it('serves an unknown source path from the assets', async () => {
    const response = await worker.fetch(get('/source/nothing'), env);
    expect(await response.text()).toBe('asset');
  });

  it('redirects a source path', async () => {
    const original = globalThis.fetch;
    globalThis.fetch = github(404);
    try {
      const response = await worker.fetch(get('/source/site'), env, { waitUntil: () => {} });
      expect(response.status).toBe(302);
      expect(response.headers.get('location')).toBe('https://gitlab.com/otherlodehq/otherlode.dev');
    } finally {
      globalThis.fetch = original;
    }
  });
});
