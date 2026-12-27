import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import Ajv2020 from 'ajv/dist/2020.js';
import { describe, expect, it } from 'vitest';

import {
    validateIexUiConfig,
    validateIexUiRegistry,
} from './index';

const ajv = new Ajv2020({ allErrors: true, strict: true });
const configJsonSchema = JSON.parse(
    readFileSync(join(process.cwd(), 'registry/schema/iex-ui-config.schema.json'), 'utf8'),
) as object;
const registryJsonSchema = JSON.parse(
    readFileSync(join(process.cwd(), 'registry/schema/iex-registry.schema.json'), 'utf8'),
) as object;
const validateConfigJsonSchema = ajv.compile(configJsonSchema);
const validateRegistryJsonSchema = ajv.compile(registryJsonSchema);

function createValidConfig(): Record<string, unknown> {
    return {
        style: 'iex-default',
        framework: 'angular',
        typescript: true,
        tailwind: {
            css: 'src/tailwind.scss',
            cssVariables: true,
        },
        aliases: {
            ui: 'src/ui',
            components: 'src/ui/components',
            core: 'src/ui/core',
            utils: 'src/ui/utils',
            styles: 'src/ui/styles',
        },
        registries: {
            '@iex-ui': './registry/items/{name}.json',
        },
    };
}

/**
 * Builds a minimal one-component catalog. The npm package name is independent of the repository
 * URL.
 */
function createValidRegistry(): Record<string, unknown> {
    return {
        name: '@iexexchanger/iex-ui',
        homepage: 'https://github.com/iexexchanger/ui',
        version: '0.1.0',
        framework: 'angular',
        items: [
            {
                name: 'button',
                type: 'registry:ui',
                title: 'Button',
                description: 'Button primitive.',
                files: [
                    {
                        path: 'components/button/button.component.ts',
                        type: 'registry:ui',
                        target: 'components/button/button.component.ts',
                    },
                ],
                dependencies: ['@angular/core'],
                registryDependencies: ['utils'],
            },
        ],
    };
}

/**
 * Creates a standalone integration with a specified installation path.
 * @param target Target checked by both public validators.
 * @returns Minimal catalog independent of local build artifacts.
 */
function createIntegrationRegistry(target: string): Record<string, unknown> {
    return {
        ...createValidRegistry(),
        items: [{
            name: 'ui-sdk',
            type: 'registry:lib',
            title: 'UI SDK',
            description: 'Необязательный движок компонентов.',
            dependencies: [],
            registryDependencies: [],
            files: [{
                path: 'packages/ui/integrations/ui-sdk/index.ts',
                type: 'registry:lib',
                target,
            }],
        }],
    };
}

