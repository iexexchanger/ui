import { expect, test } from '@playwright/test';
import type { Locator, Page, TestInfo } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Defines a browser measurement interval without locator polling. Node counts reflect the
 * completed frame. Timing does not guarantee a frame rate.
 */
interface VirtualSelectSample {
    readonly actionToFrameMs: number;
    readonly longTaskSupported: boolean;
    readonly longTasks: readonly number[];
    readonly options: number;
    readonly popupNodes: number;
    readonly documentNodes: number;
}

/**
 * Tracks only the current page’s pending browser promise and its cancellation callback.
 */
interface VirtualSelectMeasurementWindow extends Window {
    iexVirtualSelectMeasurement?: {
        readonly result: Promise<VirtualSelectSample>;
        readonly cancel: () => void;
    };
}

/**
 * Disconnects pending observers and cancels frames even on assertion failure or timeout. The hook
 * runs before page teardown. Functional cases have no active measurement and incur no extra
 * event-handler work.
 */
test.afterEach(async ({ page }) => {
    if (page.isClosed()) return;
    await page.evaluate(() => {
        const target = window as VirtualSelectMeasurementWindow;
        target.iexVirtualSelectMeasurement?.cancel();
        delete target.iexVirtualSelectMeasurement;
    });
});

/**
 * Opens the fixture and waits for the browser render that follows SSR.
 * @param page The verification app page.
 */
async function openFixture(page: Page): Promise<void> {
    await page.goto('/select-virtual');
    await assertFixtureBuild(page);
    await expect(page.locator('#select-virtual-fixture')).toHaveAttribute('data-hydrated', 'ready');
    await expect(page.getByTestId('virtual-logical-count')).toHaveText('5000');
}

/**
 * Opens the portal with a click and moves the pointer outside the panel so scrolling under a
 * stationary pointer cannot replace the keyboard highlight.
 * @param page A page with exactly one Select mounted.
 * @returns The stable listbox that owns keyboard focus for the virtual list.
 */
async function openSelect(page: Page): Promise<Locator> {
    await page.locator('ui-select-trigger button').click();
    await page.mouse.move(0, 0);
    const list = page.getByRole('listbox');
    await expect(list).toBeVisible();
    return list;
}

/**
 * Bounds the portal’s DOM size independently of the total collection size.
 * @param page A page with a virtual Select open.
 */
async function expectBoundedRows(page: Page): Promise<void> {
    const options = page.getByRole('listbox').getByRole('option');
    await expect.poll(() => options.count()).toBeGreaterThan(0);
    expect(await options.count()).toBeLessThan(100);
    expect(await page.locator('[data-slot="select-content"] *').count()).toBeLessThan(600);
}

/**
 * Checks usable list space including absolutely positioned scroll indicators. A row inside the
 * viewport can still sit behind an h-6 button. Check box intersections and hit-test the row
 * center.
 * @param list The stable virtual listbox with its current active descendant.
 */
async function expectActiveUnobscured(list: Locator): Promise<void> {
    await expect
        .poll(() =>
            list.evaluate((element) => {
                const id = element.getAttribute('aria-activedescendant');
                const active = id ? element.ownerDocument.getElementById(id) : null;
                if (!active)
                    return {
                        fitsViewport: false,
                        blockedBy: ['No active row'],
                        ownsCenter: false,
                    };
                const viewport = element.getBoundingClientRect();
                const row = active.getBoundingClientRect();
                const panel = element.closest('[data-slot="select-content"]');
                const indicators = panel?.querySelectorAll<HTMLElement>(
                    '[data-slot="select-scroll-up-button"], [data-slot="select-scroll-down-button"]',
                );
                const blockedBy: string[] = [];
                for (const indicator of indicators ?? []) {
                    const button = indicator.getBoundingClientRect();
                    const overlapWidth =
                        Math.min(row.right, button.right) - Math.max(row.left, button.left);
                    const overlapHeight =
                        Math.min(row.bottom, button.bottom) - Math.max(row.top, button.top);
                    if (overlapWidth > 1 && overlapHeight > 1)
                        blockedBy.push(indicator.getAttribute('data-slot') ?? 'scroll-indicator');
                }
                const hit = element.ownerDocument.elementFromPoint(
                    row.left + row.width / 2,
                    row.top + row.height / 2,
                );
                return {
                    fitsViewport:
                        viewport.height > 0 &&
                        viewport.top >= -1 &&
                        viewport.bottom <= innerHeight + 1 &&
                        row.width > 0 &&
                        row.height > 0 &&
                        row.top >= viewport.top - 1 &&
                        row.bottom <= viewport.bottom + 1,
                    blockedBy,
                    ownsCenter: hit !== null && active.contains(hit),
                };
            }),
        )
        .toEqual({ fitsViewport: true, blockedBy: [], ownsCenter: true });
}

