// @ts-check
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { verifyIntegrationStats } from './verify-integrations.mjs';
import { captureRegistrySnapshot, registryClosure } from './verify-consumers.mjs';

/**
 * @typedef {{ path: string, kind: string, external?: boolean }} ChunkImport
 * @typedef {{ entryPoint?: string, inputs: Record<string, { bytesInOutput: number }>, imports?: ChunkImport[] }} BuildChunk
 * @typedef {{ outputs: Record<string, BuildChunk> }} BuildStats
 * @typedef {{ item: string, symbols: string[], template: string, classes?: string }} Example
 * @typedef {ReturnType<typeof measureBrowserBuild>} Measurements
 */

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const reportDirectory = join(root, 'dist/verification');

/**
 * Maximum additional size over an empty Angular app, in bytes after level-nine gzip compression.
 */
const limits = new Map([
    ['empty', 0],
    ['button', 18000],
    ['input', 15500],
    ['clipboard', 25000],
    ['native-button', 3000],
    ['native-input', 2400],
    ['native-button-binding', 3600],
    ['native-input-binding', 3100],
    ['text-input', 42000],
    ['select', 95000],
    ['combobox', 85000],
    ['date-picker', 105000],
    ['natural-date', 105000],
    ['button+select', 98000],
    ['select+date-picker', 134000],
]);

/** @type {Map<string, Example>} */
const examples = new Map([
    ['button', {
        item: 'button',
        symbols: ['UiButtonComponent'],
        template: '<button uiButton>Demo</button>',
    }],
    ['input', {
        item: 'input',
        symbols: ['UiInputDirective'],
        template: '<input uiInput aria-label="Demo">',
    }],
    ['clipboard', {
        item: 'clipboard',
        symbols: ['UiClipboardComponent'],
        template: '<ui-clipboard value="Demo" />',
    }],
    ['native-button', {
        item: 'button',
        symbols: [],
        classes: 'nativeButtonClasses',
        template: '<button type="button" [attr.class]="classes">Demo</button>',
    }],
    ['native-input', {
        item: 'input',
        symbols: [],
        classes: 'nativeInputClasses',
        template: '<input [attr.class]="classes" aria-label="Demo">',
    }],
    ['native-button-binding', {
        item: 'button',
        symbols: [],
        classes: 'nativeButtonClasses',
        template: '<button type="button" [class]="classes">Demo</button>',
    }],
    ['native-input-binding', {
        item: 'input',
        symbols: [],
        classes: 'nativeInputClasses',
        template: '<input [class]="classes" aria-label="Demo">',
    }],
    ['text-input', {
        item: 'input',
        symbols: ['UiTextInputComponent'],
        template: '<ui-text-input clearable value="Demo" aria-label="Demo" />',
    }],
    ['select', {
        item: 'select',
        symbols: ['UiSelectComponent', 'UiSelectTriggerComponent', 'UiSelectValueComponent',
            'UiSelectContentComponent', 'UiSelectItemComponent'],
        template: '<ui-select><ui-select-trigger aria-label="Test"><ui-select-value /></ui-select-trigger>' +
            '<ui-select-content><ui-select-item value="1">One</ui-select-item>' +
            '<ui-select-item value="2">Two</ui-select-item></ui-select-content></ui-select>',
    }],
    ['combobox', {
        item: 'combobox',
        symbols: [
            'UiComboboxComponent',
            'UiComboboxInputComponent',
            'UiComboboxContentComponent',
            'UiComboboxListComponent',
            'UiComboboxItemComponent',
        ],
        template: '<ui-combobox><ui-combobox-input aria-label="Test" />' +
            '<ui-combobox-content><ui-combobox-list>' +
            '<ui-combobox-item value="1">One</ui-combobox-item>' +
            '<ui-combobox-item value="2">Two</ui-combobox-item>' +
            '</ui-combobox-list></ui-combobox-content></ui-combobox>',
    }],
    ['natural-date', {
        item: 'date-picker',
        symbols: ['UiDatePickerComponent'],
        template: '<ui-date-picker editable [parser]="parser" aria-label="Demo" />',
    }],
    ['date-picker', {
        item: 'date-picker',
        symbols: ['UiDatePickerComponent'],
        template: '<ui-date-picker aria-label="Demo" />',
    }],
]);

