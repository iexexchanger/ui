// @ts-check
import { describe, expect, it, vi } from 'vitest';
import { checkChangelog, reviewChangelog } from './check-changelog.mjs';

const names = new Set(['data-table']);
const change = {
    id: 'table-focus',
    date: '2024-02-29',
    status: 'unreleased',
    category: 'fix',
    title: 'Keyboard focus',
    description: 'The active header remains visible.',
    details: ['Move between headers with Tab.'],
    components: ['data-table'],
    links: [{ title: 'Example', path: '/components/data-table?demo=rtl#preview' }],
};

/**
 * Keep fixtures independent of today's date, the gallery, and Git history. Errors must point to
 * the offending field.
 */
describe('Changelog validation', () => {
    it('orders entries within each status and permits equal dates and changes without components', () => {
        const guide = {
            ...change,
            id: 'guide',
            status: 'published',
            date: '2025-01-10',
            category: 'feature',
            components: [],
            links: [{ title: 'CLI', path: '/docs/cli' }],
            details: [],
        };
        expect(() =>
            checkChangelog(
                [
                    change,
                    guide,
                    { ...guide, id: 'cli', category: 'improvement', links: [] },
                    { ...change, id: 'api', category: 'breaking', migration: 'Use the new input.' },
                ],
                names,
            ),
        ).not.toThrow();
    });

    it.each([
        ['id', 'Not a slug'],
        ['id', 'two--words'],
        ['status', 'archived'],
        ['category', 'news'],
        ['date', '2024-2-04'],
        ['date', '2023-02-29'],
        ['date', '2024-04-31'],
        ['date', '2024-13-01'],
        ['title', '  '],
        ['description', null],
        ['details', 'No list'],
        ['details', ['']],
        ['details', ['One', 'One']],
        ['components', undefined],
        ['components', ['data-table', 'data-table']],
        ['components', ['not-in-registry']],
        ['links', {}],
        ['links', [null]],
        ['links', [{ title: ' ', path: '/create' }]],
        ['links', [{ title: 'Open' }]],
        ['links', [{ title: 'URL', path: 'https://example.org/' }]],
        ['links', [{ title: 'URL', path: '//example.org/' }]],
        ['links', [{ title: 'URL', path: '/\\example.org/' }]],
        ['links', [{ title: 'Missing', path: '/components/unknown#examples' }]],
        ['links', [...change.links, ...change.links]],
        ['migration', ''],
    ])('identifies field %s in the error for %j', (field, value) => {
        expect(() => checkChangelog([{ ...change, [String(field)]: value }], names)).toThrow(
            `CHANGELOG[0].${field}`,
        );
    });

    it.each([
        '/docs/missing-guide',
        '/components/data-table/extra',
        '/components/data-table/../data-table',
        '/reference/not-in-registry',
        '/missing-page',
        '/create?q=%ZZ',
        '/typeset#%ff',
    ])('rejects an unresolved route or invalid URL encoding in %s', (path) => {
        const entry = { ...change, links: [{ title: 'Open', path }] };
        expect(() => checkChangelog([entry], names)).toThrow('CHANGELOG[0].links[0].path');
    });

    it.each([
        ['/components/data-table', '/components/data-table/'],
        ['/components/data-table', '/reference/data-table'],
        ['/docs', '/docs/introduction'],
        ['/components/data-table#examples', '/components/data-table#%65xamples'],
        ['/typeset?body=serif&scale=15', '/typeset?scale=15&body=serif'],
        ['/docs/cli', '/docs/cli?#'],
    ])('rejects duplicate destinations %s and %s', (first, second) => {
        const entry = {
            ...change,
            links: [
                { title: 'Open', path: first },
                { title: 'Again', path: second },
            ],
        };
        expect(() => checkChangelog([entry], names)).toThrow('CHANGELOG[0].links[1].path');
    });

    it('distinguishes sections of a single example and supports all public link types', () => {
        const links = [
            '/',
            '/components',
            '/components/data-table#preview',
            '/components/data-table#examples',
            '/reference/data-table',
            '/docs',
            '/docs/theming',
            '/data-display',
            '/create',
            '/typeset?body=serif',
            '/typeset?body=system',
            '/examples',
        ].map((path) => ({ title: 'Open', path }));
        expect(() => checkChangelog([{ ...change, links }], names)).not.toThrow();
    });

    it('rejects malformed lists and entries', () => {
        expect(() => checkChangelog({}, names)).toThrow('CHANGELOG');
        expect(() => checkChangelog([null], names)).toThrow('CHANGELOG[0]');
    });

    it('detects duplicate IDs across statuses', () => {
        expect(() => checkChangelog([change, { ...change, status: 'published' }], names)).toThrow(
            'CHANGELOG[1].id',
        );
    });

    it('checks chronological order within each status even when other statuses intervene', () => {
        expect(() =>
            checkChangelog(
                [
                    change,
                    { ...change, id: 'second', status: 'published' },
                    { ...change, id: 'latest', date: '2024-03-01' },
                ],
                names,
            ),
        ).toThrow('CHANGELOG[2].date');
    });

    it('requires nonempty migration instructions for breaking changes', () => {
        expect(() => checkChangelog([{ ...change, category: 'breaking' }], names)).toThrow(
            'CHANGELOG[0].migration',
        );
    });
});