/**
 * Verifies that the active descendant points to a mounted, highlighted row.
 * @param list A listbox or search input with a public ARIA relationship.
 * @param label Expected option label, even if the option has never been mounted.
 */
async function expectActiveOption(list: Locator, label: string): Promise<void> {
    await expect
        .poll(() =>
            list.evaluate((element) => {
                const id = element.getAttribute('aria-activedescendant');
                const option = id ? element.ownerDocument.getElementById(id) : null;
                return option?.getAttribute('data-highlighted') === 'true'
                    ? option.textContent?.trim()
                    : null;
            }),
        )
        .toBe(label);
}

/**
 * Reads repeated values directly from the form’s serialized data.
 * @param page A page using the current Select binding mode.
 * @returns Name and string value pairs in DOM serialization order.
 */
async function nativeEntries(page: Page): Promise<readonly (readonly [string, string])[]> {
    return page
        .locator('#virtual-form')
        .evaluate((form: HTMLFormElement) =>
            [...new FormData(form)].map(([key, value]) => [key, String(value)] as const),
        );
}

test('Select5000 resolves an initial selection beyond the first window and uses all options for End, Home, and Enter', async ({
    page,
}) => {
    await openFixture(page);
    await expect(page.locator('ui-select-trigger button')).toContainText('Вариант 4500');
    await expect(page.locator('[role="option"]')).toHaveCount(0);
    const list = await openSelect(page);
    await expect(list).toBeFocused();
    await expectActiveOption(list, 'Вариант 4500');
    await expectBoundedRows(page);
    await page.keyboard.press('End');
    await expectActiveOption(list, 'Вариант 4999');
    await expect(list.getByRole('option', { name: 'Вариант 4999', exact: true })).toHaveAttribute(
        'aria-posinset',
        '5000',
    );
    await expect(list.getByRole('option', { name: 'Вариант 4999', exact: true })).toHaveAttribute(
        'aria-setsize',
        '5000',
    );
    await page.keyboard.press('ArrowUp');
    await expectActiveOption(list, 'Вариант 4997');
    await page.keyboard.press('Home');
    await expectActiveOption(list, 'Вариант 0');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await expect(page.getByTestId('virtual-value')).toHaveText('"0"');
    expect(await nativeEntries(page)).toEqual([['choice', '0']]);
});

test('Select5000 shows the selected label before opening and resets with CVA and Signal Forms', async ({
    page,
}) => {
    await openFixture(page);
    for (const mode of ['cva', 'signal']) {
        await page.getByLabel('Режим Select', { exact: true }).selectOption(mode);
        await expect(page.locator('ui-select-trigger button')).toContainText('Вариант 4500');
        const list = await openSelect(page);
        await expectActiveOption(list, 'Вариант 4500');
        await page.keyboard.press('End');
        await expectActiveOption(list, 'Вариант 4999');
        await page.keyboard.press('Enter');
        await expect(page.getByTestId('virtual-value')).toHaveText('"4999"');
        const fieldName = mode === 'signal' ? 'virtualSignal.choice' : 'choice';
        expect(await nativeEntries(page)).toEqual([[fieldName, '4999']]);
        await page.getByRole('button', { name: 'Сбросить форму', exact: true }).click();
        await expect(page.getByTestId('virtual-value')).toHaveText('"4500"');
        await expect(page.locator('ui-select-trigger button')).toContainText('Вариант 4500');
        expect(await nativeEntries(page)).toEqual([[fieldName, '4500']]);
    }
});