/**
 * Follows static dependencies from an entry point, counting each shared resource only on first
 * load.
 * @param {BuildStats} stats Validated Angular build statistics.
 * @param {string} start Entry point file name.
 * @returns {Set<string>} All statically reachable files, including the entry point.
 */
function staticFiles(stats, start) {
    const files = new Set();
    const pending = [start];
    while (pending.length) {
        const file = pending.pop();
        if (file === undefined || files.has(file)) continue;
        const output = stats.outputs[file];
        if (!output) throw new Error('Missing build module ' + file);
        files.add(file);
        for (const dependency of output.imports ?? []) {
            if (dependency.external || dependency.kind === 'dynamic-import') continue;
            const fromFile = posix.join(posix.dirname(file), dependency.path);
            pending.push(Object.hasOwn(stats.outputs, fromFile) ? fromFile : dependency.path);
        }
    }
    return files;
}

/**
 * Measures individually gzipped assets and each library's uncompressed contribution independently
 * of chunk hashes and CLI language.
 * @param {BuildStats} stats Contents of browser-stats.json.
 * @param {(file: string) => number} gzipSize Resource size after level-nine gzip compression.
 */
export function measureBrowserBuild(stats, gzipSize) {
    verifyIntegrationStats(stats);
    const chunks = Object.entries(stats.outputs);
    const main = chunks.find(([, value]) => /(^|\/)main\.ts$/.test(value.entryPoint ?? ''));
    if (!main) throw new Error('The build has no main.ts entry point.');
    const initial = staticFiles(stats, main[0]);
    for (const [file, output] of chunks) {
        if (output.entryPoint?.startsWith('angular:polyfills:')) {
            for (const part of staticFiles(stats, file)) initial.add(part);
        }
    }
    /** @type {Map<string, number>} */
    const sizes = new Map();
    const result = {
        initialJs: 0, initialRequests: 0, styles: 0, lazyJs: 0,
        calendarBytes: 0, calendarLoad: 0, iconRendererBytes: 0, tailwindMergeBytes: 0,
        /** @type {Record<string, number>} */
        dictionaries: {},
    };
    for (const [file, output] of chunks) {
        // Angular includes component CSS in the statistics even when it is embedded in JavaScript.
        // Skip those entries to avoid counting them twice.
        const stylesheet = file.endsWith('.css') && output.entryPoint?.startsWith('angular:styles/global:');
        if (!file.endsWith('.js') && !stylesheet) continue;
        const size = gzipSize(file);
        if (!Number.isSafeInteger(size) || size <= 0) throw new Error('Invalid size for ' + file);
        sizes.set(file, size);
        if (file.endsWith('.css')) {
            result.styles += size;
        } else if (initial.has(file)) {
            result.initialJs += size;
            result.initialRequests++;
            for (const [source, { bytesInOutput }] of Object.entries(output.inputs)) {
                if (source.includes('fontawesome-svg-core/')) result.iconRendererBytes += bytesInOutput;
                if (source.includes('tailwind-merge/')) result.tailwindMergeBytes += bytesInOutput;
                if (source.endsWith('/calendar/calendar.component.ts')) result.calendarBytes += bytesInOutput;
            }
        } else {
            result.lazyJs += size;
        }
    }
    // Removing the optional parser can leave orphaned locale files. Count only resources reachable
    // from main.
    const directLazy = new Set();
    for (const file of initial) {
        for (const dependency of stats.outputs[file].imports ?? []) {
            if (!dependency.external && dependency.kind === 'dynamic-import') {
                directLazy.add(posix.join(posix.dirname(file), dependency.path));
            }
        }
    }
    const opening = new Set();
    let hasCalendar = false;
    for (const file of directLazy) {
        const output = stats.outputs[file];
        if (!output) throw new Error('Missing build module ' + file);
        if (initial.has(file) || !output.entryPoint) continue;
        const calendar = output.entryPoint.endsWith('/calendar/calendar.component.ts');
        const language = output.entryPoint.match(/chrono-node\/dist\/esm\/locales\/(\w+)\/index\.js$/)?.[1];
        if (calendar) hasCalendar = true;
        let extra = 0;
        for (const dependency of staticFiles(stats, file)) {
            if (initial.has(dependency)) continue;
            if (!language) opening.add(dependency);
            extra += sizes.get(dependency) ?? 0;
        }
        if (language) result.dictionaries[language] = extra;
    }
    if (hasCalendar) {
        for (const file of opening) result.calendarLoad += sizes.get(file) ?? 0;
    }
    return result;
}

