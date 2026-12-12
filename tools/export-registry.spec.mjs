// @ts-check
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { listBlocks } from '../packages/cli/dist/blocks.js';
import { exportRegistry } from './export-registry.mjs';

let root = '';
let output = '';

/**
 * Writes only in the test project while keeping manifest paths portable.
 * @param {string} name Path relative to the fixture root.
 * @param {string} content Source text.
 */
function source(name, content) {
    const path = join(root, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, content);
}

/**
 * Creates two items using different import styles.
 * @param {string} [dependency] Shared layer to omit when testing an incomplete registry.
 * @param {string} [hash] Checksum for stale source detection.
 * @param {boolean} [includeBlocks] Include example fixtures for all CLI blocks.
 */
function fixture(dependency = 'utils', hash, includeBlocks = false) {
    const blocks = includeBlocks ? listBlocks() : [];
    const extraItems = new Set(blocks.flatMap((block) => block.items));
    extraItems.delete('button');
    for (const block of blocks) {
        const contents =
            block.name === 'search-toolbar'
                ? 'export { value } from "@ui/components/input/input.directive";'
                : 'export const selector = "' + block.selector + '";';
        source(block.source, contents);
    }
    const extras = [...extraItems].map((name) => {
        const target =
            name === 'input-primitive'
                ? 'components/input/input.directive.ts'
                : 'utils/' + name + '.ts';
        const path = 'packages/ui/' + target;
        source(path, 'export const value = 1;');
        return {
            name,
            title: name,
            description: name,
            type: 'registry:lib',
            files: [{ path, target, type: 'registry:lib' }],
            dependencies: [],
            registryDependencies: [],
        };
    });
    source(
        'package.json',
        JSON.stringify({
            peerDependencies: {
                '@angular/core': '^22.2.6',
                '@angular/localize': '^22.2.6',
                '@ui-sdk/core': '0.1.0-beta.6',
                rxjs: '^7.8',
            },
        }),
    );
    source(
        'registry/registry.json',
        JSON.stringify({
            name: 'test-ui',
            version: '1.0.0',
            homepage: 'https://example.org',
            framework: 'angular',
            items: [
                ...extras,
                {
                    name: 'utils',
                    title: 'Utilities',
                    type: 'registry:lib',
                    description: 'Utilities',
                    files: [
                        {
                            path: 'packages/ui/utils/index.ts',
                            target: 'utils/index.ts',
                            type: 'registry:lib',
                        },
                    ],
                    dependencies: ['@ui-sdk/core'],
                    registryDependencies: [],
                },
                {
                    name: 'button',
                    title: 'Button',
                    type: 'registry:ui',
                    description: 'Button',
                    files: [
                        {
                            path: 'packages/ui/components/button/index.ts',
                            target: 'components/button/index.ts',
                            type: 'registry:ui',
                        },
                    ],
                    dependencies: ['@angular/core'],
                    registryDependencies: [dependency],
                    meta: { selectors: ['button[uiButton]'], contentHash: hash },
                },
            ],
        }),
    );
    source('packages/ui/utils/index.ts', 'export const color = "accent";');
    source('packages/ui/components/button/index.ts', 'export { color } from "@ui/utils";');
    source(
        'apps/app/src/app/demo/previews/button-preview.component.ts',
        [
            'import { Component } from "@angular/core";',
            'import { color } from "@ui/components/button";',
            'import { label } from "./label";',
            '@Component({ templateUrl: "./button-preview.component.html" })',
            'export class Preview { readonly text = label(color); }',
        ].join('\n'),
    );
    source(
        'apps/app/src/app/demo/previews/label.ts',
        'import { of } from "rxjs"; export const label = of;',
    );
    source(
        'apps/app/src/app/demo/previews/button-preview.component.html',
        '<button>{{ text }}</button>',
    );
}

beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'iex-distribution-'));
    output = join(root, 'dist/export');
    fixture();
});

afterEach(() => rmSync(root, { recursive: true, force: true }));

it('exports a standalone index, addressable items, and Angular target paths', () => {
    const before = readFileSync(join(root, 'registry/registry.json'));
    exportRegistry(root, output);
    const summary = readFileSync(join(output, 'registry.json'), 'utf8');
    expect(readFileSync(join(output, 'r/registry.json'), 'utf8')).toBe(summary);
    expect(summary).not.toContain('"content":');
    expect(JSON.parse(summary)).toMatchObject({
        name: 'iex-ui',
        items: [
            { name: 'utils' },
            { name: 'button', registryDependencies: ['@iex-ui/utils'] },
            { name: 'button-demo', registryDependencies: ['@iex-ui/button'] },
        ],
    });
    const button = JSON.parse(readFileSync(join(output, 'r/button.json'), 'utf8'));
    expect(button).toMatchObject({
        name: 'button',
        registryDependencies: ['@iex-ui/utils'],
        files: [
            {
                type: 'registry:file',
                target: 'src/ui/components/button/index.ts',
                content: 'export { color } from "../../utils";',
            },
        ],
    });
    const utils = JSON.parse(readFileSync(join(output, 'r/utils.json'), 'utf8'));
    expect(utils).toMatchObject({ dependencies: ['@ui-sdk/core@0.1.0-beta.6'] });
    expect(readFileSync(join(root, 'registry/registry.json'))).toEqual(before);
});

