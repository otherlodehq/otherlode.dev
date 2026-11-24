import { goModules, goImportPage, headers, moduleFor } from './modules';

// The runtime reads each export of this module as a handler, so it exports nothing but the default.

/**
 * Serves `go-import` tags for the modules in `goModules`. A browser that opens a module path is
 * redirected to the module's source, and the bare host to the site.
 */
export default {
  async fetch(request: Request): Promise<Response> {
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return new Response('Method not allowed\n', { status: 405, headers: { ...headers, Allow: 'GET, HEAD' } });
    }
    const url = new URL(request.url);
    if (url.pathname === '/') {
      return new Response(null, { status: 302, headers: { ...headers, Location: 'https://otherlode.dev/' } });
    }
    const name = moduleFor(url.pathname);
    if (name === null) {
      return new Response('Not found\n', { status: 404, headers: { ...headers, 'Content-Type': 'text/plain; charset=utf-8' } });
    }
    if (url.searchParams.get('go-get') === '1') {
      const body = request.method === 'HEAD' ? null : goImportPage(name);
      return new Response(body, { status: 200, headers: { ...headers, 'Content-Type': 'text/html; charset=utf-8' } });
    }
    return new Response(null, { status: 302, headers: { ...headers, Location: goModules[name].browse } });
  },
};