/**
 * Checks absolute import budgets separately from architectural constraints.
 * @param {string} name Minimal Angular consumer scenario.
 * @param {Measurements} result Actual build measurements.
 * @param {number} baseline Gzipped size of the empty app in bytes.
 * @returns {string[]} All violations, including unwanted dependencies.
 */
export function importBudgetIssues(name, result, baseline) {
    const limit = limits.get(name);
    if (limit === undefined) throw new Error('Unknown scenario ' + name);
    const issues = [];
    const delta = result.initialJs - baseline;
    if (delta > limit) issues.push(name + ': JS gzip ' + delta + ' > ' + limit);
    if (result.styles > 20000) issues.push(name + ': CSS gzip ' + result.styles + ' > 20000');
    if (result.iconRendererBytes) issues.push(name + ': initial JavaScript includes fontawesome-svg-core');
    if (name.startsWith('native-') && result.tailwindMergeBytes) {
        issues.push(name + ': static classes include tailwind-merge');
    }
    if (name === 'natural-date' && Object.keys(result.dictionaries).length !== 6) {
        issues.push('Expected separate entry points for all six dictionaries.');
    }
    if (name.includes('date-picker') || name === 'natural-date') {
        if (result.calendarBytes || !result.calendarLoad) issues.push(name + ': the calendar is not lazy-loaded');
        if (result.calendarLoad > 65000) issues.push(name + ': calendar gzip > 65000');
        for (const [lang, size] of Object.entries(result.dictionaries)) {
            if (size > 24000) issues.push(name + ': dictionary ' + lang + ' gzip > 24000');
        }
    }
    return issues;
}

/**
 * Builds an isolated project against the installed lockfile. A symlink confined to the temporary
 * project leaves dependencies unchanged.
 * @param {string} directory Temporary working directory.
 */
function prepareProject(directory) {
    symlinkSync(join(root, 'node_modules'), join(directory, 'node_modules'), 'junction');
    copyFileSync(join(root, 'packages/ui/styles/foundation.css'), join(directory, 'foundation.css'));
    writeFileSync(join(directory, '.postcssrc.json'), JSON.stringify({ plugins: { '@tailwindcss/postcss': {} } }));
    writeFileSync(join(directory, 'styles.css'), [
        '@import "tailwindcss" source(none);',
        '@import "./foundation.css";',
        '@source "./templates.html";',
    ].join('\n'));
    writeFileSync(join(directory, 'index.html'),
        '<!doctype html><html><head><base href="/"></head><body><app-sample></app-sample></body></html>');
    writeFileSync(join(directory, 'tsconfig.json'), JSON.stringify({
        extends: join(root, 'tsconfig.json'),
        compilerOptions: {
            rootDir: resolve(root, '/'), outDir: './out-tsc',
            types: ['@angular/localize', 'node'],
            paths: { '@ui/*': [join(root, 'packages/ui/*')] },
        },
        files: ['main.ts'],
        include: [],
    }));
    writeFileSync(join(directory, 'angular.json'), JSON.stringify({
        version: 1, cli: { analytics: false, cache: { enabled: false } },
        projects: {
            sample: {
                projectType: 'application', root: '', sourceRoot: '',
                architect: {
                    build: {
                        builder: '@angular/build:application',
                        options: {
                            index: 'index.html', browser: 'main.ts', tsConfig: 'tsconfig.json',
                            styles: ['styles.css'], outputPath: 'dist', statsJson: true,
                            polyfills: ['@angular/localize/init'],
                            optimization: true, sourceMap: false, outputHashing: 'all',
                        },
                    },
                },
            },
        },
    }));
}

