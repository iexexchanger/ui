// @ts-check
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const root = dirname(dirname(fileURLToPath(import.meta.url)));
const packages = ['schema', 'cli'];
const fingerprintPath = join(root, 'packages/cli/dist/.build-fingerprint');

/**
 * Exclude tests from startup checks for the distributed build. Sort paths so the fingerprint is
 * independent of directory order.
 * @param {string} directory Package source directory.
 * @returns {string[]}
 */
function sourceFiles(directory) {
    return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
        const path = join(directory, entry.name);
        if (entry.isDirectory()) {
            return sourceFiles(path);
        }

        return path.endsWith('.spec.ts') ? [] : [path];
    }).sort();
}

const packageSources = packages.map((name) => {
    const directory = join(root, 'packages', name);
    return { directory, files: sourceFiles(join(directory, 'src')) };
});
const inputs = packageSources.flatMap(({ directory, files }) => [
    ...files,
    join(directory, 'package.json'),
    join(directory, 'tsconfig.json'),
]);
inputs.push(join(root, 'tsconfig.json'), join(root, 'node_modules/typescript/package.json'));

// Check contents because branch switches can restore old timestamps. Save the fingerprint only
// after both builds succeed.
const digest = createHash('sha256');
for (const path of inputs) {
    digest.update(path).update('\0').update(readFileSync(path)).update('\0');
}
const signature = digest.digest('hex');
const compiledFilesExist = packageSources.every(({ directory, files }) => files
    .filter((path) => path.endsWith('.ts') && !path.endsWith('.d.ts'))
    .every((path) => {
        const output = relative(join(directory, 'src'), path).replace(/\.ts$/, '.js');
        return existsSync(join(directory, 'dist', output));
    }));
const fingerprintMatches = existsSync(fingerprintPath) && readFileSync(fingerprintPath, 'utf8') === signature;

if (!compiledFilesExist || !fingerprintMatches) {
    for (const name of packages) {
        const compiler = join(root, 'node_modules/typescript/bin/tsc');
        const compilation = spawnSync(process.execPath, [compiler, '-p', `packages/${name}/tsconfig.json`], {
            cwd: root,
            stdio: 'inherit',
        });
        if (compilation.error) {
            throw compilation.error;
        }
        if (compilation.status !== 0) {
            process.exit(compilation.status ?? 1);
        }
    }
    writeFileSync(fingerprintPath, signature);
}

const { runCliAsync } = await import('../packages/cli/dist/index.js');
process.exitCode = await runCliAsync(process.argv.slice(2), root);
