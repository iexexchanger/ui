import { execFileSync } from 'node:child_process';
import {
    cpSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import type { UiRegistryCatalog, UiRegistryCatalogItem } from '../registry/registry.types';
import { loadRegistry, resolveRegistryItems } from '../packages/cli/src/registry';

/**
 * Builds a minimal checkout for the real catalog generator. Test imports intentionally differ from
 * runtime imports. Include the shared helper units to catch overlapping file ownership. Run the
 * generator in a child process inside a temporary directory to isolate the working tree.
 * @param parent Parent directory for the fixture.
 * @returns Prepared checkout path.
 */
function createRegistryFixture(parent: string = tmpdir()): string {
    const directory = mkdtempSync(join(parent, 'iex-registry-dependencies-'));
    for (const path of [
        'tools',
        'registry',
        'packages/ui/utils',
        'packages/ui/styles',
        'packages/ui/core/overlay',
        'packages/ui/core/theme',
        'packages/ui/core/viewport',
    ]) {
        mkdirSync(join(directory, path), { recursive: true });
    }
    symlinkSync(
        resolve(import.meta.dirname, '../node_modules'),
        join(directory, 'node_modules'),
        process.platform === 'win32' ? 'junction' : 'dir',
    );
    for (const name of ['build-registry.mjs', 'generation.mjs', 'source-files.mjs', 'component-api.mjs', 'source-import.mjs']) {
        cpSync(resolve(import.meta.dirname, name), join(directory, 'tools', name));
    }
    writeFileSync(
        join(directory, 'package.json'),
        JSON.stringify({
            name: 'registry-fixture',
            version: '1.0.0',
            type: 'module',
            peerDependencies: {
                '@angular/core': '^22.0.0',
                '@angular/cdk': '^22.0.0',
                '@angular/forms': '^22.0.0',
                '@ui-sdk/core': '0.1.0-beta.6',
                'chrono-node': '^2.10.1',
                '@lucide/icons': '1.90.0',
            },
        }),
    );

    // The fixture catalog supplies its own search terms.
    writeFileSync(
        join(directory, 'tools/catalog-metadata.mjs'),
        `/** Metadata for the synthetic catalog. */
        export function discoveryFor(name) {
            return { description: 'Example ' + name, aliases: [name], alternatives: [] };
        }`,
    );
    const sources: Readonly<Record<string, string>> = {
        'components/calendar/calendar.component.ts': 'export class Calendar {};',
        'components/calendar/calendar.utils.ts': 'export const weekdays = 7;',
        'components/calendar/index.ts': "export * from './public-api';",
        'components/calendar/public-api.ts': "export * from './calendar.component';",

        'components/input/input.directive.ts': 'export {};',
        'components/input/input.types.ts': 'export type InputSize = "default";',
        'components/input/input.variants.ts': 'export const inputVariants = true;',
        'components/input/LICENSE.upstream.md': 'MIT License',
        'components/button/button.component.ts': `
            // The docs still mention the old selector: 'ui-legacy-button'.
            import { Component as AngularComponent } from '@angular/core';
            @AngularComponent({ selector: 'button[data-mode="save,exit"], ui-button' })
            export class Button {}
        `,
        'components/button/node_modules/local-helper/index.ts': 'export const dependency = 1;',
        'components/button/dist/compiled.js': 'export const build = 1;',
        'core/viewport/index.ts': "export { watch } from './watch';",
        'core/viewport/watch.ts': "export { utility as watch } from '@ui/utils';",
        'core/behavior/index.ts': "export { scroll } from '../../utils/scroll-list-item';",
        'utils/index.ts': 'export const utility = true;',
        'utils/native-checked-state.ts': 'export {};',
        'utils/native-disabled.ts': 'export {};',
        'utils/native-form-name.ts': "export { NgControl } from '@angular/forms';",
        'utils/native-reset.ts': 'export {};',
        'utils/scroll-list-item.ts': 'export const scroll = true;',
        'utils/virtual-list.ts': 'export {};',
        'utils/virtual-order.ts': 'export {};',
        'utils/control-symbols.ts': 'export const LoaderCircle = {};',
        'utils/local-search.ts': 'export {};',
        'utils/local-search.worker.ts': "import './local-search';",
        'core/theme/index.ts': `export { theme } from './color-scheme.service';`,
        'core/theme/color-scheme.service.ts': `
            import { Injectable } from '@angular/core';
            export const theme = true;
        `,
        'core/theme/theme.spec.ts': `import { FormControl } from '@angular/forms';`,
        'components/theme-consumer/parts.ts': `
            @Directive({ selector: '[uiConsumerAction]' })
            export class ConsumerAction {}
        `,
        'components/theme-consumer/theme-consumer.component.ts': `
            /** @internal Excluded from the public entry points. */
            @Component({ selector: 'ui-private-consumer', template: '' })
            export class ConsumerView {}

            export { theme } from '@ui/core/theme';
            export type Theme = import('../../core/theme/color-scheme.service').Theme;
        `,
        'integrations/zeta-engine/index.ts': `export { provider } from '@ui/integrations/ui-sdk';`,
        'integrations/ui-sdk/index.ts': `export { provider } from './provider';`,
        'integrations/ui-sdk/provider.ts': `
            import { Injectable } from '@angular/core';
            import { createTypeahead } from '@ui-sdk/core/typeahead';
            import { utility } from '../../utils';
            export const provider = createTypeahead;
        `,
        'integrations/ui-sdk/provider.spec.ts': `import { FormControl } from '@angular/forms';`,
        'integrations/ui-sdk/README.md': '# Optional UI SDK integration',
        'integrations/alpha-engine/index.ts': `export { provider } from '../ui-sdk/provider';`,
        'components/integration-consumer/integration-consumer.component.ts': `
            export { provider } from '@ui/integrations/ui-sdk';
            export type Provider = import('../../integrations/ui-sdk/provider').Provider;
        `,
        'components/spinner/spinner.component.ts': `
            import { Component } from '@angular/core';
            import { LoaderCircle } from '@lucide/icons';
            import { utility } from '../../utils';
            @Component({ selector: 'ui-spinner', template: '' })
            export class SpinnerComponent {}
            export async function parseDate() { return import('chrono-node'); }
        `,
        'components/lazy/lazy.component.ts': `
            // import { FormControl } from '@angular/forms';
            // import { Button } from '../button/button.component';
            // ui-animate-fake $localize are documentation, not dependencies.
            const example = "import 'chrono-node'";
            export const loadSpinner = () => import('../spinner/spinner.component');
            export type InputSize = import('../input/input.types').InputSize;
            export type AngularType = import('@angular/core').Type<unknown>;
        `,
        'components/spinner/spinner.spec.ts': `
            import { UiButtonComponent } from '@ui/components/button';
            import { Overlay } from '@angular/cdk/overlay';
        `,
        'components/spinner/spinner.test.ts': `import { FormControl } from '@angular/forms';`,
        'components/spinner/__tests__/helper.ts': `import { UiButtonComponent } from '../button';`,
        'components/spinner/__tests__/helper.component.ts': `
            @Component({ selector: 'test-spinner-host', template: '' })
            class TestSpinnerHost {}
        `,
        'components/spinner/README.md': '# Spinner',
        'components/spinner/LICENSE.upstream.md': 'MIT License',
        'components/spinner/__snapshots__/spinner.snap': 'Test snapshot',
    };
    for (const [path, source] of Object.entries(sources)) {
        const target = join(directory, 'packages/ui', path);
        mkdirSync(dirname(target), { recursive: true });
        writeFileSync(target, source);
    }
    return directory;
}

/**
 * Require the expected item in the generated output. A missing item must never pass as an empty
 * dependency list.
 */
function readSpinnerItem(directory: string): UiRegistryCatalogItem {
    const catalog = JSON.parse(
        readFileSync(join(directory, 'registry/registry.json'), 'utf8'),
    ) as UiRegistryCatalog;
    const item = catalog.items.find((entry) => entry.name === 'spinner');
    if (!item) {
        throw new Error('The generator did not create the Spinner item.');
    }
    return item;
}

describe('Registry dependencies of installed code', () => {
    let directory: string;

    beforeAll(() => {
        directory = createRegistryFixture();
        execFileSync(process.execPath, [join(directory, 'tools/build-registry.mjs')], {
            encoding: 'utf8',
        });
    });

    afterAll(() => {
        rmSync(directory, { recursive: true, force: true });
    });

    it('indexes public directives in shared modules and skips internal views', () => {
        const registry = loadRegistry(directory);
        expect(registry.itemByName.get('theme-consumer')?.meta?.['selectors']).toEqual([
            '[uiConsumerAction]',
        ]);
    });

    it('installs transitive imports for a standalone base layer', () => {
        const registry = loadRegistry(directory);
        expect(resolveRegistryItems(registry, ['viewport']).map((item) => item.name)).toEqual([
            'utils',
            'viewport',
        ]);
    });

    it('installs a single behavior or editor without unrelated controls and preserves the barrels', () => {
        const root = createRegistryFixture();
        try {
            const sources: Readonly<Record<string, string>> = {
                'core/behavior/index.ts': "export * from './resource'; export * from './listbox';",
                'core/behavior/resource.ts': "import './errors';",
                'core/behavior/errors.ts': "export const code = 'retry';",
                'core/overlay/animation.ts': 'export const enabled = true;',
                'core/overlay/index.ts': "export * from './animation';",
                'core/behavior/performance.ts': "import '../overlay/animation';",
                'core/behavior/listbox.ts': "import '../../utils/scroll-list-item';",
                'integrations/form-editors/index.ts':
                    "export * from './select'; export * from './date';",
                'integrations/form-editors/select/index.ts':
                    "import '../../../core/behavior/errors';",
                'integrations/form-editors/select/lazy.ts':
                    "export const load = () => import('./index');",
                'integrations/form-editors/date/index.ts': "import '../../../components/calendar';",
            };
            for (const [path, source] of Object.entries(sources)) {
                const file = join(root, 'packages/ui', path);
                mkdirSync(dirname(file), { recursive: true });
                writeFileSync(file, source);
            }
            execFileSync(process.execPath, [join(root, 'tools/build-registry.mjs')]);
            const registry = loadRegistry(root);
            expect(
                resolveRegistryItems(registry, ['behavior-resources']).map((item) => item.name),
            ).toEqual(['behavior-errors', 'behavior-resources']);
            expect(
                resolveRegistryItems(registry, ['form-select-editor']).map((item) => item.name),
            ).toEqual(['behavior-errors', 'form-select-editor']);
            expect(
                resolveRegistryItems(registry, ['behavior-performance']).map((item) => item.name),
            ).toEqual(['overlay-motion', 'behavior-performance']);
            const owners = resolveRegistryItems(registry, [
                'behavior',
                'form-editors',
                'overlay',
                'behavior-performance',
            ]);
            expect(owners.map((item) => item.name)).toEqual(
                expect.arrayContaining([
                    'behavior-resources',
                    'behavior-listbox',
                    'utils-virtual-list',
                    'form-date-editor',
                    'form-select-editor',
                    'calendar',
                ]),
            );
            const targets = owners.flatMap((item) => item.files.map((file) => file.target));
            expect(targets).toContain('integrations/form-editors/select/lazy.ts');
            expect(new Set(targets).size).toBe(targets.length);
        } finally {
            rmSync(root, { recursive: true, force: true });
        }
    });

    it('keeps utility ownership unique and loads helper groups on demand', () => {
        const registry = loadRegistry(directory);
        const targets = registry.registry.items
            .flatMap((item) => item.files.map((file) => file.target))
            .filter((target) => target.startsWith('utils/'));
        expect(new Set(targets).size).toBe(targets.length);
        expect(registry.itemByName.get('behavior')?.registryDependencies).toEqual([
            'utils-virtual-list',
        ]);
        expect(registry.itemByName.get('utils-native-forms')?.dependencies).toEqual([
            '@angular/forms',
        ]);
        expect(registry.itemByName.get('utils')?.dependencies).toEqual([]);
        expect(registry.itemByName.get('local-search')?.files.map((file) => file.target)).toEqual([
            'utils/local-search.ts',
            'utils/local-search.worker.ts',
        ]);
    });

    it('excludes local builds and dependencies from copied component files', () => {
        const registry = loadRegistry(directory);
        const button = registry.itemByName.get('button');
        expect(button?.files.map((file) => file.target)).toEqual([
            'components/button/button.component.ts',
        ]);
    });

    it('indexes quoted Angular selectors from component metadata', () => {
        const registry = loadRegistry(directory);
        expect(registry.itemByName.get('button')?.meta?.['selectors']).toEqual([
            'button[data-mode="save,exit"]',
            'ui-button',
        ]);
    });

    it('determines file type independently of parent directory names in the checkout', () => {
        const outer = mkdtempSync(join(tmpdir(), 'iex-registry-location-'));
        try {
            const parent = join(outer, 'components');
            mkdirSync(parent);
            const checkout = createRegistryFixture(parent);
            execFileSync(process.execPath, [join(checkout, 'tools/build-registry.mjs')]);
            const registry = loadRegistry(checkout);
            expect(registry.itemByName.get('utils')?.files).toMatchObject([
                { target: 'utils/index.ts', type: 'registry:lib' },
            ]);
        } finally {
            rmSync(outer, { recursive: true, force: true });
        }
    });

    it('includes static and dynamic imports but skips test-only dependencies', () => {
        const item = readSpinnerItem(directory);
        expect(item.dependencies).toEqual([
            '@angular/core',
            '@lucide/icons',
            'chrono-node',
        ]);
        expect(item.registryDependencies).toEqual(['utils']);
    });

    it('finds dynamic and type imports in the AST and ignores comments and strings', () => {
        const catalog = JSON.parse(
            readFileSync(join(directory, 'registry/registry.json'), 'utf8'),
        ) as UiRegistryCatalog;
        const item = catalog.items.find((entry) => entry.name === 'lazy');
        expect(item?.registryDependencies).toEqual(['input-primitive', 'spinner']);
        expect(item?.dependencies).toEqual(['@angular/core']);
    });

    it('ships documentation and licenses without tests or snapshots', () => {
        const item = readSpinnerItem(directory);
        expect(item.meta?.['selectors']).toEqual(['ui-spinner']);
        expect(item.files.map((file) => file.path)).toEqual([
            'packages/ui/components/spinner/LICENSE.upstream.md',
            'packages/ui/components/spinner/README.md',
            'packages/ui/components/spinner/spinner.component.ts',
        ]);
    });

    it('ships types, variants, and the notice with the standalone input primitive', () => {
        const item = JSON.parse(
            readFileSync(join(directory, 'registry/items/input-primitive.json'), 'utf8'),
        ) as UiRegistryCatalogItem;
        expect(item.files.map((file) => file.path)).toEqual([
            'packages/ui/components/input/input.directive.ts',
            'packages/ui/components/input/input.types.ts',
            'packages/ui/components/input/input.variants.ts',
            'packages/ui/components/input/LICENSE.upstream.md',
        ]);
    });

    it('installs the theme without optional integrations', () => {
        const catalog = JSON.parse(
            readFileSync(join(directory, 'registry/registry.json'), 'utf8'),
        ) as UiRegistryCatalog;
        const item = catalog.items.find((entry) => entry.name === 'theme');
        expect(item?.meta).toEqual({
            rootAlias: '@ui/core/theme',
            layer: 'core',
            contentHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        });
        expect(item).toMatchObject({
            name: 'theme',
            type: 'registry:lib',
            dependencies: ['@angular/core'],
            registryDependencies: [],
        });
        expect(item?.files.map((file) => ({ path: file.path, target: file.target }))).toEqual([
            { path: 'packages/ui/core/theme/color-scheme.service.ts', target: 'core/theme/color-scheme.service.ts' },
            { path: 'packages/ui/core/theme/index.ts', target: 'core/theme/index.ts' },
        ]);
    });

    it('discovers optional integrations as separate items in a stable order', () => {
        const catalog = JSON.parse(
            readFileSync(join(directory, 'registry/registry.json'), 'utf8'),
        ) as UiRegistryCatalog;
        const integrations = catalog.items.filter((item) => item.meta?.['layer'] === 'integration');
        expect(integrations.map((item) => item.name)).toEqual(['alpha-engine', 'ui-sdk', 'zeta-engine']);
        const sdk = integrations.find((item) => item.name === 'ui-sdk');
        expect(sdk).toMatchObject({
            name: 'ui-sdk',
            type: 'registry:lib',
            dependencies: ['@angular/core', '@ui-sdk/core'],
            registryDependencies: ['utils'],
            meta: { rootAlias: '@ui/integrations/ui-sdk', framework: 'angular' },
        });
        expect(sdk?.files.map((file) => ({ path: file.path, target: file.target }))).toEqual([
            { path: 'packages/ui/integrations/ui-sdk/README.md', target: 'integrations/ui-sdk/README.md' },
            { path: 'packages/ui/integrations/ui-sdk/index.ts', target: 'integrations/ui-sdk/index.ts' },
            { path: 'packages/ui/integrations/ui-sdk/provider.ts', target: 'integrations/ui-sdk/provider.ts' },
        ]);
    });

    it('resolves aliases and relative imports without self-dependencies or the base bundle', () => {
        const catalog = JSON.parse(
            readFileSync(join(directory, 'registry/registry.json'), 'utf8'),
        ) as UiRegistryCatalog;
        for (const name of ['integration-consumer', 'alpha-engine', 'zeta-engine']) {
            const item = catalog.items.find((entry) => entry.name === name);
            expect(item?.registryDependencies, name).toEqual(['ui-sdk']);
            expect(item?.dependencies, name).toEqual([]);
        }
    });

    it('resolves theme aliases and relative imports without installing the base bundle', () => {
        const catalog = JSON.parse(
            readFileSync(join(directory, 'registry/registry.json'), 'utf8'),
        ) as UiRegistryCatalog;
        const consumer = catalog.items.find((entry) => entry.name === 'theme-consumer');
        expect(consumer?.registryDependencies).toEqual(['theme']);
        expect(consumer?.dependencies).toEqual([]);
    });

    it('keeps UI SDK optional for base layers and standard components', () => {
        const catalog = JSON.parse(
            readFileSync(join(directory, 'registry/registry.json'), 'utf8'),
        ) as UiRegistryCatalog;
        expect(catalog.items.some((entry) => entry.name === 'base')).toBe(false);
        for (const name of ['styles', 'utils', 'overlay', 'theme', 'viewport', 'spinner']) {
            const item = catalog.items.find((entry) => entry.name === name);
            expect(item, `Expected registry item ${name}`).toBeDefined();
            expect(item?.registryDependencies).not.toContain('ui-sdk');
            expect(item?.dependencies).not.toContain('@ui-sdk/core');
        }
    });

    it('excludes transitive SDK dependencies from standard base and component installs', () => {
        const registry = loadRegistry(directory);
        for (const name of ['styles', 'utils', 'overlay', 'theme', 'viewport', 'spinner']) {
            const items = resolveRegistryItems(registry, [name]);
            expect(items.map((item) => item.name)).not.toContain('ui-sdk');
            expect(items.flatMap((item) => item.dependencies)).not.toContain('@ui-sdk/core');
        }
        const themeItems = resolveRegistryItems(registry, ['theme']);
        expect(themeItems.map((item) => item.name)).toEqual(['theme']);
        expect(themeItems.flatMap((item) => item.dependencies)).not.toContain('@ui-sdk/core');
    });

    it.each(['@ui/integrations/ui-sdk', '../../integrations/ui-sdk'])(
        'rejects a reverse dependency from the theme base layer to an integration via %s',
        (specifier: string) => {
            const invalidDirectory = createRegistryFixture();
            try {
                writeFileSync(
                    join(invalidDirectory, 'packages/ui/core/theme/index.ts'),
                    `export { provider } from '${specifier}';`,
                );
                expect(() => execFileSync(
                    process.execPath,
                    [join(invalidDirectory, 'tools/build-registry.mjs')],
                    { encoding: 'utf8', stdio: 'pipe' },
                )).toThrow('Base layer theme must not depend on optional integration ui-sdk.');
            } finally {
                rmSync(invalidDirectory, { recursive: true, force: true });
            }
        },
    );

    it('refuses to publish icons with no replacement in package-free installations', () => {
        const invalidDirectory = createRegistryFixture();
        try {
            writeFileSync(
                join(invalidDirectory, 'packages/ui/utils/control-symbols.ts'),
                'export const OtherSymbol = {};',
            );
            expect(() =>
                execFileSync(
                    process.execPath,
                    [join(invalidDirectory, 'tools/build-registry.mjs')],
                    {
                        encoding: 'utf8',
                        stdio: 'pipe',
                    },
                ),
            ).toThrow('Missing control symbol LoaderCircle');
        } finally {
            rmSync(invalidDirectory, { recursive: true, force: true });
        }
    });

    it('accepts a catalog without optional integrations', () => {
        const minimalDirectory = createRegistryFixture();
        try {
            rmSync(join(minimalDirectory, 'packages/ui/integrations'), { recursive: true });
            rmSync(join(minimalDirectory, 'packages/ui/components/integration-consumer'), { recursive: true });
            execFileSync(process.execPath, [join(minimalDirectory, 'tools/build-registry.mjs')], {
                encoding: 'utf8',
            });
            const catalog = JSON.parse(
                readFileSync(join(minimalDirectory, 'registry/registry.json'), 'utf8'),
            ) as UiRegistryCatalog;
            expect(catalog.items.some((item) => item.name === 'theme')).toBe(true);
            expect(catalog.items.filter((item) => item.meta?.['layer'] === 'integration')).toEqual([]);
        } finally {
            rmSync(minimalDirectory, { recursive: true, force: true });
        }
    });

    it('verifies deterministic output without rewriting files', () => {
        const before = readFileSync(join(directory, 'registry/registry.json'), 'utf8');
        execFileSync(process.execPath, [join(directory, 'tools/build-registry.mjs'), '--check'], {
            encoding: 'utf8',
        });
        expect(readFileSync(join(directory, 'registry/registry.json'), 'utf8')).toBe(before);
    });
});
