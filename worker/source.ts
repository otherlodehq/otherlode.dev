/** The path prefix whose requests redirect to a repository. */
export const sourcePrefix = '/source/';

/** The repositories a source path can name, keyed by its first segment. */
export const sourceRepos = {
  agent: 'otherlode-agent',
  collector: 'otherlode-collector',
  go: 'otherlode-go',
  cli: 'otherlode-cli',
  site: 'otherlode.dev',
} as const;

const githubBase = 'https://github.com/otherlodehq/';
const gitlabBase = 'https://gitlab.com/otherlodehq/';

/** How long one colo trusts a probe of GitHub before it asks again. */
export const probeTtlSeconds = 300;

/** How long a probe waits for GitHub before it counts GitHub as down. */
export const probeTimeoutMs = 3000;

type RepoName = (typeof sourceRepos)[keyof typeof sourceRepos];

/** A source path split into its repository and the segments after it. */
export interface SourcePath {
  repo: RepoName;
  rest: string[];
}

/** The subset of the Workers Cache API the probe uses. */
export interface ProbeCache {
  match(key: Request): Promise<Response | undefined>;
  put(key: Request, response: Response): Promise<void>;
}

/** What the source handler needs from the runtime. */
export interface SourceDeps {
  fetch: typeof fetch;
  cache: ProbeCache | undefined;
  waitUntil(promise: Promise<unknown>): void;
}

const segmentPattern = /^[A-Za-z0-9._-]+$/;

/**
 * Splits a path under `sourcePrefix` into a known repository and the rest.
 * Returns null for any other path, an unknown repository, or a segment
 * outside letters, digits, `.`, `_` and `-`.
 */
export function parseSourcePath(pathname: string): SourcePath | null {
  if (!pathname.startsWith(sourcePrefix)) return null;
  const segments = pathname.slice(sourcePrefix.length).split('/');
  if (segments.at(-1) === '') segments.pop();
  const [slug, ...rest] = segments;
  if (slug === undefined || !Object.hasOwn(sourceRepos, slug)) return null;
  if (rest.some((s) => !segmentPattern.test(s) || s === '.' || s === '..')) return null;
  return { repo: sourceRepos[slug as keyof typeof sourceRepos], rest };
}

/** The GitHub address for a source path. */
export function githubUrl({ repo, rest }: SourcePath): string {
  return githubBase + [repo, ...rest].join('/');
}

/**
 * The GitLab mirror's address for a source path. File, folder and raw paths
 * and a release's tag map to their GitLab form; any other path gives the
 * project's front page.
 */
export function gitlabUrl({ repo, rest }: SourcePath): string {
  const project = gitlabBase + repo;
  const [kind, ...more] = rest;
  if ((kind === 'blob' || kind === 'tree' || kind === 'raw') && more.length > 0) {
    return `${project}/-/${rest.join('/')}`;
  }
  if (kind === 'releases' && more[0] === 'tag' && more.length === 2) {
    return `${project}/-/tags/${more[1]}`;
  }
  return project;
}

function probeKey(repo: RepoName): Request {
  return new Request(`https://otherlode.dev/__source-probe/${repo}`);
}

/**
 * Reports whether GitHub serves the repository to a signed-out visitor.
 * Any answer but 200, a timeout or a network error counts as no. The answer
 * is cached for `probeTtlSeconds`. The probe carries no header from the
 * visitor's request.
 */
export async function githubServes(repo: RepoName, deps: SourceDeps): Promise<boolean> {
  const key = probeKey(repo);
  const cached = await deps.cache?.match(key);
  if (cached) return (await cached.text()) === 'up';
  let up = false;
  try {
    const response = await deps.fetch(githubBase + repo, {
      method: 'HEAD',
      redirect: 'manual',
      signal: AbortSignal.timeout(probeTimeoutMs),
    });
    up = response.status === 200;
  } catch {
    up = false;
  }
  if (deps.cache) {
    const entry = new Response(up ? 'up' : 'down', { headers: { 'cache-control': `max-age=${probeTtlSeconds}` } });
    deps.waitUntil(deps.cache.put(key, entry));
  }
  return up;
}

/**
 * Redirects a GET or HEAD for a source path to GitHub when GitHub serves the
 * repository, and to the GitLab mirror otherwise. Returns null for any other
 * request, which the caller serves as usual.
 */
export async function handleSource(request: Request, deps: SourceDeps): Promise<Response | null> {
  if (request.method !== 'GET' && request.method !== 'HEAD') return null;
  const path = parseSourcePath(new URL(request.url).pathname);
  if (!path) return null;
  const target = (await githubServes(path.repo, deps)) ? githubUrl(path) : gitlabUrl(path);
  return new Response(null, { status: 302, headers: { location: target, 'cache-control': 'no-store' } });
}