it('lets a client verify the exported files after import rewrites and identify their source revision', () => {
    const sourceHash = createHash('sha256')
        .update('packages/ui/components/button/index.ts\0export { color } from "@ui/utils";')
        .digest('hex');
    fixture('utils', sourceHash, true);
    exportRegistry(root, output);
    const index = JSON.parse(readFileSync(join(output, 'r/registry.json'), 'utf8'));
    for (const name of ['button', 'button-demo', 'search-toolbar']) {
        const item = JSON.parse(readFileSync(join(output, 'r', name + '.json'), 'utf8'));
        const parts = [];
        for (const file of item.files) parts.push(file.path, file.content);
        const hash = createHash('sha256').update(parts.join('\0')).digest('hex');
        expect(item.meta.contentHash, name).toBe(hash);
        expect(index.items).toContainEqual(expect.objectContaining({ name, meta: item.meta }));
        if (name === 'button') {
            expect(hash).not.toBe(sourceHash);
            expect(item.meta.sourceContentHash).toBe(sourceHash);
        } else {
            expect(item.meta).not.toHaveProperty('sourceContentHash');
        }
    }
});

it('includes the external template, local dependency, and npm packages used by the example', () => {
    exportRegistry(root, output);
    const demo = JSON.parse(readFileSync(join(output, 'r/button-demo.json'), 'utf8'));
    expect(demo).toMatchObject({
        type: 'registry:component',
        registryDependencies: ['@iex-ui/button'],
        dependencies: expect.arrayContaining(['rxjs@^7.8']),
        files: expect.arrayContaining([
            expect.objectContaining({
                target: 'src/ui/examples/demo/previews/button-preview.component.ts',
                content: expect.stringContaining('from "../../../components/button"'),
            }),
            expect.objectContaining({
                target: 'src/ui/examples/demo/previews/button-preview.component.html',
                content: '<button>{{ text }}</button>',
            }),
            expect.objectContaining({ target: 'src/ui/examples/demo/previews/label.ts' }),
        ]),
    });
});

it('stops before writing when the dependency graph contains an unknown item', () => {
    fixture('missing');
    expect(() => exportRegistry(root, output)).toThrow(/missing/);
    expect(existsSync(output)).toBe(false);
});

it('rejects a cycle between library items before writing the first manifest', () => {
    const path = 'registry/registry.json';
    const registry = JSON.parse(readFileSync(join(root, path), 'utf8'));
    registry.items[0].registryDependencies = ['button'];
    source(path, JSON.stringify(registry));
    expect(() => exportRegistry(root, output)).toThrow(/cycle: utils → button → utils/);
    expect(existsSync(output)).toBe(false);
});

it('refuses to publish sources against a stale revision', () => {
    fixture('utils', 'a'.repeat(64));
    expect(() => exportRegistry(root, output)).toThrow(/button.*registry:build/);
});

it('detects manual edits in check mode without overwriting them', () => {
    exportRegistry(root, output);
    const path = join(output, 'r/utils.json');
    writeFileSync(path, '{}');
    expect(() => exportRegistry(root, output, true)).toThrow(/utils.json/);
    expect(readFileSync(path, 'utf8')).toBe('{}');
});

it('rejects a stale item URL without deleting the published file', () => {
    exportRegistry(root, output);
    const path = join(output, 'r/retired-demo.json');
    writeFileSync(path, '{"name":"retired-demo"}');

    expect(() => exportRegistry(root, output, true)).toThrow(/retired-demo\.json/);
    expect(readFileSync(path, 'utf8')).toBe('{"name":"retired-demo"}');
});

it('allows static server support files outside the addressable JSON set', () => {
    exportRegistry(root, output);
    writeFileSync(join(output, 'r/README.md'), 'Deployment instructions');
    writeFileSync(join(output, 'manifest.json'), '{}');
    expect(exportRegistry(root, output, true)).toBe(3);
});

it('exports the block catalog with the minimal CLI import graph', () => {
    fixture('utils', undefined, true);
    exportRegistry(root, output);
    const index = JSON.parse(readFileSync(join(output, 'registry.json'), 'utf8'));
    for (const block of listBlocks()) {
        expect(index.items).toContainEqual(
            expect.objectContaining({ type: 'registry:block', name: block.name }),
        );
    }
    const toolbar = JSON.parse(readFileSync(join(output, 'r/search-toolbar.json'), 'utf8'));
    expect(toolbar).toMatchObject({
        registryDependencies: ['@iex-ui/button', '@iex-ui/input-primitive'],
        files: [
            {
                target: 'src/ui/components/blocks/search-toolbar.component.ts',
                content: 'export { value } from "../input/input.directive";',
            },
        ],
    });
});

it('exports local portraits with the example independently of the showcase server', () => {
    const template = 'apps/app/src/app/demo/previews/button-preview.component.html';
    const snippet = '<ui-avatar-image src="demo-data/avatars/person.jpg" alt="Alex" />';
    source(template, snippet);
    source('apps/app/public/demo-data/avatars/person.jpg', 'portrait');
    exportRegistry(root, output);
    const demo = JSON.parse(readFileSync(join(output, 'r/button-demo.json'), 'utf8'));
    expect(demo.files).toContainEqual(
        expect.objectContaining({
            content: '<ui-avatar-image src="data:image/jpeg;base64,cG9ydHJhaXQ=" alt="Alex" />',
        }),
    );
    expect(readFileSync(join(root, template), 'utf8')).toBe(snippet);
});