test('Select5000 finds the last option, keeps search focus, and displays empty results', async ({
    page,
}) => {
    await openFixture(page);
    await page.getByLabel('Включить поиск', { exact: true }).check();
    await page.locator('ui-select-trigger button').focus();
    await page.keyboard.press('ArrowDown');
    await page.mouse.move(0, 0);
    await expect(page.getByRole('listbox')).toBeVisible();
    const search = page.locator('[data-ui-select-search-input]');
    await expect(search).toBeFocused();
    await search.fill('Вариант 4999');
    await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
    await expectActiveOption(search, 'Вариант 4999');
    await expect(search).toBeFocused();
    await search.fill('Такого варианта нет');
    await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(0);
    await expect(page.locator('[data-slot="select-content"] [role="status"]')).toHaveText(
        'Ничего не найдено',
    );
    await expect(search).not.toHaveAttribute('aria-activedescendant', /.+/);
    await expect(search).toBeFocused();
    await search.fill('Вариант 4999');
    await expectActiveOption(search, 'Вариант 4999');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('virtual-value')).toHaveText('"4999"');
    await expect(page.getByRole('listbox')).toHaveCount(0);
});

test('Select5000 bounds the DOM and prevents keyboard selection when all options are disabled', async ({
    page,
}) => {
    await openFixture(page);
    await page.getByLabel('Режим Select', { exact: true }).selectOption('disabled');
    const list = await openSelect(page);
    await expectBoundedRows(page);
    await expect(list).toBeFocused();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('virtual-value')).toHaveText('"4500"');
    await expect(list).not.toHaveAttribute('aria-activedescendant', /.+/);
    await expect
        .poll(() => list.getByRole('option', { disabled: true }).count())
        .toBeGreaterThan(0);
});

test('Select5000 reuses rows on wheel scroll without losing focus or marking the field touched early', async ({
    page,
}) => {
    await openFixture(page);
    const list = await openSelect(page);
    await expect(list).toBeFocused();
    await expect(page.getByTestId('virtual-touched')).toHaveText('false');
    const initial = await list.evaluate((element) => element.scrollTop);
    await list.hover();
    await page.mouse.wheel(0, 1500);
    await expect
        .poll(() => list.evaluate((element) => element.scrollTop))
        .toBeGreaterThan(initial + 100);
    await expect(list).toBeFocused();
    await expect(page.getByTestId('virtual-touched')).toHaveText('false');
    await expect(page.getByTestId('virtual-value')).toHaveText('"4500"');
    await expectBoundedRows(page);
    await page.mouse.move(0, 0);
    await page.keyboard.press('Escape');
    await page.locator('#virtual-after').click();
    await expect(page.getByTestId('virtual-touched')).toHaveText('true');
});

test('Select5000 serializes multiple values outside the window and honors late native reset cancellation', async ({
    page,
}) => {
    await openFixture(page);
    await page.getByLabel('Режим Select', { exact: true }).selectOption('multiple');
    const list = await openSelect(page);
    await page.keyboard.press('End');
    await expectActiveOption(list, 'Вариант 4999');
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('virtual-value')).toHaveText('["4500","4999"]');
    await page.keyboard.press('Home');
    await expectActiveOption(list, 'Вариант 0');
    expect(await nativeEntries(page)).toEqual([
        ['choice', '4500'],
        ['choice', '4999'],
    ]);
    await page.keyboard.press('Escape');
    await page.getByLabel('Отменять reset', { exact: true }).check();
    await page.getByRole('button', { name: 'Сбросить форму', exact: true }).click();
    await page.getByLabel('Отменять reset', { exact: true }).uncheck();
    await expect(page.getByTestId('virtual-value')).toHaveText('["4500","4999"]');
    expect(await nativeEntries(page)).toEqual([
        ['choice', '4500'],
        ['choice', '4999'],
    ]);
    await page.getByRole('button', { name: 'Сбросить форму', exact: true }).click();
    await expect(page.getByTestId('virtual-value')).toHaveText('["4500"]');
    expect(await nativeEntries(page)).toEqual([['choice', '4500']]);
});

