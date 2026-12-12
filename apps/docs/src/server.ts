import { AngularAppEngine, createRequestHandler } from '@angular/ssr';

const engine = new AngularAppEngine();

/**
 * Обрабатывает запросы к страницам на Node.js и в Cloudflare Workers одним движком.
 * @param request Входящий запрос с абсолютным URL.
 * @returns Ответ Angular или постоянное перенаправление со старого адреса.
 */
export async function render(request: Request): Promise<Response> {
    const url = new URL(request.url);
    const legacy = /^\/reference\/([a-z0-9-]+)$/.exec(url.pathname);
    if (legacy || url.pathname === '/docs') {
        url.pathname = legacy ? '/components/' + legacy[1] : '/docs/introduction';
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
