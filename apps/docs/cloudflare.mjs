// @ts-check
import { createRequire } from 'node:module';
import { cp, mkdir, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Используем уже закреплённую версию esbuild из Angular CLI. Второй компилятор
// с отдельной версией и собственным lock-файлом для Worker не нужен.
const { build } = createRequire(import.meta.resolve('@angular/build'))('esbuild');
const root = fileURLToPath(new URL('../../dist/apps/docs/', import.meta.url));
const output = join(root, '.cloudflare/output/v1');
const worker = join(output, 'workers/default');
const config = {
    name: 'iex-ui-docs',
    compatibilityDate: '2026-12-12',
    workersDev: false,
    domains: ['ui.iexexchanger.com'],
    observability: {
        enabled: true,
        logs: { enabled: true, headSamplingRate: 0.1 },
        traces: { enabled: true, headSamplingRate: 0.01 },
    },
    assets: { htmlHandling: 'drop-trailing-slash', notFoundHandling: 'none' },
    manifest: {
        type: 'complete',
        mainModule: 'worker.mjs',
        modules: { 'worker.mjs': { type: 'esm' } },
    },
};

await rm(output, { recursive: true, force: true });
await mkdir(join(worker, 'bundle'), { recursive: true });
await build({
    entryPoints: [join(root, 'server/server.mjs')],
    outfile: join(worker, 'bundle/worker.mjs'),
    platform: 'neutral',
    bundle: true,
    minify: true,
    format: 'esm',
    // Нейтральная сборка Angular использует fetch. Не встраиваем необязательный
    // транспорт Node.js, который нужен только при явном выборе XHR.
    external: ['xhr2'],
});
await cp(join(root, 'browser'), join(worker, 'assets'), {
    recursive: true,
    filter: (source) => !source.endsWith('/index.csr.html'),
});
await writeFile(
    join(output, 'config.json'),
    JSON.stringify({ buildContext: { isPreview: false } }),
);
await writeFile(join(worker, 'worker.config.json'), JSON.stringify(config));
