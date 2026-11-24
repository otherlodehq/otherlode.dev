import { describe, expect, it } from 'vitest';
import worker from './index';
import { goImportPage, moduleFor } from './modules';

function get(path: string, method = 'GET'): Request {
  return new Request(`https://go.otherlode.dev${path}`, { method });
}

describe('moduleFor', () => {
  it('reads the module from the first segment, for the module and every package under it', () => {
    expect(moduleFor('/collector')).toBe('collector');
    expect(moduleFor('/collector/')).toBe('collector');
    expect(moduleFor('/collector/ingest')).toBe('collector');
    expect(moduleFor('/collector/cmd/otherlode-collector')).toBe('collector');
  });

  it('refuses any other path', () => {
    expect(moduleFor('/')).toBeNull();
    expect(moduleFor('/collectors')).toBeNull();
    expect(moduleFor('/agent')).toBeNull();
    expect(moduleFor('/toString')).toBeNull();
    expect(moduleFor('/__proto__')).toBeNull();
    expect(moduleFor('//collector')).toBeNull();
  });
});

describe('the worker', () => {
  it('answers go-get with the go-import tag for the module root, whatever package was asked for', async () => {
    for (const path of ['/collector?go-get=1', '/collector/ingest?go-get=1', '/collector/cmd/otherlode-collector?go-get=1']) {
      const res = await worker.fetch(get(path));
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
      expect(await res.text()).toContain(
        '<meta name="go-import" content="go.otherlode.dev/collector git https://gitlab.com/otherlodehq/otherlode-collector.git">',
      );
    }
  });

  it('gives the tag only for the module, and the page holds nothing else that runs', () => {
    const page = goImportPage('collector');
    expect(page.match(/<meta /g)).toHaveLength(1);
    expect(page).not.toMatch(/<script|<style|<link/);
  });

  it('answers a HEAD go-get with no body', async () => {
    const res = await worker.fetch(get('/collector?go-get=1', 'HEAD'));
    expect(res.status).toBe(200);
    expect(await res.text()).toBe('');
  });

  it('redirects a browser on a module path to the module source', async () => {
    for (const path of ['/collector', '/collector/ingest', '/collector?go-get=0']) {
      const res = await worker.fetch(get(path));
      expect(res.status).toBe(302);
      expect(res.headers.get('location')).toBe('https://otherlode.dev/source/collector');
    }
  });

  it('redirects the bare host to the site', async () => {
    const res = await worker.fetch(get('/'));
    expect(res.status).toBe(302);
    expect(res.headers.get('location')).toBe('https://otherlode.dev/');
  });

  it('answers 404 for a path that names no module, with or without go-get', async () => {
    for (const path of ['/agent?go-get=1', '/collectors', '/favicon.ico']) {
      const res = await worker.fetch(get(path));
      expect(res.status).toBe(404);
      expect(res.headers.get('location')).toBeNull();
    }
  });

  it('refuses a method other than GET and HEAD', async () => {
    const res = await worker.fetch(get('/collector?go-get=1', 'POST'));
    expect(res.status).toBe(405);
    expect(res.headers.get('allow')).toBe('GET, HEAD');
  });

  it('sends a CSP that allows nothing, and keeps every answer out of search engines', async () => {
    for (const path of ['/collector?go-get=1', '/collector', '/', '/nope']) {
      const res = await worker.fetch(get(path));
      expect(res.headers.get('content-security-policy')).toBe("default-src 'none'; base-uri 'none'; frame-ancestors 'none'");
      expect(res.headers.get('x-robots-tag')).toBe('noindex');
    }
  });
});
