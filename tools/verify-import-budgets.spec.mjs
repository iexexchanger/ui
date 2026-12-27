// @ts-check
import { describe, expect, it } from 'vitest';
import { measureBrowserBuild, importBudgetIssues } from './verify-import-budgets.mjs';

/**
 * Model two paths to shared code in a production metafile. The lazy calendar reuses the shared
 * code and adds one module of its own.
 */
const stats = {
    outputs: {
        'main.js': {
            entryPoint: 'src/main.ts',
            inputs: {},
            imports: [
                { path: 'shared.js', kind: 'import-statement' },
                { path: 'trigger.js', kind: 'import-statement' },
                { path: 'calendar.js', kind: 'dynamic-import' },
            ],
        },
        'shared.js': {
            inputs: { 'node_modules/tailwind-merge/dist/index.js': { bytesInOutput: 12 } },
            imports: [],
        },
        'trigger.js': { inputs: {}, imports: [{ path: './shared.js', kind: 'import-statement' }] },
        'calendar.js': {
            entryPoint: 'packages/ui/components/calendar/calendar.component.ts',
            inputs: { 'packages/ui/components/calendar/calendar.component.ts': { bytesInOutput: 12 } },
            imports: [
                { path: 'shared.js', kind: 'import-statement' },
                { path: 'grid.js', kind: 'import-statement' },
            ],
        },
        'grid.js': { inputs: {}, imports: [] },
        'styles.css': { entryPoint: 'angular:styles/global:styles', inputs: {}, imports: [] },
        'calendar.component.css': { inputs: {}, imports: [] },
        'polyfills.js': { entryPoint: 'angular:polyfills:angular:polyfills', inputs: {}, imports: [] },
    },
};

