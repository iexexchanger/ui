// @ts-check
import { execFileSync } from 'node:child_process';
import {
    cpSync,
    mkdirSync,
    mkdtempSync,
    readdirSync,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';
import { listSourceFiles } from './source-files.mjs';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const integration = 'packages/ui/integrations/ui-sdk';

/**
 * Links dependencies into a separate source copy. Verify resolution so the check cannot
 * accidentally run against the pinned SDK instead of the supplied package.
 * @param {string} source Project with installed dependencies.
 * @param {string} copy Empty verification directory.
 * @param {string} sdk Local SDK package root containing package.json.
 * @returns {string} Version actually tested.
 */
export function linkSdkDependencies(source, copy, sdk) {
    const candidate = realpathSync(sdk);
    /** @type {unknown} */
    const manifest = JSON.parse(readFileSync(join(candidate, 'package.json'), 'utf8'));
    if (
        !manifest ||
        typeof manifest !== 'object' ||
        !('name' in manifest) ||
        manifest.name !== '@ui-sdk/core' ||
        !('version' in manifest) ||
        typeof manifest.version !== 'string' ||
        !manifest.version
    ) {
        throw new Error('Expected an @ui-sdk/core package directory with an exact version.');
    }
    const modules = join(copy, 'node_modules');
    mkdirSync(join(modules, '@ui-sdk'), { recursive: true });
    for (const name of readdirSync(join(source, 'node_modules'))) {
        if (name.startsWith('.') || name === '@ui-sdk') continue;
        symlinkSync(join(source, 'node_modules', name), join(modules, name), 'junction');
    }
    symlinkSync(candidate, join(modules, '@ui-sdk/core'), 'junction');
    const dependency = createRequire(join(copy, 'package.json')).resolve('@ui-sdk/core');
    if (relative(candidate, realpathSync(dependency)).startsWith('..')) {
        throw new Error('The resolver selected a different instance of @ui-sdk/core.');
    }
    return manifest.version;
}

/**
 * Finds the Angular components needed to run integration tests after AOT compilation.
 * @param {string} copy Isolated source tree.
 * @returns {string[]} Root files for the required component families.
 */
function fixtureComponents(copy) {
    /** @type {Set<string>} */
    const entries = new Set();
    for (const file of listSourceFiles(join(copy, integration))) {
        if (!file.endsWith('.spec.ts')) continue;
        const { importedFiles } = ts.preProcessFile(readFileSync(file, 'utf8'));
        for (const { fileName } of importedFiles) {
            if (!fileName.startsWith('@ui/components/')) continue;
            const family = fileName.split('/')[2];
            entries.add('packages/ui/components/' + family + '/index.ts');
        }
    }
    return [...entries].sort();
}

/**
 * Runs AOT compilation, strict TypeScript checks, Node SSR, and Angular contract tests in jsdom.
 * Clean up the temporary directory even if a tool fails.
 * @param {string} sdk Installed or separately unpacked SDK package.
 */
function verifySdk(sdk) {
    const copy = mkdtempSync(join(tmpdir(), 'iex-sdk-compat-'));
    try {
        const version = linkSdkDependencies(root, copy, sdk);
        console.log('Checking @ui-sdk/core@' + version);
        for (const name of [
            'package.json',
            'tsconfig.json',
            'tsconfig.test-ui.json',
            'tsconfig.spec.json',
            'vitest.setup.ts',
            'vitest.config.ts',
            'packages/ui',
            'tools/sdk-compat-ssr.test.ts',
        ]) {
            cpSync(join(root, name), join(copy, name), { recursive: true });
        }
        const sources = integration + '/**/*.ts';
        writeFileSync(
            join(copy, 'tsconfig.sdk.json'),
            JSON.stringify({
                extends: './tsconfig.test-ui.json',
                include: [sources, 'packages/ui/utils/index.ts', ...fixtureComponents(copy)],
            }),
        );
        writeFileSync(
            join(copy, 'tsconfig.sdk-tests.json'),
            JSON.stringify({
                extends: './tsconfig.spec.json',
                include: [sources, 'tools/sdk-compat-ssr.test.ts'],
            }),
        );
        // Run without the browser TestBed setup or global DOM objects.
        writeFileSync(
            join(copy, 'vitest.ssr.mjs'),
            `
            import { resolve } from 'node:path';
            export default {
                resolve: { alias: { '@ui': resolve('dist/test-ui') } },
                test: { environment: 'node', include: ['tools/sdk-compat-ssr.test.ts'] },
            };
        `,
        );
        /**
         * Runs the installed tool's declared binary with the same Node executable, independent of
         * PATH and shell wrappers.
         * @param {string} dependency Package installed in the source project.
         * @param {string} tool Command name under bin.
         * @param {string[]} args Arguments passed directly to the executable.
         */
        function run(dependency, tool, args) {
            const directory = join(root, 'node_modules', dependency);
            const manifest = JSON.parse(readFileSync(join(directory, 'package.json'), 'utf8'));
            /** @type {unknown} */
            const executable = manifest.bin?.[tool];
            if (typeof executable !== 'string') {
                throw new Error('Could not find command ' + tool + ' in package ' + dependency);
            }
            execFileSync(process.execPath, [join(directory, executable), ...args], {
                cwd: copy,
                stdio: 'inherit',
                env: { ...process.env, NG_BUILD_MAX_WORKERS: '1', VITEST_MAX_WORKERS: '1' },
            });
        }
        run('@angular/compiler-cli', 'ngc', ['-p', 'tsconfig.sdk.json']);
        run('typescript', 'tsc', ['-p', 'tsconfig.sdk-tests.json']);
        run('vitest', 'vitest', ['run', '--config', 'vitest.ssr.mjs']);
        run('vitest', 'vitest', ['run', '--maxWorkers=1', integration]);
        console.log('Compatibility verified for @ui-sdk/core@' + version);
    } finally {
        rmSync(copy, { recursive: true, force: true });
    }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
    const args = process.argv.slice(2);
    if (args.length && (args.length !== 2 || args[0] !== '--sdk-root' || !args[1])) {
        throw new Error('Usage: node tools/verify-sdk-compat.mjs [--sdk-root <directory>]');
    }
    verifySdk(args.length ? resolve(args[1]) : join(root, 'node_modules/@ui-sdk/core'));
}
