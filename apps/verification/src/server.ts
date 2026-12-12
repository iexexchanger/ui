import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { dirname, extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
    AngularNodeAppEngine,
    createNodeRequestHandler,
    isMainModule,
    writeResponseToNodeResponse,
} from '@angular/ssr/node';

// Reusing the engine across requests exposes global or static component ID counters on the second
// SSR render.
const angularApp = new AngularNodeAppEngine({ allowedHosts: ['localhost', '127.0.0.1'] });
const browserDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '../browser');
const mimeTypes: Readonly<Record<string, string>> = {
    '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.woff': 'font/woff',
    '.woff2': 'font/woff2',
};

/** The local SSR server serves only known browser assets from the build output. */
async function serveAsset(request: IncomingMessage, response: ServerResponse): Promise<boolean> {
    const url = new URL(request.url ?? '/', 'http://localhost');
    const relativePath = decodeURIComponent(url.pathname).replace(/^\/+/, '');
    const path = resolve(browserDirectory, relativePath);
    const mimeType = mimeTypes[extname(path)];
    if (!mimeType || !path.startsWith(`${browserDirectory}${sep}`)) {
        return false;
    }
    const details = await stat(path).catch(() => null);
    if (!details?.isFile()) {
        return false;
    }
    response.setHeader('Content-Type', mimeType);
    response.setHeader('Content-Length', details.size);
    if (request.method === 'HEAD') {
        response.end();
    } else {
        createReadStream(path).pipe(response);
    }
    return true;
}

/**
 * Serves two local options per page. Browser tests use the same URL to control response order,
 * failures, and cancellation.
 */
function serveCatalog(request: IncomingMessage, response: ServerResponse): boolean {
    const url = new URL(request.url ?? '/', 'http://localhost');
    if (request.method !== 'GET' || url.pathname !== '/fixture-data/cities') return false;
    const query = (url.searchParams.get('q') ?? '').trim().toLowerCase();
    const page = Number(url.searchParams.get('page') ?? '0');
    if (!Number.isSafeInteger(page) || page < 0) {
        response.writeHead(400).end();
        return true;
    }
    const cities = ['Берлин', 'Бордо', 'Бремен', 'Париж', 'Токио'].filter(city => city.toLowerCase().includes(query));
    const start = 2 * page;
    response.writeHead(200, {
        'content-type': 'application/json; charset=utf-8',
        'x-has-more': String(start + 2 < cities.length),
    });
    response.end(JSON.stringify(cities.slice(start, start + 2)));
    return true;
}

/**
 * Routes requests to fixture data, browser assets, or SSR.
 */
async function handleRequest(request: IncomingMessage, response: ServerResponse): Promise<void> {
    try {
        if (serveCatalog(request, response) || await serveAsset(request, response)) {
            return;
        }
        const rendered = await angularApp.handle(request);
        if (rendered) {
            await writeResponseToNodeResponse(rendered, response);
        } else {
            response.statusCode = 404;
            response.end('Not found');
        }
    } catch (error) {
        console.error(error);
        response.statusCode = 500;
        response.end('SSR verification render failed');
    }
}

/** Angular CLI uses this handler for ng serve verification. */
export const reqHandler = createNodeRequestHandler(handleRequest);

/** The standalone verifier opens an ephemeral local port and closes it in finally. */
export function createVerificationServer() {
    return createServer((request, response) => {
        void handleRequest(request, response);
    });
}

/** Runs Angular SSR twice on one engine without HTTP or jsdom. */
export async function renderFixture(): Promise<string> {
    const response = await angularApp.handle(new Request('http://localhost/ssr'));
    if (!response || response.status !== 200) {
        throw new Error(`SSR fixture response: ${response?.status ?? 'missing'}`);
    }
    return response.text();
}

if (isMainModule(import.meta.url)) {
    const port = Number(process.env['PORT'] ?? 4281);
    createVerificationServer().listen(port, '127.0.0.1', () => {
        console.log(`SSR verification: http://127.0.0.1:${port}/ssr`);
    });
}