test('Select5000 keeps the panel open on cancelSelection and commits updateOn blur only on exit', async ({
    page,
}) => {
    await openFixture(page);
    await page.getByLabel('Режим Select', { exact: true }).selectOption('cancel');
    let list = await openSelect(page);
    await page.keyboard.press('End');
    await expectActiveOption(list, 'Вариант 4999');
    await page.keyboard.press('Enter');
    await expect(list).toBeVisible();
    await expect(page.getByTestId('virtual-value')).toHaveText('"4500"');
    expect(await nativeEntries(page)).toEqual([['choice', '4500']]);
    await page.keyboard.press('Escape');
    await page.getByLabel('Режим Select', { exact: true }).selectOption('blur');
    list = await openSelect(page);
    await page.keyboard.press('End');
    await expectActiveOption(list, 'Вариант 4999');
    await expect(page.getByTestId('virtual-touched')).toHaveText('false');
    await expect(page.getByTestId('virtual-dirty')).toHaveText('false');
    await page.keyboard.press('Enter');
    await expect(page.locator('ui-select-trigger button')).toContainText('Вариант 4999');
    await expect(page.getByTestId('virtual-value')).toHaveText('"4500"');
    await expect(page.getByTestId('virtual-touched')).toHaveText('false');
    await page.locator('#virtual-after').click();
    await expect(page.getByTestId('virtual-value')).toHaveText('"4999"');
    await expect(page.getByTestId('virtual-touched')).toHaveText('true');
    await expect(page.getByTestId('virtual-dirty')).toHaveText('true');
});

test('Select5000 preserves row stride and last-row visibility across both themes, RTL, three densities, and resizing', async ({
    page,
}) => {
    await openFixture(page);
    for (const dark of [false, true]) {
        await page.evaluate((enabled) => {
            document.documentElement.classList.toggle('dark', enabled);
            document.documentElement.dir = enabled ? 'rtl' : 'ltr';
        }, dark);
        for (const density of ['compact', 'default', 'comfortable']) {
            await page.setViewportSize({ width: 1280, height: 900 });
            await page.getByLabel('Плотность Select', { exact: true }).selectOption(density);
            const list = await openSelect(page);
            await expectActiveOption(list, 'Вариант 4500');
            await expectActiveUnobscured(list);
            await page.keyboard.press('End');
            await expectActiveOption(list, 'Вариант 4999');
            for (const size of [
                { width: 1280, height: 900 },
                { width: 375, height: 520 },
            ]) {
                await page.setViewportSize(size);
                await expect
                    .poll(() =>
                        list.evaluate((element) => {
                            const last = element.querySelector<HTMLElement>(
                                '[role="option"][aria-posinset="5000"]',
                            );
                            if (!last) return false;
                            const viewport = element.getBoundingClientRect();
                            const row = last.getBoundingClientRect();
                            return (
                                viewport.height > 0 &&
                                viewport.top >= -1 &&
                                viewport.bottom <= innerHeight + 1 &&
                                row.height > 0 &&
                                row.top >= viewport.top - 1 &&
                                row.bottom <= viewport.bottom + 1
                            );
                        }),
                    )
                    .toBe(true);
                await expectActiveUnobscured(list);
                await expectBoundedRows(page);
                const geometry = await list.evaluate((element) => {
                    const rows = [
                        ...element.querySelectorAll<HTMLElement>('.ui-select-virtual-row'),
                    ];
                    const first = rows[0]?.getBoundingClientRect();
                    const second = rows[1]?.getBoundingClientRect();
                    return {
                        height: first?.height ?? 0,
                        pitch: first && second ? second.top - first.top : 0,
                    };
                });
                expect(geometry.height).toBeGreaterThan(0);
                expect(Math.abs(geometry.pitch - geometry.height)).toBeLessThan(1);
                await expect(page.locator('[data-slot="select-content"]')).toHaveAttribute(
                    'dir',
                    dark ? 'rtl' : 'ltr',
                );
                for (const [key, label] of [
                    ['Home', 'Вариант 0'],
                    ['ArrowDown', 'Вариант 1'],
                    ['End', 'Вариант 4999'],
                    ['ArrowUp', 'Вариант 4997'],
                ]) {
                    await page.keyboard.press(key);
                    await expectActiveOption(list, label);
                    await expectActiveUnobscured(list);
                }
                // The next resize starts at the same physical edge of the list.
                await page.keyboard.press('End');
                await expectActiveOption(list, 'Вариант 4999');
            }
            await page.keyboard.press('Escape');
        }
    }
});

