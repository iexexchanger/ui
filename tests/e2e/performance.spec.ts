import { expect, test } from '@playwright/test';
import type { Page, TestInfo } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { assertFixtureBuild } from './fixture';

/**
 * Browser metrics for one workload. elapsedMs includes test orchestration. keyToFrameMs covers the
 * trusted End keypress, the highlight update, and the next frame.
 */
interface BrowserSample {
    readonly label: string;
    readonly elapsedMs: number;
    readonly domNodes: number;
    readonly heapBytes: number | null;
    readonly workloadFrameCount: number;
    readonly workloadFrameP50Ms: number | null;
    readonly workloadFrameP95Ms: number | null;
    readonly postActionFrameCount: number;
    readonly postActionFrameP50Ms: number | null;
    readonly postActionFrameP95Ms: number | null;
    readonly longTasks: readonly number[];
    readonly longTaskSupported: boolean;
    readonly keyToFrameMs?: number;
}

interface ObservedPerformance extends Performance {
    readonly memory?: { readonly usedJSHeapSize: number };
}

/**
 * Tracks the current page’s active measurements and their cleanup callbacks.
 */
interface ObservationWindow extends Window {
    iexSelectEndMeasurement?: {
        readonly result: Promise<number>;
        readonly cancel: () => void;
    };
    iexPerformanceObservation?: {
        started: number;
        longTasks: number[];
        observer: PerformanceObserver | null;
        frames: number[];
        raf: number | null;
    };
}

/**
 * Finds the DOM target before timing a trusted End keypress. The promise resolves after Angular
 * updates the highlight and the next frame runs. Playwright’s accessible-name lookup stays outside
 * the interval.
 *
 * @param page A page with a large Select mounted.
 */
async function prepareSelectEndMeasurement(page: Page): Promise<void> {
    await page
        .locator('ui-select-item [role="option"]')
        .last()
        .evaluate((element) => {
            const target = window as ObservationWindow;
            target.iexSelectEndMeasurement?.cancel();
            let cancel = (): void => {};
            const result = new Promise<number>((resolve) => {
                let started: number | null = null;
                let frame: number | null = null;
                const observer = new MutationObserver(() => {
                    if (started === null || element.getAttribute('data-highlighted') !== 'true') {
                        return;
                    }
                    observer.disconnect();
                    frame = requestAnimationFrame(() => {
                        frame = null;
                        if (started !== null) {
                            const elapsed = performance.now() - started;
                            cleanup();
                            resolve(elapsed);
                        }
                    });
                });
                /**
                 * Starts timing before the Select handler runs and accepts only a trusted End
                 * event.
                 */
                const onKeydown = (event: KeyboardEvent): void => {
                    if (!event.isTrusted || event.key !== 'End' || started !== null) {
                        return;
                    }
                    started = performance.now();
                    observer.observe(element, {
                        attributes: true,
                        attributeFilter: ['data-highlighted'],
                    });
                };
                /**
                 * Removes listeners and cancels the pending frame on completion or cancellation.
                 */
                const cleanup = (): void => {
                    observer.disconnect();
                    document.removeEventListener('keydown', onKeydown, true);
                    if (frame !== null) {
                        cancelAnimationFrame(frame);
                        frame = null;
                    }
                };
                cancel = cleanup;
                document.addEventListener('keydown', onKeydown, true);
            });
            target.iexSelectEndMeasurement = { result, cancel };
        });
}

/**
 * Reads the browser promise without polling locators during measurement.
 *
 * @param page A page prepared to time the End key.
 * @returns Milliseconds from trusted keydown to the frame after the highlight changes.
 */
async function finishSelectEndMeasurement(page: Page): Promise<number> {
    return page.evaluate(async () => {
        const target = window as ObservationWindow;
        const measurement = target.iexSelectEndMeasurement;
        if (!measurement) {
            throw new Error('The End key measurement has not been prepared.');
        }
        try {
            return await measurement.result;
        } finally {
            measurement.cancel();
            delete target.iexSelectEndMeasurement;
        }
    });
}

