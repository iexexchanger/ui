// @ts-check
import { afterEach, expect, it } from 'vitest';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { buildPublicApi, comparePublicApi, runPublicApi } from './public-api.mjs';

/** @type {string[]} */
const roots = [];
afterEach(() => {
    for (const root of roots.splice(0)) {
        rmSync(root, { recursive: true, force: true });
    }
});

/**
 * Creates an isolated public module. Local factory types keep the fixture independent of Angular
 * and neighboring workspaces.
 * @returns {{root: string, source: string, baseline: string}} Fixture directories only.
 */
function fixture() {
    const root = mkdtempSync(join(tmpdir(), 'iex-public-api-'));
    roots.push(root);
    const path = join(root, 'packages/ui/components/test');
    mkdirSync(path, { recursive: true });
    writeFileSync(
        join(root, 'tsconfig.lib.json'),
        JSON.stringify({
            compilerOptions: {
                target: 'ES2022',
                module: 'ESNext',
                moduleResolution: 'Bundler',
                experimentalDecorators: true,
                paths: { '@angular/core': ['./angular.ts'] },
                types: [],
                lib: ['ES5'],
                skipLibCheck: true,
            },
            include: ['packages/ui/**/*.ts'],
        }),
    );
    writeFileSync(
        join(root, 'angular.ts'),
        `
        export declare function Component(options: object): ClassDecorator;
        export declare function Directive(options: object): ClassDecorator;
        export declare function input(value: unknown, options?: object): unknown;
        export declare namespace input { function required(options?: object): unknown; }
        export declare function model(value: unknown, options?: object): unknown;
        export declare function output(options?: object): unknown;
    `,
    );
    writeFileSync(join(path, 'index.ts'), "export * from './public-api';");
    writeFileSync(
        join(path, 'public-api.ts'),
        "export { Widget as Display, type Options } from './widget';",
    );
    const source = join(path, 'widget.ts');
    writeFileSync(
        source,
        `
        import { Component as View, input as field, output } from '@angular/core';
        import * as ng from '@angular/core';
        export type Options = { name: string };
        @ng.Directive({ selector: '[source]' })
        export class Internal {
            readonly show = field(false);
        }
        class Base {
            readonly title = field.required({ alias: 'heading' });
        }
        @View({
            selector: 'ui-view, [uiView]',
            exportAs: 'view',
            hostDirectives: [{ directive: Internal, inputs: ['show: visible'] }]
        })
        export class Widget extends Base {
            readonly open = ng.model(false, { alias: 'expanded' });
            readonly done = output({ alias: 'closed' });
            readonly subtitle = field('', { alias: 'note' });
            readonly helper = 'private detail';
        }
    `,
    );
    return { root, source, baseline: join(root, 'tests/contracts/ui-public-api.json') };
}

it('tracks a lazy editor provider without exposing its internal view', () => {
    const { root } = fixture();
    const folder = join(root, 'packages/ui/integrations/form-editors/select');
    mkdirSync(folder, { recursive: true });
    writeFileSync(join(folder, 'lazy.ts'), 'export function provideUiLazySelectEditor(): void {}');
    writeFileSync(join(folder, 'adapter.ts'), 'export class InternalView {}');
    const snapshot = buildPublicApi(root);
    expect(snapshot['@ui/integrations/form-editors/select/lazy']).toHaveLength(1);
    expect(snapshot['@ui/integrations/form-editors/select/adapter']).toBeUndefined();
});

it('resolves re-exports, host directives, required and inherited signals, and two-way models', () => {
    const { root } = fixture();
    const snapshot = buildPublicApi(root);
    expect(snapshot['@ui/components/test']).toEqual([
        'Display class',
        'Display exportAs view',
        'Display input expanded (open)',
        'Display input heading (title) required',
        'Display input note (subtitle)',
        'Display input visible (show)',
        'Display output closed (done)',
        'Display output expandedChange (open)',
        'Display selector [uiView]',
        'Display selector ui-view',
        'Options type',
    ]);
});

it('reports a stable diff by family, including renames and removed exports', () => {
    const before = { a: ['A class', 'A input old (x)'], b: ['B type'] };
    const after = { a: ['A class', 'A input new (x)'], c: ['C interface'] };
    expect(comparePublicApi(before, after)).toEqual([
        '- a A input old (x)',
        '+ a A input new (x)',
        '- b B type',
        '+ c C interface',
    ]);
    expect(comparePublicApi(before, before)).toEqual([]);
});

it('updates the baseline only on explicit writes and detects renames without changing any bytes', () => {
    const { root, source, baseline } = fixture();
    expect(existsSync(baseline)).toBe(false);
    expect(() => runPublicApi(root, '--check')).toThrow(/ui-public-api.json/);
    expect(existsSync(baseline)).toBe(false);
    runPublicApi(root, '--write');
    const initial = readFileSync(baseline, 'utf8');
    writeFileSync(source, readFileSync(source, 'utf8').replace("'closed'", "'dismissed'"));
    expect(runPublicApi(root, '--check')).toEqual([
        '- @ui/components/test Display output closed (done)',
        '+ @ui/components/test Display output dismissed (done)',
    ]);
    expect(readFileSync(baseline, 'utf8')).toBe(initial);
});

it('rejects a corrupt baseline instead of treating it as an empty snapshot', () => {
    const { root, baseline } = fixture();
    mkdirSync(join(root, 'tests/contracts'), { recursive: true });
    writeFileSync(baseline, JSON.stringify({ '@ui/components/test': [true] }));
    expect(() => runPublicApi(root, '--check')).toThrow(/@ui\/components\/test/);
});
