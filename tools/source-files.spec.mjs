import { mkdtempSync, mkdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { listSourceFiles } from './source-files.mjs';

/** @type {string[]} */
const directories = [];
afterEach(() => {
    for (const directory of directories.splice(0))
        rmSync(directory, { recursive: true, force: true });
});

it('checks project sources while excluding nested npm dependencies and workspace builds', () => {
    const root = mkdtempSync(join(tmpdir(), 'iex-ui-source-tree-'));
    directories.push(root);
    for (const path of [
        'src',
        'node_modules/vendor',
        'packages/cli/src',
        'packages/cli/node_modules/sdk',
        'packages/cli/dist',
        'packages/cli/.angular',
    ]) {
        mkdirSync(join(root, path), { recursive: true });
        writeFileSync(join(root, path, 'file.ts'), 'export {};\n');
    }
    expect(
        listSourceFiles(root)
            .map((path) => relative(root, path))
            .sort(),
    ).toEqual([join('packages', 'cli', 'src', 'file.ts'), join('src', 'file.ts')]);
});

it('skips source symlinks that point outside the audited tree', () => {
    const root = mkdtempSync(join(tmpdir(), 'iex-ui-source-links-'));
    const outside = mkdtempSync(join(tmpdir(), 'iex-ui-source-outside-'));
    directories.push(root, outside);
    writeFileSync(join(outside, 'foreign.ts'), 'export {};\n');
    symlinkSync(outside, join(root, 'external'), process.platform === 'win32' ? 'junction' : 'dir');
    writeFileSync(join(root, 'own.ts'), 'export {};\n');
    expect(listSourceFiles(root)).toEqual([join(root, 'own.ts')]);
});