async function startObservation(page: Page): Promise<void> {
    await page.evaluate(async () => {
        const target = window as ObservationWindow;
        target.iexPerformanceObservation?.observer?.disconnect();
        const previousFrame = target.iexPerformanceObservation?.raf;
        if (previousFrame !== undefined && previousFrame !== null)
            cancelAnimationFrame(previousFrame);
        const longTasks: number[] = [];
        const supported = PerformanceObserver.supportedEntryTypes.includes('longtask');
        const observer = supported
            ? new PerformanceObserver((records) => {
                  longTasks.push(...records.getEntries().map((entry) => entry.duration));
              })
            : null;
        const observation = {
            started: performance.now(),
            longTasks,
            observer,
            frames: [] as number[],
            raf: null as number | null,
        };
        target.iexPerformanceObservation = observation;
        // Start rAF and wait for the first frame boundary before acting. Otherwise a long action
        // could finish before the first sample and disappear from the frame cadence.
        await new Promise<void>((ready) => {
            let previous: number | null = null;
            const recordFrame = (timestamp: number): void => {
                if (previous !== null) observation.frames.push(timestamp - previous);
                else ready();
                previous = timestamp;
                observation.raf = requestAnimationFrame(recordFrame);
            };
            observation.raf = requestAnimationFrame(recordFrame);
        });
        observation.started = performance.now();
        observer?.observe({ entryTypes: ['longtask'] });
    });
}

async function sample(page: Page, label: string, frameCount = 12): Promise<BrowserSample> {
    return page.evaluate(
        async ({ sampleLabel, framesToRead }) => {
            const target = window as ObservationWindow;
            const observation = target.iexPerformanceObservation;
            if (!observation) throw new Error('Performance observation has not started.');
            const elapsedMs = performance.now() - observation.started;
            // End the interval at the first repaint after the action. A remote evaluation can
            // arrive before rAF and miss a frame delayed by a long task.
            await new Promise<number>((resolve) => requestAnimationFrame(resolve));
            if (observation.raf !== null) cancelAnimationFrame(observation.raf);
            observation.raf = null;
            observation.longTasks.push(
                ...(observation.observer?.takeRecords() ?? []).map((entry) => entry.duration),
            );
            observation.observer?.disconnect();
            const workloadFrames = [...observation.frames].sort((left, right) => left - right);
            // A long JavaScript task can finish just before sampling. Report null when fewer than
            // two complete frame intervals are available. Zero would imply an actual measurement.
            const percentile = (frames: readonly number[], quantile: number): number | null =>
                frames.length < 2
                    ? null
                    : (frames[Math.ceil(frames.length * quantile) - 1] ?? null);
            const postActionFrames: number[] = [];
            let previous = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
            for (let index = 0; index < framesToRead; index += 1) {
                const next = await new Promise<number>((resolve) => requestAnimationFrame(resolve));
                postActionFrames.push(next - previous);
                previous = next;
            }
            postActionFrames.sort((left, right) => left - right);
            return {
                label: sampleLabel,
                elapsedMs,
                domNodes: document.querySelectorAll('*').length,
                heapBytes: (performance as ObservedPerformance).memory?.usedJSHeapSize ?? null,
                workloadFrameCount: workloadFrames.length,
                workloadFrameP50Ms: percentile(workloadFrames, 0.5),
                workloadFrameP95Ms: percentile(workloadFrames, 0.95),
                postActionFrameCount: postActionFrames.length,
                postActionFrameP50Ms: percentile(postActionFrames, 0.5),
                postActionFrameP95Ms: percentile(postActionFrames, 0.95),
                longTasks: observation.longTasks,
                longTaskSupported: PerformanceObserver.supportedEntryTypes.includes('longtask'),
            };
        },
        { sampleLabel: label, framesToRead: frameCount },
    );
}

/**
 * Writes the current metrics and measurement limits to the Playwright report and JSON.
 *
 * @param info Context of the completed browser test.
 * @param samples Metrics for actions that actually ran.
 */
async function attachSamples(info: TestInfo, samples: readonly BrowserSample[]): Promise<void> {
    const report = JSON.stringify(
        {
            project: info.project.name,
            testId: info.testId,
            testTitle: info.title,
            kind: 'measurements',
            recordedAt: new Date().toISOString(),
            environment: `Playwright headless verification application (${process.env['E2E_FIXTURE_BUILD'] ?? 'development'} build)`,
            limitations: [
                'elapsedMs measures end-to-end latency, including Playwright waits. It does not isolate CPU time.',
                'keyToFrameMs runs from a trusted End keypress through the Angular highlight update to the next frame. It excludes locator and ARIA lookups. GPU paint time is not isolated.',
                'workloadFrame* covers the action itself. Percentiles are null with fewer than two complete intervals.',
                'postActionFrame* covers a separate rAF window after the action. GPU paint and compositing costs are not measured separately.',
                'heapBytes and longtask require browser support for the corresponding APIs.',
                'See performance-summary.json for the final result and run coverage. Individual files contain measurements and recordedAt.',
            ],
            samples,
        },
        null,
        2,
    );
    // The ignored artifact persists across subsequent functional E2E runs.
    const directory = resolve('dist/performance');
    await mkdir(directory, { recursive: true });
    await writeFile(
        resolve(directory, `${info.project.name}-${samples[0]?.label ?? 'sample'}.json`),
        report,
    );
    await info.attach('browser-performance.json', {
        body: report,
        contentType: 'application/json',
    });
}