/**
 * Changes the root font size using native layout and CDK behavior. The active end stays visible.
 * Scrolling away with the wheel must preserve the reading position, although native scroll
 * anchoring may adjust the exact offset.
 */
test('Select5000 preserves the active row and manual scroll position on font size changes', async ({
    page,
}) => {
    await openFixture(page);
    const originalFontSize = await page.evaluate(() => document.documentElement.style.fontSize);
    try {
        const list = await openSelect(page);
        await page.keyboard.press('End');
        await expectActiveOption(list, 'Вариант 4999');
        await expectActiveUnobscured(list);
        await expect(list).toBeFocused();
        const originalPitch = await list
            .locator('.ui-select-virtual-row')
            .first()
            .evaluate((row) => row.getBoundingClientRect().height);

        await page.evaluate(() => (document.documentElement.style.fontSize = '24px'));
        await expect
            .poll(() =>
                list
                    .locator('.ui-select-virtual-row')
                    .first()
                    .evaluate((row) => row.getBoundingClientRect().height),
            )
            .toBeGreaterThan(originalPitch);
        await expectActiveOption(list, 'Вариант 4999');
        await expectActiveUnobscured(list);
        await expect(list).toBeFocused();

        await page.evaluate(() => (document.documentElement.style.fontSize = '12px'));
        await expect
            .poll(() =>
                list
                    .locator('.ui-select-virtual-row')
                    .first()
                    .evaluate((row) => row.getBoundingClientRect().height),
            )
            .toBeLessThan(originalPitch);
        await expectActiveOption(list, 'Вариант 4999');
        await expectActiveUnobscured(list);
        await page.keyboard.press('End');
        await expectActiveOption(list, 'Вариант 4999');
        await expectActiveUnobscured(list);

        // Position the pointer first, then press End to set the keyboard highlight. Subsequent
        // wheel events require no pointermove and should not select a different row.
        await list.hover();
        await page.keyboard.press('End');
        await expectActiveOption(list, 'Вариант 4999');
        const beforeWheel = await list.evaluate((element) => element.scrollTop);
        await page.mouse.wheel(0, -1200);
        await expect
            .poll(() => list.evaluate((element) => element.scrollTop))
            .toBeLessThan(beforeWheel - 100);
        await page.mouse.move(0, 0);
        await expect(list).toBeFocused();
        await expect(list).not.toHaveAttribute('aria-activedescendant', /.+/);

        await page.evaluate(() => (document.documentElement.style.fontSize = '24px'));
        await expect
            .poll(() =>
                list
                    .locator('.ui-select-virtual-row')
                    .first()
                    .evaluate((row) => row.getBoundingClientRect().height),
            )
            .toBeGreaterThan(originalPitch);
        await expect
            .poll(() =>
                list.evaluate(
                    (element) =>
                        element.scrollHeight - element.scrollTop - element.clientHeight >
                        element.clientHeight,
                ),
            )
            .toBe(true);
        await expect(list).not.toHaveAttribute('aria-activedescendant', /.+/);
        await expect(list).toBeFocused();
        await expectBoundedRows(page);
        await page.keyboard.press('End');
        await expectActiveOption(list, 'Вариант 4999');
        await expectActiveUnobscured(list);
    } finally {
        if (!page.isClosed()) {
            await page.evaluate(
                (fontSize) => (document.documentElement.style.fontSize = fontSize),
                originalFontSize,
            );
        }
    }
});

