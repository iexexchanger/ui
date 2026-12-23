// @ts-check
import { gzipSync } from 'node:zlib';
import { describe, expect, it, vi } from 'vitest';
import {
    assertShowcaseIndex,
    showcaseBudgetIssues,
    showcaseCardsReady,
    summarizeResources,
} from './verify-showcase-budgets.mjs';

/**
 * Model a cold page with only visible cards mounted. The total includes HTML and fonts outside the
 * JavaScript and CSS budgets.
 */
const forms = {
    route: 'forms',
    width: 1280,
    height: 840,
    requests: 40,
    gzip: 400_000,
    jsGzip: 350_000,
    cssGzip: 40_000,
    nodes: 1500,
    overflow: 0,
    duplicateIds: [],
    cards: 3,
    placeholders: 25,
    errors: [],
};

/**
 * Example of a query narrowing two independent lists.
 */
const catalog = {
    ...forms,
    route: 'components',
    cards: 0,
    placeholders: 0,
    nodes: 600,
    jsGzip: 245_000,
    search: {
        links: 80,
        filteredLinks: 1,
        options: 90,
        filteredOptions: 1,
        jsGzip: 20_000,
        nodes: 1050,
        filteredNodes: 650,
    },
};

describe('Production showcase measurements', () => {
    /**
     * The home page makes all examples interactive immediately. Enforce JavaScript and DOM limits
     * at both sizes without requiring catalog placeholders.
     */
    it.each([[1280, 840], [390, 844]])('enforces home page budgets at a viewport width of %i px', (width, height) => {
        const home = { ...forms, route: '', width, height, jsGzip: 340_000, nodes: 600, cards: 0, placeholders: 0 };
        expect(showcaseBudgetIssues(home)).toEqual([]);
        const issues = showcaseBudgetIssues({ ...home, jsGzip: 340_001, nodes: 601 });
        expect(issues.join(' ')).toMatch(/JS gzip 340001/);
        expect(issues.join(' ')).toMatch(/DOM 601/);
    });

    it('distinguishes the production showcase from the development server and verification app', () => {
        const assets = '<script src="main-ASDF.js"></script><link href="styles-1234.css" rel="stylesheet">';
        expect(() => assertShowcaseIndex('<iex-root></iex-root>' + assets)).not.toThrow();
        expect(() => assertShowcaseIndex('<verification-root></verification-root>' + assets)).toThrow();
        expect(() => assertShowcaseIndex('<iex-root></iex-root><script src="main.js"></script>')).toThrow();
    });

    it('waits for visible cards and counts requests that started offscreen', () => {
        const main = document.createElement('main');
        document.body.append(main);
        try {
            expect(showcaseCardsReady()).toBe(false);
            const card = main.appendChild(document.createElement('iex-example-card'));
            const article = card.appendChild(document.createElement('article'));
            article.className = 'example-card';
            const geometry = vi.spyOn(article, 'getBoundingClientRect');
            geometry.mockReturnValue(new DOMRect(10, 150, 0, 0));
            expect(showcaseCardsReady()).toBe(false);
            geometry.mockReturnValue(new DOMRect(0, 150, 300, 250));
            const next = main.appendChild(document.createElement('div'));
            next.setAttribute('data-example-pending', 'input');
            const rect = vi.spyOn(next, 'getBoundingClientRect');
            rect.mockReturnValue(new DOMRect(0, innerHeight - 1, 300, 250));
            expect(showcaseCardsReady()).toBe(false);
            rect.mockReturnValue(new DOMRect(0, innerHeight + 1, 300, 250));
            expect(showcaseCardsReady()).toBe(true);
            main.appendChild(document.createElement('iex-example-outlet')).append(next);
            expect(showcaseCardsReady()).toBe(false);
        } finally {
            main.remove();
        }
    });

    it('compresses each file separately and avoids double-counting preloaded modules', () => {
        const files = ['index.html', 'main.js', 'styles.css', 'chunk.mjs', 'font.woff2'];
        const chunks = [...files, 'chunk.mjs'];
        const sizes = files.map((name) => gzipSync(name.repeat(1000), { level: 9 }).length);
        const result = summarizeResources(chunks, (name) => Buffer.from(name.repeat(1000)));
        expect(result).toEqual({
            requests: files.length,
            gzip: sizes.reduce((sum, size) => sum + size, 0),
            jsGzip: sizes[1] + sizes[3],
            cssGzip: sizes[2],
        });
    });

    it('checks JavaScript, CSS, and DOM budgets independently, including exact limits', () => {
        expect(showcaseBudgetIssues(forms)).toEqual([]);
        const issues = showcaseBudgetIssues({
            ...forms,
            jsGzip: 350_001,
            cssGzip: 40_001,
            nodes: 1501,
        });
        expect(issues.join(' ')).toMatch(/JS.*350001/);
        expect(issues.join(' ')).toMatch(/CSS.*40001/);
        expect(issues.join(' ')).toMatch(/DOM.*1501/);
    });

    it('applies separate budgets to the cold mobile route and the Data Display section', () => {
        const mobile = { ...forms, width: 390, height: 844, jsGzip: 250_000 };
        expect(showcaseBudgetIssues(mobile)).toEqual([]);
        expect(showcaseBudgetIssues({ ...mobile, jsGzip: 250_001 })).toHaveLength(1);
        const display = { ...forms, route: 'data-display', nodes: 900, jsGzip: 280_000 };
        expect(showcaseBudgetIssues(display)).toEqual([]);
        expect(showcaseBudgetIssues({ ...display, nodes: 901, jsGzip: 280_001 })).toHaveLength(2);
    });

    it('rejects blank pages, missing styles, and eager loading of every example', () => {
        for (const missing of [
            { nodes: 0 },
            { jsGzip: 0 },
            { cssGzip: 0 },
            { cards: 0 },
            { placeholders: 0 },
        ]) {
            expect(showcaseBudgetIssues({ ...forms, ...missing })).not.toEqual([]);
        }
    });

    it('reports page errors, duplicate IDs, and horizontal overflow', () => {
        const issues = showcaseBudgetIssues({
            ...forms,
            errors: ['Missing index.js'],
            duplicateIds: ['bubble-examples'],
            overflow: 40,
        });
        expect(issues.join(' ')).toContain('Missing index.js');
        expect(issues.join(' ')).toContain('bubble-examples');
        expect(issues.join(' ')).toContain('40');
    });

    it('requires both filters to work and enforces the Ctrl+K budget', () => {
        expect(showcaseBudgetIssues(catalog)).toEqual([]);
        expect(showcaseBudgetIssues({ ...forms, route: 'components', nodes: 500, jsGzip: 200_000 }))
            .not.toEqual([]);
        for (const change of [
            { filteredLinks: 0 },
            { filteredLinks: catalog.search.links },
            { filteredOptions: 0 },
            { filteredOptions: catalog.search.options },
            { filteredNodes: catalog.search.nodes },
            { jsGzip: 20_001 },
        ]) {
            expect(showcaseBudgetIssues({ ...catalog, search: { ...catalog.search, ...change } }))
                .not.toEqual([]);
        }
    });
});

