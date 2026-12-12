import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import ts from 'typescript';

/**
 * Measures the page and its independent body scroll container. This requires browser layout
 * because jsdom cannot determine a sticky element’s scrolling ancestor.
 */
interface StickyLockGeometry {
    readonly windowY: number;
    readonly bodyY: number;
    readonly headerTop: number;
    readonly sidebarTop: number;
    readonly anchorTop: number;
}

/**
 * Loads the shared scroll lock in a browser. TypeScript strips only types, leaving CSS and layout
 * to the browser. Events control individual leases without global mocks.
 *
 * @param page An isolated browser page.
 * @param bodyScroller Whether to preserve an existing body scroll container.
 */
async function mountStickyLock(page: Page, bodyScroller = false): Promise<void> {
    await page.setContent(`<!doctype html>
        <html style="${bodyScroller ? 'height:100%;overflow:auto' : ''}"><head><style>
            html { scrollbar-gutter: stable; }
            body { margin: 0; }
            header { position: sticky; top: 0; height: 64px; background: #ddd; z-index: 10; }
            .layout { display: grid; grid-template-columns: 200px 1fr; align-items: start; }
            aside { position: sticky; top: 64px; height: calc(100vh - 64px); overflow-y: auto; }
            main { height: 4000px; }
            #content-anchor { margin-top: 1000px; }
        </style></head><body style="${bodyScroller ? 'height:100vh;overflow:auto' : ''}">
            <header>Sticky header</header>
            <div class="layout"><aside>Sticky sidebar</aside>
                <main><div id="content-anchor">Content anchor</div></main></div>
        </body></html>`);
    const source = await readFile(
        new URL('../../packages/ui/core/overlay/body-scroll-lock.ts', import.meta.url),
        'utf8',
    );
    const compiled = ts.transpileModule(source, {
        compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
    }).outputText;
    await page.addScriptTag({
        type: 'module',
        content: `${compiled}
            const stickyTestLeases = [];
            document.addEventListener('iex-sticky-lock-acquire', () => {
                const release = acquireBodyScrollLock(document);
                if (release) stickyTestLeases.push(release);
            });
            document.addEventListener('iex-sticky-lock-release', () => stickyTestLeases.pop()?.());`,
    });
    await page.evaluate((ownBody) => {
        if (ownBody) document.body.scrollTop = 800;
        else window.scrollTo({ top: 800, behavior: 'instant' });
    }, bodyScroller);
    await stickyLayoutFrame(page);
}

/**
 * Waits two animation frames after native scrolling or an overflow change.
 * @param page A page with sticky elements.
 */
async function stickyLayoutFrame(page: Page): Promise<void> {
    await page.evaluate(
        () =>
            new Promise<void>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
            }),
    );
}

/**
 * Reads positions once the current layout pass finishes.
 * @param page A page with separate header, sidebar, and content anchors.
 * @returns Positions of the document and sticky elements.
 */
async function stickyGeometry(page: Page): Promise<StickyLockGeometry> {
    return page.evaluate(() => {
        const header = document.querySelector('header');
        const sidebar = document.querySelector('aside');
        const anchor = document.getElementById('content-anchor');
        if (!header || !sidebar || !anchor) throw new Error('Sticky layout fixture was not created.');
        return {
            windowY: window.scrollY,
            bodyY: document.body.scrollTop,
            headerTop: header.getBoundingClientRect().top,
            sidebarTop: sidebar.getBoundingClientRect().top,
            anchorTop: anchor.getBoundingClientRect().top,
        };
    });
}

test('nested document locks preserve the sticky header, sidebar, and scroll position', async ({
    page,
}) => {
    await mountStickyLock(page);
    const before = await stickyGeometry(page);
    expect(before.headerTop).toBe(0);
    expect(before.sidebarTop).toBe(64);
    await page.evaluate(() => {
        document.dispatchEvent(new Event('iex-sticky-lock-acquire'));
        document.dispatchEvent(new Event('iex-sticky-lock-acquire'));
    });
    await stickyLayoutFrame(page);

    expect(await stickyGeometry(page)).toEqual(before);
    await page.mouse.move(1000, 500);
    await page.mouse.wheel(0, 500);
    await stickyLayoutFrame(page);
    expect(await stickyGeometry(page)).toEqual(before);
    await page.evaluate(() => document.dispatchEvent(new Event('iex-sticky-lock-release')));
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).overflow)).toBe(
        'hidden',
    );
    expect(await stickyGeometry(page)).toEqual(before);
    await page.evaluate(() => document.dispatchEvent(new Event('iex-sticky-lock-release')));
    await stickyLayoutFrame(page);
    expect(await stickyGeometry(page)).toEqual(before);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('');
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('');
});

test('document locking preserves an existing body scroll container and its scrollTop', async ({
    page,
}) => {
    await mountStickyLock(page, true);
    const before = await stickyGeometry(page);
    expect(before.bodyY).toBe(800);
    expect(before.headerTop).toBe(0);
    await page.evaluate(() => document.dispatchEvent(new Event('iex-sticky-lock-acquire')));
    await stickyLayoutFrame(page);

    expect(await stickyGeometry(page)).toEqual(before);
    await page.mouse.move(1000, 500);
    await page.mouse.wheel(0, 500);
    await stickyLayoutFrame(page);
    expect(await stickyGeometry(page)).toEqual(before);
    await page.evaluate(() => document.dispatchEvent(new Event('iex-sticky-lock-release')));
    await stickyLayoutFrame(page);
    expect(await stickyGeometry(page)).toEqual(before);
    expect(await page.evaluate(() => document.body.style.overflow)).toBe('auto');
    expect(await page.evaluate(() => document.documentElement.style.overflow)).toBe('auto');
});
