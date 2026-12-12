import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Counts ordering operations from a trusted click through the DOM update and the next two frames.
 * Wall time varies across browsers and shared CI runners.
 */
interface MessageOrderOperations {
    readonly comparisons: number;
    readonly traversedElements: number;
}

/**
 * Instrumentation is local to this page and restores all patched methods on completion.
 */
interface MessageOperationWindow extends Window {
    iexMessageOrderMeasurement?: {
        readonly result: Promise<MessageOrderOperations>;
        readonly cancel: () => void;
    };
}

/**
 * Tracks a stable row relative to its Viewport, independent of window position or browser font
 * metrics.
 */
interface ReadingAnchorPosition {
    readonly offset: number;
    readonly scrollTop: number;
}

/**
 * Locates DOM targets before measurement and counts only work after the click. MutationObserver
 * detects the actual update. Two animation frames allow batched recalculation and ResizeObserver
 * corrections.
 *
 * @param page An open production or development verification page.
 * @param buttonSelector Stable CSS selector for the single workload button.
 * @param targetSelector Subtree expected to change structurally.
 */
async function prepareOperations(
    page: Page,
    buttonSelector: string,
    targetSelector: string,
): Promise<void> {
    await page.evaluate(
        ({ buttonSelector, targetSelector }) => {
            const target = window as MessageOperationWindow;
            target.iexMessageOrderMeasurement?.cancel();
            const button = document.querySelector<HTMLButtonElement>(buttonSelector);
            const content = document.querySelector<HTMLElement>(targetSelector);
            if (!button || !content) {
                throw new Error('Rich-text workload target not found in the DOM.');
            }
            const originalComparison = Node.prototype.compareDocumentPosition;
            const originalNext = TreeWalker.prototype.nextNode;
            let comparisons = 0;
            let traversedElements = 0;
            let firstFrame: number | null = null;
            let secondFrame: number | null = null;
            let started = false;
            let cleanup = (): void => {};
            /** Counts calls to the native DOM comparator and preserves its behavior. */
            const compare = function (this: Node, other: Node): number {
                comparisons += 1;
                return originalComparison.call(this, other);
            };
            /** Counts element visits during the native subtree traversal. */
            const next = function (this: TreeWalker): Node | null {
                traversedElements += 1;
                return originalNext.call(this);
            };
            const result = new Promise<MessageOrderOperations>((resolve) => {
                const observer = new MutationObserver(() => {
                    observer.disconnect();
                    firstFrame = requestAnimationFrame(() => {
                        firstFrame = null;
                        secondFrame = requestAnimationFrame(() => {
                            secondFrame = null;
                            cleanup();
                            resolve({ comparisons, traversedElements });
                        });
                    });
                });
                /** Starts counting before Angular handles a trusted click. */
                const begin = (event: MouseEvent): void => {
                    if (!event.isTrusted || started) {
                        return;
                    }
                    started = true;
                    Node.prototype.compareDocumentPosition = compare;
                    TreeWalker.prototype.nextNode = next;
                    observer.observe(content, { childList: true, subtree: true });
                };
                /** Disconnects the observer, cancels frames, and restores native methods even if the test is canceled. */
                cleanup = (): void => {
                    button.removeEventListener('click', begin, true);
                    observer.disconnect();
                    if (firstFrame !== null) cancelAnimationFrame(firstFrame);
                    if (secondFrame !== null) cancelAnimationFrame(secondFrame);
                    if (Node.prototype.compareDocumentPosition === compare) {
                        Node.prototype.compareDocumentPosition = originalComparison;
                    }
                    if (TreeWalker.prototype.nextNode === next)
                        TreeWalker.prototype.nextNode = originalNext;
                };
                button.addEventListener('click', begin, true);
            });
            target.iexMessageOrderMeasurement = { result, cancel: cleanup };
        },
        { buttonSelector, targetSelector },
    );
}

/**
 * Stops measuring before Playwright runs further locator or ARIA checks.
 *
 * @param page The page running the prepared workload.
 * @returns Counts of DOM operations performed by the handler and its animation frames.
 */
async function finishOperations(page: Page): Promise<MessageOrderOperations> {
    return page.evaluate(async () => {
        const target = window as MessageOperationWindow;
        const measurement = target.iexMessageOrderMeasurement;
        if (!measurement) throw new Error('The rich-text workload has not been prepared.');
        const result = await measurement.result;
        delete target.iexMessageOrderMeasurement;
        return result;
    });
}