describe('Designer and component route budgets', () => {
    it.each(['create', 'typeset', 'components/data-table', 'components/button'])(
        'checks font downloads separately on %s without relying on gallery cards',
        (route) => {
            const row = {
                ...forms,
                route,
                cards: 0,
                placeholders: 0,
                nodes: 100,
                jsGzip: 50_000,
                fontBytes: 50_000,
            };
            expect(showcaseBudgetIssues(row)).toEqual([]);
            expect(showcaseBudgetIssues({ ...row, fontBytes: 2_000_000 }).join(' ')).toMatch(
                /font bytes/i,
            );
        },
    );
});

it('flags a designer or unrelated gallery sample loaded by a component guide', () => {
    const row = {
        ...forms,
        route: 'components/data-table',
        nodes: 100,
        jsGzip: 100_000,
        fontBytes: 40_000,
        entryPoints: [
            'apps/app/src/app/demo/examples/data-table-examples.component.ts',
            'apps/app/src/app/demo/examples/tooltip-examples.component.ts',
            'apps/app/src/app/demo/previews/checkbox-preview.component.ts',
        ],
        bundledSources: [
            'apps/app/src/app/demo/component-preview.component.ts',
            'apps/app/src/app/demo/previews/data-table-preview.component.ts',
            'apps/app/src/app/demo/create/create-page.component.ts',
        ],
    };
    const issues = showcaseBudgetIssues(row);
    expect(issues).toHaveLength(3);
    expect(issues.join(' ')).toMatch(/checkbox-preview/);
    expect(issues.join(' ')).toMatch(/tooltip-examples/);
    expect(issues.join(' ')).toMatch(/create-page/);
});