test.beforeEach(async ({ page }) => {
    await page.goto('/performance');
    await expect(page.getByRole('heading', { name: 'Измерение производительности' })).toBeVisible();
    await assertFixtureBuild(page);
});

for (const kind of ['command', 'command-separated', 'combobox', 'select'] as const) {
    for (const count of [1000, 5000]) {
        test(`${kind}: ${count} mounted DOM items @performance`, async ({ page }, info) => {
            test.setTimeout(90_000);
            await page.getByLabel('Тип списка').selectOption(kind);
            await startObservation(page);
            await page.getByRole('button', { name: `Показать ${count} пунктов` }).click();
            if (kind === 'combobox')
                await page.getByRole('combobox', { name: 'Поиск Combobox' }).click();
            if (kind === 'select')
                await page.getByRole('combobox', { name: 'Большой Select' }).click();
            await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(count);
            if (kind === 'command-separated') {
                await expect(page.locator('ui-command-separator:visible')).toHaveCount(
                    Math.floor((count - 1) / 10),
                );
            }
            const samples = [await sample(page, `${kind}-${count}-mount`)];
            const search = page.getByRole(kind === 'select' ? 'button' : 'combobox', {
                name:
                    kind === 'command' || kind === 'command-separated'
                        ? 'Поиск Command'
                        : kind === 'combobox'
                          ? 'Поиск Combobox'
                          : 'Большой Select',
            });
            if (kind === 'select') {
                await prepareSelectEndMeasurement(page);
            }
            await startObservation(page);
            let keyToFrameMs: number | undefined;
            if (kind === 'select') {
                await page.keyboard.press('End');
                keyToFrameMs = await finishSelectEndMeasurement(page);
            } else {
                await search.fill(`Пункт ${count - 1}`);
                await expect(page.getByRole('listbox').getByRole('option')).toHaveCount(1);
                await expect(page.getByRole('listbox').getByRole('option')).toHaveText(
                    `Пункт ${count - 1}`,
                );
                if (kind === 'command-separated') {
                    await expect(page.locator('ui-command-separator:visible')).toHaveCount(0);
                }
            }
            const actionSample = await sample(page, `${kind}-${count}-search-or-end`);
            samples.push(
                keyToFrameMs === undefined ? actionSample : { ...actionSample, keyToFrameMs },
            );
            if (kind === 'select') {
                const lastOption = page.locator('ui-select-item [role="option"]').last();
                await expect(lastOption).toHaveAttribute('data-highlighted', 'true');
                await expect(lastOption).toHaveText(`Пункт ${count - 1}`);
            }
            await page.keyboard.press('Escape');
            await page.getByRole('button', { name: 'Удалить список' }).click();
            await expect(
                page.locator('ui-command-item, ui-combobox-item, ui-select-item'),
            ).toHaveCount(0);
            // The broad limit catches hangs. Tighter budgets require a stable CI baseline.
            for (const result of samples) expect(result.elapsedMs).toBeLessThan(60_000);
            await attachSamples(info, samples);
        });
    }
}