/**
 * Waits for the initial browser measurement without a fixed delay.
 *
 * @param page The page after mounting or an explicit scroll command.
 */
async function settleFrames(page: Page): Promise<void> {
    await page.evaluate(
        () =>
            new Promise<void>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
            }),
    );
}

/**
 * Reads an existing row’s relative position and the scroll offset.
 *
 * @param page A page with MessageScroller mounted.
 * @param messageId Stable ID of the row being read.
 * @returns Coordinates in CSS pixels relative to the viewport, independent of document position.
 */
async function readingAnchor(page: Page, messageId: string): Promise<ReadingAnchorPosition> {
    return page.locator(`[data-message-id="${messageId}"]`).evaluate((row) => {
        const viewport = row.closest<HTMLElement>('[data-slot="message-scroller-viewport"]');
        if (!viewport) throw new Error('The reading row no longer has a Viewport.');
        return {
            offset: row.getBoundingClientRect().top - viewport.getBoundingClientRect().top,
            scrollTop: viewport.scrollTop,
        };
    });
}

/**
 * Checks CSS box geometry through public commands and visibility. Boxless hosts and hidden rows
 * must preserve the end position and binary search for visible messages. Following must continue
 * as the reply grows.
 */
test('MessageScroller preserves the end position and visibility with display:contents and hidden rows', async ({
    page,
}) => {
    await page.goto('/performance/message-scroller-rich-text');
    await assertFixtureBuild(page);
    await page.getByRole('button', { name: 'Показать 1000 сообщений', exact: true }).click();
    const viewport = page.locator('ui-message-scroller-viewport');
    await expect(page.locator('ui-message-scroller-item')).toHaveCount(1001);
    await settleFrames(page);
    await page.locator('ui-message-scroller-content').evaluate((content) => {
        const wrapper = document.createElement('section');
        wrapper.style.display = 'contents';
        wrapper.setAttribute('data-testid', 'transparent-message-group');
        const visibleIds = new Set([
            'history-0',
            'history-2',
            'history-3',
            'history-4',
            'history-5',
            'history-6',
            'stream',
        ]);
        const items = [...content.querySelectorAll<HTMLElement>('ui-message-scroller-item')];
        for (const item of items) {
            const id = item.getAttribute('data-message-id');
            item.style.display = id && visibleIds.has(id) ? 'block' : 'none';
            item.style.contentVisibility = 'visible';
        }
        wrapper.append(...items);
        content.prepend(wrapper);
    });
    await settleFrames(page);
    await expect(page.getByTestId('transparent-message-group')).toHaveCSS('display', 'contents');
    await page.locator('#rich-text-start').click();
    await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBeLessThan(1);
    const expectedIds = await viewport.evaluate((node) => {
        const top = node.getBoundingClientRect().top + node.clientTop;
        const bottom = top + node.clientHeight;
        return [...node.querySelectorAll<HTMLElement>('ui-message-scroller-item')]
            .filter((item) => {
                const rect = item.getBoundingClientRect();
                return rect.height > 0 && rect.bottom > top && rect.top < bottom;
            })
            .map((item) => item.getAttribute('data-message-id'))
            .join(',');
    });
    expect(expectedIds).toMatch(/^history-0,history-2,/);
    await expect(page.getByTestId('rich-text-visible-ids')).toHaveText(expectedIds);

    await page.locator('#rich-text-end').click();
    await expect
        .poll(() =>
            viewport.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight),
        )
        .toBeLessThan(3);
    expect(await viewport.evaluate((node) => node.scrollTop)).toBeGreaterThan(100);
    const stream = page.locator('[data-message-id="stream"]');
    const previousHeight = await stream.evaluate((node) => node.getBoundingClientRect().height);
    await page.locator('#rich-text-append-tail').click();
    await expect
        .poll(() => stream.evaluate((node) => node.getBoundingClientRect().height))
        .toBeGreaterThan(previousHeight + 16);
    await expect
        .poll(() =>
            viewport.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight),
        )
        .toBeLessThan(3);
});

