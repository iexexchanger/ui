// @ts-check
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { render } from './renderer.mjs';

const directory = fileURLToPath(new URL('../../dist/apps/docs/browser/', import.meta.url));
const port = Number(process.env['PORT'] ?? 4319);
const host = process.env['HOST'] ?? '127.0.0.1';
const types = new Map(
    Object.entries({
        '.html': 'text/html; charset=utf-8',
        '.js': 'text/javascript; charset=utf-8',
        '.css': 'text/css; charset=utf-8',
        '.woff2': 'font/woff2',
        '.svg': 'image/svg+xml',
        '.png': 'image/png',
        '.webp': 'image/webp',
        '.jpg': 'image/jpeg',
        '.json': 'application/json; charset=utf-8',
        '.xml': 'application/xml; charset=utf-8',
        '.txt': 'text/plain; charset=utf-8',
        '.md': 'text/markdown; charset=utf-8',
    }),
);

/**
 * Отдаёт только клиентские ресурсы сборки и предварительно созданные страницы.
 * @param {URL} url Запрошенный адрес относительно локального сервера.
 * @returns {Promise<Response | null>} Ресурс или признак необходимости серверного рендеринга.
 */
async function resource(url) {
    const path = resolve(directory, '.' + decodeURIComponent(url.pathname));
    if (path + sep === directory) return null;
    if (!path.startsWith(directory)) {
        return new Response('Not found', { status: 404 });
    }
    const filename = extname(path) ? path : path + '.html';
    const type = types.get(extname(filename));
    if (!type || !(await stat(filename).catch(() => null))?.isFile()) {
        return null;
    }
    return new Response(await readFile(filename), { headers: { 'Content-Type': type } });
}

/**
 * Запускает production-сборку вне Workers. Для браузерных тестов использует настоящий
 * обработчик Angular и тот же каталог ассетов, который отправляется в Cloudflare.
 * @param {import('node:http').IncomingMessage} incoming Входящий GET или HEAD.
 * @param {import('node:http').ServerResponse} outgoing HTTP-ответ локального сервера.
 */
async function respond(incoming, outgoing) {
    try {
        if (incoming.method !== 'GET' && incoming.method !== 'HEAD') {
            outgoing.writeHead(405, { Allow: 'GET, HEAD' }).end();
            return;
        }
        const url = new URL('http://127.0.0.1:' + port + (incoming.url ?? '/'));
        const response = (await resource(url)) ?? (await render(new Request(url)));
        outgoing.writeHead(response.status, Object.fromEntries(response.headers));
        outgoing.end(
            incoming.method === 'HEAD' ? undefined : Buffer.from(await response.arrayBuffer()),
        );
    } catch (error) {
        console.error(error);
        outgoing.writeHead(error instanceof URIError ? 400 : 500).end();
    }
}

createServer(respond).listen(port, host, () => console.log('iEX UI SSR listening on', host, port));