test('streaming and prepending preserve the reading position across 1,000 messages @performance', async ({
    page,
}, info) => {
    await startObservation(page);
    await page.getByRole('button', { name: 'Показать 1000 сообщений' }).click();
    const viewport = page.locator('ui-message-scroller-viewport');
    await expect(page.locator('ui-message-scroller-item')).toHaveCount(1001);
    await expect
        .poll(() =>
            viewport.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight),
        )
        .toBeLessThan(10);
    const samples = [await sample(page, 'messages-1000-mount')];
    const stream = page.locator('ui-message-scroller-item[data-message-id="stream"]');
    await expect(stream).toHaveText('Ответ');
    await startObservation(page);
    for (let index = 0; index < 25; index += 1) {
        await page.getByRole('button', { name: 'Добавить фрагмент' }).click();
        // Each click must change the DOM or the test may silently measure a no-op.
        await expect(stream).toHaveText('Ответ' + ' Следующий фрагмент ответа.'.repeat(index + 1));
    }
    await expect
        .poll(() =>
            viewport.evaluate((node) => node.scrollHeight - node.scrollTop - node.clientHeight),
        )
        .toBeLessThan(10);
    samples.push(await sample(page, 'messages-stream-25-fragments'));
    await viewport.evaluate((node) => {
        node.scrollTop = 500;
    });
    const anchor = await viewport.evaluate((node) => {
        const edge = node.getBoundingClientRect().top;
        const first = Array.from(node.querySelectorAll('ui-message-scroller-item')).find(
            (item) => item.getBoundingClientRect().bottom > edge,
        );
        if (!first) throw new Error('No visible message found.');
        return {
            id: first.getAttribute('data-message-id'),
            text: first.textContent,
            offset: first.getBoundingClientRect().top - edge,
        };
    });
    await startObservation(page);
    await page.getByRole('button', { name: 'Добавить 100 старых сообщений' }).click();
    await expect(page.locator('ui-message-scroller-item')).toHaveCount(1101);
    await expect
        .poll(() =>
            viewport.evaluate((node, original) => {
                const item = Array.from(node.querySelectorAll('ui-message-scroller-item')).find(
                    (candidate) => candidate.textContent === original.text,
                );
                return item
                    ? Math.abs(
                          item.getBoundingClientRect().top -
                              node.getBoundingClientRect().top -
                              original.offset,
                      )
                    : 10_000;
            }, anchor),
        )
        .toBeLessThan(3);
    samples.push(await sample(page, 'messages-prepend-100'));
    await attachSamples(info, samples);
});

test('30 overlay cycles release all panels and page scroll locks @performance', async ({
    page,
}, info) => {
    test.setTimeout(90_000);
    const before = await page.locator('*').count();
    await startObservation(page);
    for (let index = 0; index < 30; index += 1) {
        await page.getByRole('button', { name: 'Нагрузочный диалог', exact: true }).click();
        await expect(page.getByRole('dialog', { name: 'Повторное открытие' })).toBeVisible();
        await page.getByRole('button', { name: 'Закрыть нагрузочный диалог' }).click();
        await expect(page.getByRole('dialog', { name: 'Повторное открытие' })).not.toBeVisible();
    }
    await expect(page.locator('.cdk-overlay-pane, .cdk-overlay-backdrop, [inert]')).toHaveCount(0);
    await expect(page.locator('html')).not.toHaveClass(/cdk-global-scrollblock/);
    const result = await sample(page, 'overlay-30-cycles');
    expect(result.domNodes).toBeLessThanOrEqual(before + 10);
    await attachSamples(info, [result]);
});

test('blur and will-change are measured separately under the same workload @performance', async ({
    page,
}, info) => {
    const samples: BrowserSample[] = [];
    for (const [mode, button] of [
        ['none', 'Эффекты выключены'],
        ['blur', 'Только blur'],
        ['will-change', 'Только will-change'],
        ['none-repeat', 'Эффекты выключены'],
    ] as const) {
        await page.getByRole('button', { name: button }).click();
        const effects = page.getByLabel('Контрольные эффекты');
        const expectedMode = mode === 'none-repeat' ? 'none' : mode;
        await effects.scrollIntoViewIfNeeded();
        await expect(effects).toHaveAttribute('data-effects', expectedMode);
        // Verify that every row has the intended effect before starting the A/B measurement.
        await expect
            .poll(() =>
                effects.locator(':scope > div').evaluateAll((rows) =>
                    rows.map((row) => {
                        const style = getComputedStyle(row);
                        return {
                            backdropFilter: style.backdropFilter,
                            willChange: style.willChange,
                        };
                    }),
                ),
            )
            .toEqual(
                Array.from({ length: 5 }, () => ({
                    backdropFilter: expectedMode === 'blur' ? 'blur(8px)' : 'none',
                    willChange: expectedMode === 'will-change' ? 'transform' : 'auto',
                })),
            );
        await startObservation(page);
        samples.push(await sample(page, `css-${mode}`, 60));
    }
    // Keep both sets of measurements in the report. Noise from a headless GPU should not drive
    // automatic UI changes.
    for (const result of samples) {
        expect(result.postActionFrameCount).toBe(60);
        expect(Number.isFinite(result.postActionFrameP95Ms)).toBe(true);
    }
    await attachSamples(info, samples);
});