describe('iEX UI schema runtime validation', () => {
    it('validates a minimal Angular config', () => {
        const result = validateIexUiConfig(createValidConfig());

        expect(result.ok).toBe(true);
        expect(result.errors).toEqual([]);
    });

    it.each(['@ui', '@iexui', '@iex-ui', '@company/ui', 'design/system'])(
        'accepts the import prefix %s in both project schemas',
        (importPrefix) => {
            const config = { ...createValidConfig(), importPrefix };
            expect(validateIexUiConfig(config).errors).toEqual([]);
            expect(validateConfigJsonSchema(config)).toBe(true);
        },
    );

    it.each([
        '',
        ' ',
        '@',
        '@ui/',
        '/ui',
        './ui',
        '../ui',
        '@ui//lib',
        '@ui/../x',
        '@ui/*',
        '@ui\\lib',
        '@ui\n',
        'ui lib',
        'https://host',
        'x"y',
        1,
        false,
        null,
    ])('rejects an unsafe import prefix %j in both project schemas', (importPrefix) => {
        const config = { ...createValidConfig(), importPrefix };
        expect(validateIexUiConfig(config).errors).toEqual([
            expect.stringContaining('config.importPrefix'),
        ]);
        expect(validateConfigJsonSchema(config)).toBe(false);
    });

    it.each(['lucide', 'fontawesome', 'both', 'none'])(
        'accepts %s with optional natural date parsing in both schemas',
        (icons) => {
            const config = { ...createValidConfig(), icons, naturalDates: false };
            expect(validateIexUiConfig(config).ok).toBe(true);
            expect(validateConfigJsonSchema(config)).toBe(true);
        },
    );

    it.each([{ icons: 'other' }, { icons: null }, { naturalDates: 'false' }])(
        'rejects malformed installation options %j in both schemas',
        (options) => {
            const config = { ...createValidConfig(), ...options };
            expect(validateIexUiConfig(config).ok).toBe(false);
            expect(validateConfigJsonSchema(config)).toBe(false);
        },
    );

    it('rejects unsupported static themes and explains which CSS variables are required', () => {
        const config = createValidConfig();
        config['tailwind'] = { css: 'src/styles.scss', cssVariables: false };

        const result = validateIexUiConfig(config);

        expect(result.ok).toBe(false);
        expect(result.errors).toContain(
            'config.tailwind.cssVariables must be true: iEX UI requires semantic CSS variables; static themes are not supported.',
        );
        expect(validateConfigJsonSchema(config)).toBe(false);
    });

    it('returns all important config errors at once', () => {
        const result = validateIexUiConfig({
            style: '',
            framework: 'unknown',
            typescript: false,
            tailwind: {},
            aliases: {},
            registries: {
                'iex-ui': './registry/items/name.json',
            },
        });

        expect(result.ok).toBe(false);
        expect(result.errors).toEqual(
            expect.arrayContaining([
                'config.style must be a non-empty string',
                'config.framework must be "angular"',
                'config.typescript must be true',
                'config.tailwind.css must be a non-empty string',
                'config.registries key "iex-ui" must start with @',
                'config.registries.iex-ui must be a string with {name}',
            ]),
        );
    });

    it('validates a minimal registry catalog', () => {
        const result = validateIexUiRegistry(createValidRegistry());

        expect(result.ok).toBe(true);
        expect(result.errors).toEqual([]);
    });

    it.each(['integrations/ui-sdk/index.ts', 'integrations/another-engine/provider.ts'])(
        'accepts an independent engine with target %s at runtime and in JSON Schema',
        (target: string) => {
            const registry = createIntegrationRegistry(target);
            expect.soft(validateIexUiRegistry(registry).ok).toBe(true);
            expect.soft(validateRegistryJsonSchema(registry)).toBe(true);
        },
    );

    it.each([
        'integrations',
        'integrations/../package.json',
        'integrations/ui-sdk/../../package.json',
        'integrations/./ui-sdk/index.ts',
        'integrations//ui-sdk/index.ts',
        'integrations\\ui-sdk\\index.ts',
        'integrations/C:/index.ts',
        '/integrations/ui-sdk/index.ts',
    ])('rejects unsafe engine target %s', (target: string) => {
        const registry = createIntegrationRegistry(target);
        expect(validateIexUiRegistry(registry).ok).toBe(false);
        expect(validateRegistryJsonSchema(registry)).toBe(false);
    });

    it('rejects unsafe registry file paths and targets', () => {
        const result = validateIexUiRegistry({
            name: '@iexexchanger/iex-ui',
            homepage: 'https://github.com/iexexchanger/ui',
            version: '0.1.0',
            framework: 'angular',
            items: [
                {
                    name: 'unsafe',
                    type: 'registry:ui',
                    title: 'Unsafe',
                    description: 'Unsafe paths.',
                    files: [
                        {
                            path: '../secret.ts',
                            type: 'registry:ui',
                            target: 'components/../../package.json',
                        },
                        {
                            path: '/tmp/source.ts',
                            type: 'registry:ui',
                            target: 'pages/source.ts',
                        },
                        {
                            path: 'components\\button.ts',
                            type: 'registry:ui',
                            target: 'components/button.ts',
                        },
                        {
                            path: 'C:/secret.ts',
                            type: 'registry:ui',
                            target: 'components/secret.ts',
                        },
                    ],
                    dependencies: [],
                    registryDependencies: [],
                },
            ],
        });

        expect(result.ok).toBe(false);
        expect(result.errors).toEqual(
            expect.arrayContaining([
                'registry.items[0].files[0].path must not contain empty, "." or ".." segments',
                'registry.items[0].files[0].target must not contain empty, "." or ".." segments',
                'registry.items[0].files[1].path must be a portable relative path',
                'registry.items[0].files[1].target must start with one of: components, core, utils, styles, integrations',
                'registry.items[0].files[2].path must be a portable relative path',
                'registry.items[0].files[3].path must be a portable relative path',
            ]),
        );
    });

    it('keeps config runtime validation aligned with JSON Schema', () => {
        const valid = createValidConfig();
        const aliases = valid['aliases'] as Record<string, unknown>;
        const fixtures: unknown[] = [
            valid,
            { ...valid, unexpected: true },
            { ...valid, aliases: { ...aliases, ui: ' ' } },
            { ...valid, registries: { 'iex-ui': './items/{name}.json' } },
            { ...valid, registries: { '@iex-ui': './items/static.json' } },
            { ...valid, tailwind: { css: 'src/styles.scss', cssVariables: true, extra: true } },
            { ...valid, tailwind: { css: 'src/styles.scss', cssVariables: false } },
        ];

        for (const fixture of fixtures) {
            expect(
                validateIexUiConfig(fixture).ok,
                JSON.stringify(fixture),
            ).toBe(validateConfigJsonSchema(fixture));
        }
    });

    it('keeps registry runtime validation aligned with JSON Schema', () => {
        const valid = createValidRegistry();
        const [validItem] = valid['items'] as Array<Record<string, unknown>>;
        const [validFile] = validItem['files'] as Array<Record<string, unknown>>;
        const fixtures: unknown[] = [
            valid,
            { ...valid, unexpected: true },
            { ...valid, items: [{ ...validItem, title: ' ' }] },
            { ...valid, items: [{ ...validItem, dependencies: [''] }] },
            { ...valid, items: [{ ...validItem, meta: [] }] },
            { ...valid, items: [{ ...validItem, files: [{ ...validFile, target: 'components' }] }] },
            { ...valid, items: [{ ...validItem, files: [{ ...validFile, extra: true }] }] },
        ];

        for (const fixture of fixtures) {
            expect(
                validateIexUiRegistry(fixture).ok,
                JSON.stringify(fixture),
            ).toBe(validateRegistryJsonSchema(fixture));
        }
    });
});
