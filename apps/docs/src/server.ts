import { AngularAppEngine, createRequestHandler } from '@angular/ssr';

const engine = new AngularAppEngine();

/**
 * Renders the same routes on Node and Workers. Redirect the documentation root
 * before SSR so the browser receives the canonical introduction URL.
 *
 * @param request Incoming request with an absolute URL.
 * @returns The Angular response, a permanent redirect or an HTTP 404.
 */
export async function render(request: Request): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/docs') {
        url.pathname = '/docs/introduction';
        return new Response(null, {
            status: 308,
            headers: { location: url.pathname + url.search },
        });
    }
    const response = await engine.handle(request);
    return response ?? new Response('Not found', { status: 404 });
}

export const reqHandler = createRequestHandler(render);
export default { fetch: render };