/**
 * Changes the rem scale immediately after a trusted End keypress while CDK may still be mounting
 * the target window. Waiting for End to settle first would hide a race between pending navigation
 * and the row stride update.
 */
test('Select5000 completes End navigation even when the font size changes immediately', async ({ page }) => {
    await openFixture(page);
    const originalFontSize = await page.evaluate(() => document.documentElement.style.fontSize);
    try {
        const list = await openSelect(page);
        await expect(list).toBeFocused();
        await page.keyboard.press('End');
        await page.evaluate(() => (document.documentElement.style.fontSize = '24px'));
        await expectActiveOption(list, 'Вариант 4999');
        await expectActiveUnobscured(list);
        await expect(list).toBeFocused();
        await expectBoundedRows(page);
    } finally {
        if (!page.isClosed()) {
            await page.evaluate(
                (fontSize) => (document.documentElement.style.fontSize = fontSize),
                originalFontSize,
            );
        }
    }
});

/**
 * Locates the target in advance. MutationObserver waits for the expected DOM state, then rAF ends
 * the timing interval before node counts and assertions.
 * @param page The page before the user action.
 * @param actionSelector Selector for the click target or stable keydown owner.
 * @param eventType Native event that starts the measurement.
 * @param readySelector Specific selector for the expected row or newly mounted trigger.
 * @param expectedText Exact final label that rules out an intermediate CDK window.
 */
async function prepareMeasurement(
    page: Page,
    actionSelector: string,
    eventType: 'click' | 'keydown' | 'input',
    readySelector: string,
    expectedText: string,
): Promise<void> {
    await page.evaluate(
        ({ actionSelector, eventType, readySelector, expectedText }) => {
            const target = window as VirtualSelectMeasurementWindow;
            target.iexVirtualSelectMeasurement?.cancel();
            const action = document.querySelector(actionSelector);
            if (!action) throw new Error('No target found for the trusted Select interaction.');
            let frame: number | null = null;
            let started: number | null = null;
            let longTaskObserver: PerformanceObserver | null = null;
            let longTaskSupported = false;
            const longTasks: number[] = [];
            let cancel = (): void => {};
            const result = new Promise<VirtualSelectSample>((resolve) => {
                /**
                 * Records the full duration of Long Task entries that overlap the interval after
                 * trusted event capture. These durations include work outside the UI.
                 */
                const collectLongTasks = (entries: readonly PerformanceEntry[]): void => {
                    if (started === null) return;
                    for (const entry of entries) {
                        if (entry.startTime + entry.duration > started)
                            longTasks.push(entry.duration);
                    }
                };
                /**
                 * Checks only the specified DOM target after a mutation.
                 */
                const inspect = (): void => {
                    if (started === null || frame !== null) return;
                    const ready = document.querySelector(readySelector);
                    if (ready?.textContent?.trim() !== expectedText) return;
                    observer.disconnect();
                    frame = requestAnimationFrame(() => {
                        frame = null;
                        const actionToFrameMs = performance.now() - (started ?? performance.now());
                        if (longTaskObserver) {
                            collectLongTasks(longTaskObserver.takeRecords());
                            longTaskObserver.disconnect();
                            longTaskObserver = null;
                        }
                        const sample: VirtualSelectSample = {
                            actionToFrameMs,
                            longTaskSupported,
                            longTasks: [...longTasks],
                            options: document.querySelectorAll('[role="option"]').length,
                            popupNodes:
                                document
                                    .querySelector('[data-slot="select-content"]')
                                    ?.querySelectorAll('*').length ?? 0,
                            documentNodes: document.querySelectorAll('*').length,
                        };
                        cancel();
                        resolve(sample);
                    });
                };
                const observer = new MutationObserver(inspect);
                /**
                 * Starts observation before Angular handles the event, and only for trusted
                 * actions.
                 */
                const begin = (event: Event): void => {
                    if (!event.isTrusted || started !== null) return;
                    if (event instanceof KeyboardEvent && event.key !== 'End') return;
                    started = performance.now();
                    longTaskSupported =
                        typeof PerformanceObserver === 'function' &&
                        PerformanceObserver.supportedEntryTypes.includes('longtask');
                    if (longTaskSupported) {
                        longTaskObserver = new PerformanceObserver((records) =>
                            collectLongTasks(records.getEntries()),
                        );
                        longTaskObserver.observe({ entryTypes: ['longtask'] });
                    }
                    observer.observe(document.body, {
                        childList: true,
                        subtree: true,
                        attributes: true,
                        attributeFilter: ['data-highlighted', 'aria-selected'],
                    });
                };
                /**
                 * Removes the listener, disconnects the observer, and cancels the frame even if
                 * the workload is canceled.
                 */
                cancel = (): void => {
                    action.removeEventListener(eventType, begin, true);
                    observer.disconnect();
                    longTaskObserver?.disconnect();
                    longTaskObserver = null;
                    if (frame !== null) cancelAnimationFrame(frame);
                };
                action.addEventListener(eventType, begin, true);
            });
            target.iexVirtualSelectMeasurement = { result, cancel };
        },
        { actionSelector, eventType, readySelector, expectedText },
    );
}

