// @ts-check
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { linkSdkDependencies } from './verify-sdk-compat.mjs';

/**
 * Simulate two installed versions without downloading packages. Check the path the resolver
 * actually selects from the working copy.
 */
it('resolves the SDK from the supplied directory without modifying the main node_modules', () => {
    const root = mkdtempSync(join(tmpdir(), 'iex-sdk-spec-'));
    try {
        const source = join(root, 'project');
        const original = join(source, 'node_modules/@ui-sdk/core');
        const alternate = join(root, 'candidate');
        const copy = join(root, 'isolated');
        for (const directory of [original, alternate]) {
            mkdirSync(directory, { recursive: true });
            writeFileSync(
                join(directory, 'package.json'),
                JSON.stringify({
                    name: '@ui-sdk/core',
                    version: directory === original ? '0.1.0-beta.6' : '0.1.0-beta.25',
                    main: './index.js',
                }),
            );
            writeFileSync(join(directory, 'index.js'), '');
        }
        expect(linkSdkDependencies(source, copy, alternate)).toBe('0.1.0-beta.25');
        expect(createRequire(join(copy, 'package.json')).resolve('@ui-sdk/core')).toBe(
            realpathSync(join(alternate, 'index.js')),
        );
        expect(createRequire(join(source, 'package.json')).resolve('@ui-sdk/core')).toBe(
            realpathSync(join(original, 'index.js')),
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});

/**
 * An invalid path must fail instead of falling back to the main dependency.
 */
it('rejects a different package before starting the compiler', () => {
    const root = mkdtempSync(join(tmpdir(), 'iex-sdk-spec-'));
    try {
        writeFileSync(
            join(root, 'package.json'),
            JSON.stringify({ name: 'demo', version: '1.0.0' }),
        );
        expect(() => linkSdkDependencies(root, join(root, 'copy'), root)).toThrow(
            'Expected an @ui-sdk/core package directory',
        );
    } finally {
        rmSync(root, { recursive: true, force: true });
    }
});