for (const count of [1000, 5000]) {
    test(`MessageScroller streams rich text, prepends, and reverses ${count} rows @performance`, async ({
        page,
    }, info) => {
        test.setTimeout(120_000);
        await page.goto('/performance/message-scroller-rich-text');
        await assertFixtureBuild(page);
        await page
            .getByRole('button', { name: `Показать ${count} сообщений`, exact: true })
            .click();
        const viewport = page.locator('ui-message-scroller-viewport');
        const items = page.locator('ui-message-scroller-item');
        await expect(items).toHaveCount(count + 1);
        await settleFrames(page);
        // Force actual growth above the reading position. With content-visibility:auto, an
        // offscreen message may keep its previous intrinsic height after a rich-text DOM update.
        // Set only the edited row to visible before observation. Thousands of other rows keep
        // their usual optimization.
        await page.locator('[data-message-id="history-0"]').evaluate((row: HTMLElement) => {
            row.style.contentVisibility = 'visible';
        });
        await settleFrames(page);
        await page.locator('[data-message-id="history-3"]').evaluate((row) => {
            const viewport = row.closest<HTMLElement>('[data-slot="message-scroller-viewport"]');
            if (!viewport) throw new Error('Reading viewport not found.');
            viewport.dispatchEvent(new WheelEvent('wheel', { deltaY: -100 }));
            row.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
        await settleFrames(page);
        const initial = await readingAnchor(page, 'history-3');

        await prepareOperations(page, '#rich-text-append-head', '[data-testid="rich-text-head"]');
        await page.locator('#rich-text-append-head').click();
        const head = await finishOperations(page);
        await expect
            .poll(async () =>
                Math.abs((await readingAnchor(page, 'history-3')).offset - initial.offset),
            )
            .toBeLessThan(3);
        expect((await readingAnchor(page, 'history-3')).scrollTop).toBeGreaterThan(
            initial.scrollTop + 16,
        );
        expect(head.comparisons).toBeLessThanOrEqual(8);
        expect(head.traversedElements).toBeLessThanOrEqual(64);

        const beforePrepend = await readingAnchor(page, 'history-3');
        await page.locator('#rich-text-prepend').click();
        await expect(items).toHaveCount(count + 101);
        await expect
            .poll(async () =>
                Math.abs((await readingAnchor(page, 'history-3')).offset - beforePrepend.offset),
            )
            .toBeLessThan(3);

        await prepareOperations(page, '#rich-text-reverse', 'ui-message-scroller-content');
        await page.locator('#rich-text-reverse').click();
        const reverse = await finishOperations(page);
        expect(reverse.comparisons).toBeLessThanOrEqual(8);
        // Each item contains several elements. A linear snapshot of the new structure is
        // acceptable, but sorting with pairwise DOM comparisons is not.
        expect(reverse.traversedElements).toBeLessThanOrEqual((count + 101) * 5 + 64);
        await page.locator('#rich-text-start').click();
        await expect
            .poll(
                async () =>
                    (await page.getByTestId('rich-text-visible-ids').textContent())?.trim() ?? '',
            )
            .toMatch(new RegExp(`^history-${count - 1}(,|$)`));

        await page.locator('#rich-text-end').click();
        await expect
            .poll(() =>
                viewport.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight),
            )
            .toBeLessThan(3);
        // Other messages’ intrinsic size corrections also change scrollHeight. Measure the edited
        // row itself to confirm growth. A separate gap assertion still checks that the viewport
        // follows the entire content.
        const stream = page.locator('[data-message-id="stream"]');
        const previousHeight = await stream.evaluate((node) => node.getBoundingClientRect().height);
        await prepareOperations(page, '#rich-text-append-tail', '[data-testid="rich-text-tail"]');
        await page.locator('#rich-text-append-tail').click();
        const tail = await finishOperations(page);
        expect(tail.comparisons).toBeLessThanOrEqual(8);
        expect(tail.traversedElements).toBeLessThanOrEqual(64);
        await expect
            .poll(() => stream.evaluate((node) => node.getBoundingClientRect().height))
            .toBeGreaterThan(previousHeight + 16);
        await expect
            .poll(() =>
                viewport.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight),
            )
            .toBeLessThan(3);

        await info.attach(`message-scroller-rich-text-${count}-operations`, {
            body: Buffer.from(JSON.stringify({ count, head, reverse, tail }, null, 2)),
            contentType: 'application/json',
        });
        await page.getByRole('button', { name: 'Удалить историю', exact: true }).click();
        await expect(items).toHaveCount(0);
        await expect(viewport).toHaveCount(0);
    });
}