/**
 * Retrieves the resolved promise before post-interaction locator or ARIA checks.
 * @param page The page after the trusted action.
 * @returns Time to the next frame and DOM size of the completed window.
 */
async function finishMeasurement(page: Page): Promise<VirtualSelectSample> {
    return page.evaluate(async () => {
        const target = window as VirtualSelectMeasurementWindow;
        const measurement = target.iexVirtualSelectMeasurement;
        if (!measurement) throw new Error('The Select workload has not been prepared.');
        try {
            return await measurement.result;
        } finally {
            measurement.cancel();
            delete target.iexVirtualSelectMeasurement;
        }
    });
}

/**
 * Records comparable raw browser measurements without assuming a frame rate budget.
 * @param info Context for this browser and production build.
 * @param kind The virtual list or the unchanged projected list used as a baseline.
 * @param samples Cold mount, opening, End navigation, or search measurements.
 */
async function attachMeasurements(
    info: TestInfo,
    kind: string,
    samples: Readonly<Record<string, VirtualSelectSample>>,
): Promise<void> {
    await info.attach(`select-${kind}-5000`, {
        body: JSON.stringify(
            {
                kind,
                count: 5000,
                browser: info.project.name,
                build: process.env['E2E_FIXTURE_BUILD'] ?? 'development',
                recordedAt: new Date().toISOString(),
                samples,
            },
            null,
            2,
        ),
        contentType: 'application/json',
    });
}