/**
 * Stub only Git reads so tests also work in a source archive. Compare file contents with the
 * project's actual formatter.
 */
describe('Manual changelog review', () => {
    it('groups source changes against the selected revision, including deleted and new files', async () => {
        const removed = 'packages/ui/components/button/button.ts';
        const added = 'packages/cli/src/install component.ts';
        const catalog = 'apps/app/src/app/demo/catalog.ts';
        const page = 'apps/app/src/app/demo/create/create.component.html';
        const git = vi
            .fn()
            .mockReturnValueOnce('tree-id\n')
            .mockReturnValueOnce(['D', removed, 'A', catalog, ''].join('\0'))
            .mockReturnValueOnce([added, page, ''].join('\0'));
        const result = await reviewChangelog('v1', git);
        expect(git).toHaveBeenCalledWith('rev-parse', '--verify', '--end-of-options', 'v1^{tree}');
        expect(git.mock.calls).toContainEqual(expect.arrayContaining(['diff', 'tree-id', '--']));
        expect(git).toHaveBeenCalledWith('ls-files', '--others', '--exclude-standard', '-z');
        expect(Object.fromEntries(result)).toEqual({
            'Component button': [removed],
            Catalog: [catalog],
            Showcase: [page],
            CLI: [added],
        });
    });

    it('includes changes to the API and keyboard reference sources', async () => {
        const files = [
            'tools/component-api.mjs',
            'tools/component-keyboard.mjs',
            'tools/demo-documentation.mjs',
        ];
        const git = vi
            .fn()
            .mockReturnValueOnce('tree')
            .mockReturnValueOnce(files.flatMap((file) => ['A', file]).join('\0') + '\0')
            .mockReturnValueOnce('');
        expect((await reviewChangelog('HEAD', git)).get('Catalog')).toEqual(files);
    });

    it('excludes tests, generated files, the changelog, and internal checks', async () => {
        const files = [
            'packages/ui/components/chart/chart.spec.ts',
            'packages/ui/styles/foundation.css',
            'apps/app/src/app/installation.generated.ts',
            'apps/app/src/app/demo/changelog/entries.ts',
            'apps/app/public/reference/button.json',
            'packages/cli/src/core.test.ts',
            'tools/check-changelog.mjs',
            'registry/components.json',
            'registry/items/button.json',
        ];
        const git = vi
            .fn()
            .mockReturnValueOnce('head')
            .mockReturnValueOnce('')
            .mockReturnValueOnce(files.join('\0'));
        expect((await reviewChangelog(undefined, git)).size).toBe(0);
        expect(git).toHaveBeenCalledWith(
            'rev-parse',
            '--verify',
            '--end-of-options',
            'HEAD^{tree}',
        );
    });

    it.each([
        ['const x=\n "Label A"', 0],
        ['const x="LabelA"', 1],
    ])('distinguishes formatting from text changes in %j', async (source, count) => {
        const file = 'packages/ui/components/chart/chart.ts';
        const git = vi
            .fn()
            .mockReturnValueOnce('base')
            .mockReturnValueOnce(['M', file, ''].join('\0'))
            .mockReturnValueOnce('')
            .mockReturnValueOnce("const x = 'Label A';");
        expect((await reviewChangelog('HEAD', git, () => String(source))).size).toBe(count);
    });
});
