import { contactPath } from '../src/lib/contact-form';
import { handleContact, type ContactEnv } from './contact';
import { handleSource, sourcePrefix, type ProbeCache } from './source';

/** The Worker's bindings: the static assets plus the contact handler's. */
interface Env extends ContactEnv {
  ASSETS: { fetch(request: Request): Promise<Response> };
}

interface Context {
  waitUntil(promise: Promise<unknown>): void;
}

function defaultCache(): ProbeCache | undefined {
  return (globalThis as { caches?: { default?: ProbeCache } }).caches?.default;
}

/**
 * Serves the site. wrangler.jsonc sends only the contact path and the
 * source paths here first; every other request is a static asset that
 * never reaches this code.
 */
export default {
  async fetch(request: Request, env: Env, ctx?: Context): Promise<Response> {
    const { pathname } = new URL(request.url);
    if (pathname === contactPath) {
      return handleContact(request, env);
    }
    if (pathname.startsWith(sourcePrefix)) {
      const redirect = await handleSource(request, {
        fetch: (input, init) => fetch(input, init),
        cache: defaultCache(),
        waitUntil: (promise) => ctx?.waitUntil(promise),
      });
      if (redirect) return redirect;
    }
    return env.ASSETS.fetch(request);
  },
};