test('Select5000 bounds the DOM on cold mount, opening, and End navigation @performance', async ({
    page,
}, info) => {
    await openFixture(page);
    await page.locator('#virtual-remove').click();
    await expect(page.locator('ui-select')).toHaveCount(0);
    await prepareMeasurement(
        page,
        '#virtual-mount',
        'click',
        'ui-select-trigger button',
        'Вариант 4500',
    );
    await page.locator('#virtual-mount').click();
    const mount = await finishMeasurement(page);
    expect(mount.options).toBe(0);
    await page.mouse.move(0, 0);
    await prepareMeasurement(
        page,
        'ui-select-trigger button',
        'click',
        '[role="option"][aria-posinset="4501"]',
        'Вариант 4500',
    );
    await page.locator('ui-select-trigger button').click();
    const open = await finishMeasurement(page);
    await page.mouse.move(0, 0);
    const list = page.getByRole('listbox');
    await expect(list).toBeFocused();
    await expectActiveOption(list, 'Вариант 4500');
    await prepareMeasurement(
        page,
        '[role="listbox"]',
        'keydown',
        '[role="option"][aria-posinset="5000"][data-highlighted="true"]',
        'Вариант 4999',
    );
    await page.keyboard.press('End');
    const end = await finishMeasurement(page);
    await expectActiveOption(list, 'Вариант 4999');
    for (const sample of [open, end]) {
        expect(sample.options).toBeGreaterThan(0);
        expect(sample.options).toBeLessThan(100);
        expect(sample.popupNodes).toBeLessThan(600);
        expect(Number.isFinite(sample.actionToFrameMs)).toBe(true);
    }
    await attachMeasurements(info, 'virtual', { mount, open, end });
    await page.keyboard.press('Escape');
    await page.locator('#virtual-remove').click();
    await expect(
        page.locator('.cdk-overlay-pane, [role="option"], cdk-virtual-scroll-viewport'),
    ).toHaveCount(0);
});

test('Select5000 bounds the DOM when searching unmounted options @performance', async ({
    page,
}, info) => {
    await openFixture(page);
    await page.getByLabel('Включить поиск').check();
    await page.getByRole('combobox', { name: 'Виртуальный выбор', exact: true }).click();
    const search = page.locator('[data-ui-select-search-input]');
    await expect(search).toBeFocused();
    const samples: Record<string, VirtualSelectSample> = {};
    for (const query of ['4999', '4321']) {
        await prepareMeasurement(
            page,
            '[data-ui-select-search-input]',
            'input',
            '[role="option"][data-highlighted="true"]',
            `Вариант ${query}`,
        );
        await search.fill(query);
        const sample = await finishMeasurement(page);
        samples[`search${query}`] = sample;
        expect(sample.options).toBe(1);
        expect(sample.popupNodes).toBeLessThan(600);
        expect(Number.isFinite(sample.actionToFrameMs)).toBe(true);
        await expect(search).toBeFocused();
        await expectActiveOption(page.getByRole('listbox'), `Вариант ${query}`);
    }
    await attachMeasurements(info, 'virtual-search', samples);
    await search.press('Enter');
    await expect(page.getByTestId('virtual-value')).toHaveText('"4321"');
});

test('Select5000 measures the projected list baseline over the same trusted event interval @performance', async ({
    page,
}, info) => {
    test.setTimeout(90_000);
    await page.goto('/performance');
    await assertFixtureBuild(page);
    await page.getByLabel('Тип списка', { exact: true }).selectOption('select');
    // Resolve the target before observing it. The DOM marker leaves the baseline fixture intact.
    const mountButton = page.getByRole('button', { name: 'Показать 5000 пунктов', exact: true });
    await mountButton.evaluate((element) =>
        element.setAttribute('data-virtual-baseline-mount', ''),
    );
    await prepareMeasurement(
        page,
        '[data-virtual-baseline-mount]',
        'click',
        'ui-select-trigger button',
        'Выбор',
    );
    await mountButton.click();
    const mount = await finishMeasurement(page);
    await page.mouse.move(0, 0);
    await prepareMeasurement(
        page,
        'ui-select-trigger button',
        'click',
        '[role="option"][data-highlighted="true"]',
        'Пункт 0',
    );
    await page.locator('ui-select-trigger button').click();
    const open = await finishMeasurement(page);
    await page.mouse.move(0, 0);
    await page.locator('[role="option"]').first().focus();
    await prepareMeasurement(
        page,
        '[role="option"]',
        'keydown',
        'ui-select-item:last-child [role="option"][data-highlighted="true"]',
        'Пункт 4999',
    );
    await page.keyboard.press('End');
    const end = await finishMeasurement(page);
    expect(open.options).toBe(5000);
    expect(end.options).toBe(5000);
    await expect(page.locator('ui-select-item').last()).toHaveText('Пункт 4999');
    await attachMeasurements(info, 'projected-baseline', { mount, open, end });
});
