// @ts-check
import { execFileSync } from 'node:child_process';
import {
    copyFileSync,
    mkdirSync,
    mkdtempSync,
    readFileSync,
    realpathSync,
    rmSync,
    symlinkSync,
    writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, posix, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { gzipSync } from 'node:zlib';
import { serveBuild } from './verify-showcase-budgets.mjs';
import { verifyIntegrationStats } from './verify-integrations.mjs';
import { captureRegistrySnapshot, registryClosure } from './verify-consumers.mjs';

/**
 * @typedef {{ path: string, kind: string, external?: boolean }} ChunkImport
 * @typedef {{ entryPoint?: string, inputs: Record<string, { bytesInOutput: number }>, imports?: ChunkImport[] }} BuildChunk
 * @typedef {{ outputs: Record<string, BuildChunk> }} BuildStats
 * @typedef {{ item: string, symbols: string[], template: string, classes?: string, helper?: string }} Example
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
    ['text-input', 34000],

    ['combobox', 85000],
    ['date-picker', 105000],
    ['natural-date', 105000],
    ['button+select', 98000],
    ['select+date-picker', 134000],
]);

/**
 * Combine public entry points in a single Angular template. Actual builds count shared code once.
 * Initial and deferred budgets are independent. A lazy regression cannot hide behind a small shell.
 * @typedef {{parts: string[], template?: string, fields?: string[], initial: number, deferred: number}} Screen
 * @type {Map<string, Screen>}
 */
const screens = new Map([
    ['select', { parts: ['select'], initial: 64_000, deferred: 32_000 }],
    ['layout', { parts: ['layout'], initial: 6_000, deferred: 0 }],
    [
        'live-classes',
        {
            parts: ['button-classes'],
            template:
                '<button type="button" [class]="style(variants[index])" (click)="index = 1 - index">Toggle</button>',
            fields: [
                'index = 0;',
                'readonly variants = [{ variant: "default", className: "h-2 h-8" },' +
                    ' { variant: "outline", className: "h-3 h-12" }] as const;',
                'readonly style = buttonVariants;',
            ],
            initial: 18_000,
            deferred: 0,
        },
    ],
    [
        'preset-classes',
        {
            parts: ['button-classes'],
            template:
                '<button type="button" [class]="styles[index]" (click)="index = 1 - index">Toggle</button>',
            fields: [
                'index = 0;',
                'readonly styles = [buttonVariants({ variant: "default", className: "h-2 h-8" }),' +
                    ' buttonVariants({ variant: "outline", className: "h-3 h-12" })];',
            ],
            initial: 18_000,
            deferred: 0,
        },
    ],
    [
        'filter-bar',
        {
            parts: ['input', 'select', 'date-picker', 'button'],
            template:
                '<form role="search"><input uiInput name="query" aria-label="Search">' +
                '<ui-select name="state"><ui-select-trigger aria-label="Status"><ui-select-value /></ui-select-trigger>' +
                '<ui-select-content><ui-select-item value="open">Open</ui-select-item></ui-select-content></ui-select>' +
                '<ui-date-picker name="date" aria-label="Created" /><button type="submit" uiButton>Filter</button></form>',
            initial: 105_000,
            deferred: 60_000,
        },
    ],
    [
        'settings-form',
        {
            parts: ['input', 'switch', 'button'],
            template:
                '<form><label>Name<input uiInput name="name" required></label>' +
                '<ui-switch name="notify" aria-label="Notifications" />' +
                '<button uiButton type="reset">Reset</button><button uiButton type="submit">Save</button></form>',
            initial: 50_000,
            deferred: 0,
        },
    ],
    [
        'searchable-table',
        {
            parts: ['data-table'],
            template:
                '<ui-data-table [rows]="rows" [columns]="columns" [rowKey]="key" searchable />',
            fields: [
                'readonly rows = [{ id: 1, name: "Ada" }, { id: 2, name: "Anna" }];',
                'readonly key = (row: { id: number }): number => row.id;',
                'readonly columns = [{ id: "name", header: "Name", value: (row: { name: string }): string => row.name }];',
            ],
            initial: 50_000,
            deferred: 0,
        },
    ],
    [
        'contact-form',
        {
            parts: ['native-input', 'native-button'],
            template:
                '<form><label>Email<input type="email" name="email" required [attr.class]="nativeInputClasses"></label>' +
                '<button type="reset" [attr.class]="nativeButtonClasses">Reset</button>' +
                '<button type="submit" [attr.class]="nativeButtonClasses">Submit</button></form>',
            initial: 4_000,
            deferred: 0,
        },
    ],
]);
for (const [name, screen] of screens) limits.set(name, screen.initial);

/** @type {Map<string, Example>} */
const examples = new Map([
    ['layout', {
        item: 'layout',
        symbols: ['UiStackComponent', 'UiGridComponent', 'UiSurfaceComponent'],
        template: '<ui-stack><ui-grid><ui-surface>Activity</ui-surface>' +
            '<ui-surface>Reports</ui-surface></ui-grid></ui-stack>',
    }],
    ['button-classes', { item: 'button', symbols: [], helper: 'buttonVariants', template: '' }],
    ['switch', { item: 'switch', symbols: ['UiSwitchComponent'], template: '<ui-switch />' }],
    ['data-table', { item: 'data-table', symbols: ['UiDataTableComponent'], template: '' }],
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
 * Resolve both relative imports and paths already rooted at the output directory.
 * Use the same lookup when computing reachability and the first panel download.
 * @param {BuildStats} stats Validated Angular build statistics.
 * @param {string} importer Output containing the import.
 * @param {string} path Path recorded for the imported chunk.
 * @returns {string} Name of the chunk in the output map.
 */
function importedFile(stats, importer, path) {
    const relative = posix.join(posix.dirname(importer), path);
    return Object.hasOwn(stats.outputs, relative) ? relative : path;
}

/**
 * Follows imports once per output, including nested lazy edges only for a full reachability scan.
 * @param {BuildStats} stats Validated Angular build statistics.
 * @param {string} start Entry point file name.
 * @param {boolean} [includeLazy] Follow deferred imports as well as synchronous imports.
 * @returns {Set<string>} Reachable files including the entry point.
 */
function reachableFiles(stats, start, includeLazy = false) {
    const files = new Set();
    const pending = [start];
    while (pending.length) {
        const file = pending.pop();
        if (file === undefined || files.has(file)) continue;
        const output = stats.outputs[file];
        if (!output) throw new Error('Missing build module ' + file);
        files.add(file);
        for (const dependency of output.imports ?? []) {
            if (dependency.external || (!includeLazy && dependency.kind === 'dynamic-import')) continue;
            pending.push(importedFile(stats, file, dependency.path));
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
    const initial = reachableFiles(stats, main[0]);
    const reachable = reachableFiles(stats, main[0], true);
    for (const [file, output] of chunks) {
        if (output.entryPoint?.startsWith('angular:polyfills:')) {
            for (const part of reachableFiles(stats, file)) initial.add(part);
            for (const part of reachableFiles(stats, file, true)) reachable.add(part);
        }
    }
    /** @type {Map<string, number>} */
    const sizes = new Map();
    const result = {
        initialJs: 0, initialRequests: 0, styles: 0, lazyJs: 0, orphanLocaleJs: 0,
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
            // The builder can emit locale entry points after tree shaking removed the last
            // parser import. Keep these bytes under a separate limit. Unknown chunks and
            // any reachable dictionaries always count towards the deferred budget.
            const sources = Object.keys(output.inputs);
            if (
                !reachable.has(file) &&
                sources.length > 0 &&
                sources.every((source) => source.includes('chrono-node/dist/esm/'))
            ) {
                result.orphanLocaleJs += size;
            } else {
                result.lazyJs += size;
            }
        }
    }
    // Removing the optional parser can leave orphaned locale files. Count only resources reachable
    // from main.
    const directLazy = new Set();
    for (const file of initial) {
        for (const dependency of stats.outputs[file].imports ?? []) {
            if (!dependency.external && dependency.kind === 'dynamic-import') {
                directLazy.add(importedFile(stats, file, dependency.path));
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
        for (const dependency of reachableFiles(stats, file)) {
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
    const screen = screens.get(name);
    if (result.orphanLocaleJs > 31_000) {
        issues.push(name + ': orphan locale JS gzip ' + result.orphanLocaleJs + ' > 31000');
    }
    if (screen && delta + result.lazyJs + result.orphanLocaleJs > limit + screen.deferred) {
        issues.push(name + ': total emitted JavaScript exceeds the combined budget');
    }
    if (screen && result.lazyJs > screen.deferred) {
        issues.push(name + ': deferred JS gzip ' + result.lazyJs + ' > ' + screen.deferred);
    }
    if ((name === 'live-classes' || name === 'preset-classes') && !result.tailwindMergeBytes) {
        issues.push(name + ': missing conflict resolver for live caller classes');
    }
    if ((name.startsWith('native-') || name === 'contact-form') && result.tailwindMergeBytes) {
        issues.push(name + ': static classes include tailwind-merge');
    }
    if (name === 'natural-date' && Object.keys(result.dictionaries).length !== 6) {
        issues.push('Expected separate entry points for all six dictionaries.');
    }
    if (name.includes('date-picker') || name === 'natural-date' || name === 'filter-bar') {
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
 * @param {string} name Scenario, named screen or entry points joined by a plus sign.
 * @param {import('../packages/schema/src/index.js').IexUiRegistry} registry Source registry.
 */
function buildExample(directory, name, registry) {
    const screen = screens.get(name);
    const parts = screen?.parts ?? name.split('+');
    const selected =
        name === 'empty'
            ? []
            : parts.map((id) => {
                  const example = examples.get(id);
                  if (!example) throw new Error('Unknown example ' + id);
                  return example;
              });
    const imports = [];
    const files = new Set();
    for (const example of selected) {
        const names = example.helper ?? example.classes ?? example.symbols.join(', ');
        imports.push('import { ' + names + ' } from "@ui/components/' + example.item + '";');
        for (const entry of registryClosure(registry, example.item)) {
            for (const { path } of entry.files) {
                if (/\.(ts|html)$/.test(path)) files.add(path);
            }
        }
    }
    const classFields = [];
    for (const { classes } of selected) {
        if (!classes) continue;
        const field = screen ? classes : 'classes';
        classFields.push(' readonly ' + field + ' = ' + classes + '();');
    }
    if (name === 'natural-date')
        imports.push('import { parseNaturalDate } from "@ui/components/date-picker";');
    const template =
        screen?.template ??
        (selected.map((example) => example.template).join('') || '<div>Demo</div>');
    const source = [
        'import { Component } from "@angular/core";',
        'import { bootstrapApplication } from "@angular/platform-browser";',
        ...imports,
        '/** Confirms that the template uses the selected import. */',
        '@Component({ selector: "app-sample", imports: [' + selected.flatMap((example) => example.symbols).join(', ') +
            '], template: ' + JSON.stringify(template) + ' })',
        'class Sample {',
        ...classFields,
        ...(screen?.fields ?? []),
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
 * Exercise the compiled screen before the next build replaces it. The native form must work with
 * browser validation, reset and FormData. Both class profiles must reflect the latest binding.
 * @param {string} directory Isolated sample workspace.
 * @param {string} name Native contact form or one of the two button profiles.
 */
async function exerciseControl(directory, name) {
    const { chromium } = await import('@playwright/test');
    const browser = await chromium.launch();
    /** @type {string[]} */
    const errors = [];
    try {
        const page = await browser.newPage({ serviceWorkers: 'block' });
        page.setDefaultTimeout(5000);
        await serveBuild(page, realpathSync(join(directory, 'dist/browser')), '', errors);
        await page.goto('http://localhost/');
        if (name === 'contact-form') {
            const field = page.getByRole('textbox', { name: 'Email' });
            const submit = page.getByRole('button', { name: 'Submit' });
            await field.fill('user@example.com');
            await page.getByRole('button', { name: 'Reset' }).click();
            if ((await field.inputValue()) !== '') throw new Error('Native reset failed.');
            await page.evaluate(() => {
                document.querySelector('form')?.addEventListener('submit', (event) => {
                    event.preventDefault();
                    if (event.target instanceof HTMLFormElement) {
                        const email = new FormData(event.target).get('email');
                        event.target.dataset['submitted'] = String(email);
                    }
                });
            });
            await submit.click();
            if (await page.locator('[data-submitted]').count())
                throw new Error('Submitted an empty email.');
            await field.fill('user@example.com');
            await submit.click();
            await page.locator('form[data-submitted="user@example.com"]').waitFor();
        } else {
            const toggle = page.getByRole('button', { name: 'Toggle' });
            await toggle.and(page.locator('.h-8:not(.h-2)')).click();
            await toggle.and(page.locator('.h-12:not(.h-3)')).click();
            await toggle.and(page.locator('.h-8:not(.h-2)')).waitFor();
        }
        if (errors.length) throw new Error(errors.join('\n'));
    } finally {
        await browser.close();
    }
}

/**
 * Builds scenarios sequentially to avoid memory contention. Compare individual and combined
 * imports in the resulting report.
 * @param {string[]} args Optional --items list, --report path and --exercise-controls browser check.
 */
async function run(args) {
    const { values } = parseArgs({
        args,
        options: {
            items: { type: 'string' },
            report: { type: 'string' },
            'exercise-controls': { type: 'boolean' },
        },
    });
    const report = resolve(values.report ?? join(reportDirectory, 'import-budgets.json'));
    const controls = new Set(
        values['exercise-controls'] ? ['live-classes', 'preset-classes', 'contact-form'] : [],
    );
    const names = new Set(['empty', ...(values.items?.split(',') ?? limits.keys()), ...controls]);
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
            if (controls.has(name)) await exerciseControl(directory, name);
            if (name === 'empty') baseline = measurement.initialJs;
            const delta = measurement.initialJs - baseline;
            results.push({ name, delta, ...measurement });
            issues.push(...importBudgetIssues(name, measurement, baseline));
            console.log(name, 'JS gzip +' + delta, 'CSS gzip ' + measurement.styles, 'lazy gzip ' + measurement.lazyJs, 'orphan locales gzip ' + measurement.orphanLocaleJs);
        }
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
    mkdirSync(dirname(report), { recursive: true });
    writeFileSync(report, JSON.stringify({ results, issues }, null, 2) + '\n');
    if (issues.length) throw new Error(issues.join('\n'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    await run(process.argv.slice(2));
}
