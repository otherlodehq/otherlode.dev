/** The host whose paths are Go module paths. */
export const goHost = 'go.otherlode.dev';

/** The Go modules served here, keyed by the first path segment: the git repository each lives in and where a browser goes. */
export const goModules = {
  go: {
    repo: 'https://gitlab.com/otherlodehq/otherlode-go.git',
    browse: 'https://otherlode.dev/source/go',
  },
  collector: {
    repo: 'https://gitlab.com/otherlodehq/otherlode-collector.git',
    browse: 'https://otherlode.dev/source/collector',
  },
  cli: {
    repo: 'https://gitlab.com/otherlodehq/otherlode-cli.git',
    browse: 'https://otherlode.dev/source/cli',
  },
} as const;

/** Headers every answer carries. */
export const headers = {
  'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex',
};

/** The module a path names: its first segment, when that is a key of `goModules`. Null for any other path. */
export function moduleFor(pathname: string): keyof typeof goModules | null {
  const first = pathname.split('/')[1] ?? '';
  return Object.hasOwn(goModules, first) ? (first as keyof typeof goModules) : null;
}

/** The page a `?go-get=1` request gets: a `go-import` meta tag for the module at `name`. */
export function goImportPage(name: keyof typeof goModules): string {
  const path = `${goHost}/${name}`;
  return `<!doctype html>\n<html><head><meta name="go-import" content="${path} git ${goModules[name].repo}"></head><body>${path}</body></html>\n`;
}