/**
 * Creates a consumer template with named imports. Limit CSS scanning to the registry sources
 * shipped with this composition.
 * @param {string} directory Temporary Angular app directory.
 * @param {string} name Scenario name or two names joined by a plus sign.
 * @param {import('../packages/schema/src/index.js').IexUiRegistry} registry Source registry.
 */
function buildExample(directory, name, registry) {
    const selected = name === 'empty' ? [] : name.split('+').map((id) => {
        const example = examples.get(id);
        if (!example) throw new Error('Unknown example ' + id);
        return example;
    });
    const imports = [];
    const files = new Set();
    for (const example of selected) {
        const names = example.classes ?? example.symbols.join(', ');
        imports.push('import { ' + names + ' } from "@ui/components/' + example.item + '";');
        for (const entry of registryClosure(registry, example.item)) {
            for (const { path } of entry.files) {
                if (/\.(ts|html)$/.test(path)) files.add(path);
            }
        }
    }
    const classes = selected.find((example) => example.classes)?.classes;
    if (name === 'natural-date') imports.push('import { parseNaturalDate } from "@ui/components/date-picker";');
    const template = selected.map((example) => example.template).join('') || '<div>Demo</div>';
    const source = [
        'import { Component } from "@angular/core";',
        'import { bootstrapApplication } from "@angular/platform-browser";',
        ...imports,
        '/** Confirms that the template uses the selected import. */',
        '@Component({ selector: "app-sample", imports: [' + selected.flatMap((example) => example.symbols).join(', ') +
            '], template: ' + JSON.stringify(template) + ' })',
        'class Sample {',
        classes ? ' readonly classes = ' + classes + '();' : '',
        name === 'natural-date' ? ' readonly parser = parseNaturalDate;' : '',
        '}',
        'void bootstrapApplication(Sample);',
    ];
    writeFileSync(join(directory, 'main.ts'), source.join('\n'));
    const templates = [...files].map((file) => readFileSync(join(root, file), 'utf8'));
    writeFileSync(join(directory, 'templates.html'), [template, ...templates].join('\n'));
    execFileSync(process.execPath, [
        join(root, 'node_modules/@angular/cli/bin/ng.js'), 'build', 'sample', '--progress=false',
    ], {
        cwd: directory,
        stdio: ['ignore', 'ignore', 'inherit'],
        env: { ...process.env, NG_BUILD_MAX_WORKERS: '1' },
    });
    const stats = JSON.parse(readFileSync(join(directory, 'dist/browser-stats.json'), 'utf8'));
    return measureBrowserBuild(stats, (file) =>
        gzipSync(readFileSync(join(directory, 'dist/browser', file)), { level: 9 }).length);
}

/**
 * Builds scenarios sequentially to avoid memory contention. Compare individual and combined
 * imports in the resulting report.
 * @param {string[]} args Optional scenario list after --items.
 */
function run(args) {
    const { values } = parseArgs({ args, options: { items: { type: 'string' } } });
    const names = new Set(['empty', ...(values.items?.split(',') ?? limits.keys())]);
    for (const name of names) {
        if (!limits.has(name)) throw new Error('Unknown scenario ' + name);
    }
    const { registry } = captureRegistrySnapshot(join(root, 'registry/registry.json'));
    const directory = mkdtempSync(join(tmpdir(), 'iex-import-budgets-'));
    const results = [];
    const issues = [];
    let baseline = 0;
    try {
        prepareProject(directory);
        for (const name of names) {
            const measurement = buildExample(directory, name, registry);
            if (name === 'empty') baseline = measurement.initialJs;
            const delta = measurement.initialJs - baseline;
            results.push({ name, delta, ...measurement });
            issues.push(...importBudgetIssues(name, measurement, baseline));
            console.log(name, 'JS gzip +' + delta, 'CSS gzip ' + measurement.styles, 'lazy gzip ' + measurement.lazyJs);
        }
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
    mkdirSync(reportDirectory, { recursive: true });
    writeFileSync(join(reportDirectory, 'import-budgets.json'), JSON.stringify({ results, issues }, null, 2) + '\n');
    if (issues.length) throw new Error(issues.join('\n'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    run(process.argv.slice(2));
}