describe('Consumer import budgets', () => {
    /**
     * A single copy button must work without the Font Awesome runtime even when the caller
     * supplies an icon definition.
     */
    it('limits the size added by Clipboard and excludes the icon renderer', () => {
        const result = measureBrowserBuild(stats, () => 10);
        expect(importBudgetIssues('clipboard', { ...result, initialJs: 25010 }, 10)).toEqual([]);
        const heavy = { ...result, initialJs: 25011, iconRendererBytes: 1 };
        const issues = importBudgetIssues('clipboard', heavy, 10);
        expect(issues.join(' ')).toContain('25001 > 25000');
        expect(issues.join(' ')).toMatch(/fontawesome/i);
    });

    it('checks Combobox size and excludes a separate icon renderer', () => {
        const result = measureBrowserBuild(stats, () => 10);
        expect(importBudgetIssues('combobox', result, 10)).toEqual([]);
        const heavy = { ...result, initialJs: 85011, iconRendererBytes: 1 };
        const issues = importBudgetIssues('combobox', heavy, 10);
        expect(issues.join(' ')).toContain('85001 > 85000');
        expect(issues.join(' ')).toMatch(/fontawesome/i);
    });

    it('counts shared JavaScript once and measures lazy panel loading separately from CSS', () => {
        const result = measureBrowserBuild(stats, () => 10);
        expect(result).toMatchObject({
            initialJs: 40,
            initialRequests: 4,
            styles: 10,
            lazyJs: 20,
            tailwindMergeBytes: 12,
            calendarBytes: 0,
            calendarLoad: 20,
        });
        expect(importBudgetIssues('date-picker', result, 10)).toEqual([]);
    });

    it('resolves root and file relative imports in nested output directories', () => {
        const outputs = {
            'browser/main.js': {
                entryPoint: 'src/main.ts',
                inputs: {},
                imports: [{ path: 'browser/calendar.js', kind: 'dynamic-import' }],
            },
            'browser/calendar.js': {
                entryPoint: 'src/calendar/calendar.component.ts',
                inputs: {},
                imports: [{ path: './grid.js', kind: 'import-statement' }],
            },
            'browser/grid.js': { inputs: {} },
        };
        expect(measureBrowserBuild({ outputs }, () => 10)).toMatchObject({
            initialJs: 10,
            lazyJs: 20,
            calendarLoad: 20,
        });
    });

    it('keeps orphaned locale chunks separate and follows nested imports once', () => {
        const locale = 'node_modules/chrono-node/dist/esm/locales/en/index.js';
        const outputs = {
            ...stats.outputs,
            'locale.js': {
                entryPoint: locale,
                inputs: { [locale]: { bytesInOutput: 5 } },
                imports: [{ path: './common.js', kind: 'import-statement' }],
            },
            'common.js': { inputs: { [locale]: { bytesInOutput: 5 } } },
        };
        const orphan = measureBrowserBuild({ outputs }, () => 10);
        expect(orphan).toMatchObject({ lazyJs: 20, orphanLocaleJs: 20 });
        expect(
            importBudgetIssues('filter-bar', { ...orphan, orphanLocaleJs: 31001 }, 0).join(' '),
        ).toMatch(/locale/i);
        expect(importBudgetIssues('filter-bar', { ...orphan, lazyJs: 60001 }, 0).join(' ')).toMatch(
            /deferred/i,
        );
        const nested = structuredClone(outputs);
        nested['calendar.js'].imports.push({ path: 'locale.js', kind: 'dynamic-import' });
        expect(measureBrowserBuild({ outputs: nested }, () => 10)).toMatchObject({
            lazyJs: 40,
            orphanLocaleJs: 0,
        });
        const unrelated = {
            ...outputs,
            'unknown.js': { inputs: { 'src/custom.ts': { bytesInOutput: 1 } } },
        };
        expect(measureBrowserBuild({ outputs: unrelated }, () => 10).lazyJs).toBe(30);
    });

    it('flags calendar code in the initial bundle even when the files are small', () => {
        const eager = structuredClone(stats);
        eager.outputs['main.js'].imports[2].kind = 'import-statement';
        const result = measureBrowserBuild(eager, () => 1);
        expect(importBudgetIssues('date-picker', result, 1).join(' ')).toMatch(/calendar/i);
    });

    it('rejects a missing chunk or a main entry with no size', () => {
        const broken = structuredClone(stats);
        broken.outputs['calendar.js'].imports[1].path = 'missing.js';
        expect(() => measureBrowserBuild(broken, () => 1)).toThrow(/missing.js/);
        expect(() => measureBrowserBuild(stats, () => 0)).toThrow(/main.js/);
    });

    it('measures the increase over an empty app and detects an unnecessary renderer', () => {
        const result = measureBrowserBuild(stats, () => 10);
        expect(importBudgetIssues('button', { ...result, initialJs: 40000 }, 31000)).toEqual([]);
        expect(importBudgetIssues('button', { ...result, initialJs: 60000 }, 31000)).toHaveLength(1);
        expect(importBudgetIssues('select', { ...result, iconRendererBytes: 1 }, 10).join(' ')).toMatch(/fontawesome/i);
        expect(importBudgetIssues('native-input', result, 10).join(' ')).toMatch(/tailwind-merge/);
    });
});

describe('Composed screen budgets', () => {
    it.each(['live-classes', 'preset-classes'])(
        'records a working conflict resolver and no deferred code for %s',
        (name) => {
            const result = measureBrowserBuild(stats, () => 10);
            expect(importBudgetIssues(name, { ...result, lazyJs: 0 }, 10)).toEqual([]);
            const broken = importBudgetIssues(name, { ...result, tailwindMergeBytes: 0 }, 10);
            expect(broken.join(' ')).toMatch(/conflict resolver/);
        },
    );

    it('guards the first Select panel separately from the closed control', () => {
        const result = measureBrowserBuild(stats, () => 10);
        expect(importBudgetIssues('select', { ...result, initialJs: 64011 }, 10).join(' ')).toMatch(
            /64001 > 64000/,
        );
        expect(importBudgetIssues('select', { ...result, lazyJs: 32001 }, 10).join(' ')).toMatch(
            /deferred/,
        );
    });

    it.each(['layout', 'filter-bar', 'settings-form', 'searchable-table', 'contact-form'])(
        'checks the initial and deferred screen cost for %s',
        (name) => {
            const normal = measureBrowserBuild(stats, () => 10);
            expect(
                importBudgetIssues(name, { ...normal, lazyJs: 0, tailwindMergeBytes: 0 }, 10),
            ).toEqual([]);
            const large = { ...normal, initialJs: 500_000, lazyJs: 500_000 };
            const issues = importBudgetIssues(name, large, 10);
            expect(issues.join(' ')).toMatch(/JS gzip 499990/);
            expect(issues.join(' ')).toMatch(/deferred JS gzip 500000/);
        },
    );
});
