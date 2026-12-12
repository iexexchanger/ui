import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/sonner');
    await assertFixtureBuild(page);
});

test('Toast and Sonner each deliver messages only to their own outlet', async ({ page }) => {
    await page.getByTestId('toast-origin').click();
    await page.getByTestId('sonner-show').click();
    await page.getByTestId('sonner-canvas').click();
    for (const [channel, text] of [
        ['', 'Обычный Toast'],
        ['sonner', 'تم الحفظ بنجاح'],
        ['canvas', 'Сообщение Canvas'],
    ]) {
        const frame = page.locator(`[data-ui-toaster-frame][data-toaster-id="${channel}"]`);
        await expect(frame.locator('ui-toast-item')).toHaveCount(1);
        await expect(frame).toContainText(text ?? '');
    }
    await expect(page.getByTestId('notification-counts')).toHaveText(
        '{"toast":1,"sonner":1,"canvas":1,"loading":0}',
    );
});

test('a narrow RTL Sonner keeps the status icon clear of the close button', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 780 });
    await page.getByTestId('sonner-show').click();
    const frame = page.locator('[data-ui-toaster-frame][data-toaster-id="sonner"]');
    const icon = frame.locator('[data-ui-toast-icon]');
    const close = frame.locator('[data-ui-toast-close]');
    await expect(icon).toBeVisible();
    await expect(close).toBeVisible();
    const iconBounds = await icon.boundingBox();
    const closeBounds = await close.boundingBox();
    if (!iconBounds || !closeBounds) {
        throw new Error('Missing bounds for the Sonner icon or close button.');
    }
    const horizontalOverlap =
        Math.min(iconBounds.x + iconBounds.width, closeBounds.x + closeBounds.width) -
        Math.max(iconBounds.x, closeBounds.x);
    const verticalOverlap =
        Math.min(iconBounds.y + iconBounds.height, closeBounds.y + closeBounds.height) -
        Math.max(iconBounds.y, closeBounds.y);
    expect(horizontalOverlap <= 0 || verticalOverlap <= 0).toBe(true);
    await close.click();
    await expect(frame.locator('ui-toast-item:not(.ui-toast-leave)')).toHaveCount(0);
});

test('destroying Toast preserves the user’s external focus target', async ({ page }) => {
    await page.getByTestId('toast-origin').click();
    // A zoneless render can finish after the click. Wait for the card before pressing F6.
    await expect(
        page.locator('[data-ui-toaster-frame][data-toaster-id=""] ui-toast-item'),
    ).toBeVisible();
    await page.keyboard.press('F6');
    await expect
        .poll(() =>
            page.evaluate(() =>
                Boolean(
                    document.activeElement?.closest('[data-ui-toaster-frame][data-toaster-id=""]'),
                ),
            ),
        )
        .toBe(true);
    const destroy = page.getByTestId('toast-destroy');
    await destroy.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator('[data-ui-toaster-frame][data-toaster-id=""]')).toHaveCount(0);
    await expect(destroy).toBeFocused();
});

test('a promise renderer error clears loading and propagates to the caller', async ({
    page,
}) => {
    await page.getByTestId('toast-renderer-error').click();
    await expect(page.getByTestId('renderer-result')).toHaveText('renderer-error-handled');
    await expect(page.getByTestId('notification-counts')).toHaveText(
        '{"toast":0,"sonner":0,"canvas":0,"loading":0}',
    );
    await expect(page.locator('ui-toast-item:not(.ui-toast-leave)')).toHaveCount(0);
});

test('dismissible=false keeps a programmatically controlled operation open after Escape', async ({
    page,
}) => {
    await page.getByTestId('sonner-fixed').click();
    const frame = page.locator('[data-ui-toaster-frame][data-toaster-id="sonner"]');
    await expect(frame).toContainText('Выполняется операция');
    await expect(frame.locator('[data-ui-toast-close]')).toHaveCount(0);
    await page.keyboard.press('Alt+t');
    await page.keyboard.press('Escape');
    await expect(frame.locator('ui-toast-item')).toHaveCount(1);
    await page.getByTestId('toast-clear').click();
    await expect(page.getByTestId('notification-counts')).toHaveText(
        '{"toast":0,"sonner":0,"canvas":0,"loading":0}',
    );
});

test('10,000 Toast messages limit the DOM to the visible stack @performance', async ({ page }, info) => {
    await page.getByTestId('toast-burst').click();
    await expect(page.getByTestId('notification-counts')).toHaveText(
        '{"toast":10000,"sonner":0,"canvas":0,"loading":0}',
    );
    const frame = page.locator('[data-ui-toaster-frame][data-toaster-id=""]');
    // Three visible cards and one hidden reserve card allow the stack to advance.
    await expect(frame.locator('ui-toast-item')).toHaveCount(4);
    const elapsedMs = Number(await page.getByTestId('burst-time').textContent());
    expect(Number.isFinite(elapsedMs)).toBe(true);
    await info.attach('toast-10000-enqueue', {
        body: JSON.stringify({ count: 10_000, elapsedMs }),
        contentType: 'application/json',
    });
    await page.getByTestId('toast-clear').click();
    await expect(page.getByTestId('notification-counts')).toHaveText(
        '{"toast":0,"sonner":0,"canvas":0,"loading":0}',
    );
});

/**
 * Captures native intervals created after hydration, including RxJS deadlines and progress
 * updates. Framework timeouts and animation frames fall outside the engine’s resource budget.
 */
interface FiniteToastTimerSnapshot {
    readonly active: number;
    readonly peak: number;
    readonly delays: readonly number[];
}

/**
 * Instrumentation stays on the E2E page and restores the original browser APIs.
 */
interface FiniteToastTimerProbe {
    readonly snapshot: () => FiniteToastTimerSnapshot;
    readonly restore: () => void;
}

/**
 * Instruments setInterval and clearInterval after startup. RxJS timers also use intervals. Queue
 * length must not multiply these resources.
 */
async function installFiniteToastTimerProbe(page: Page): Promise<void> {
    await page.evaluate(() => {
        const target = window as Window & { __iexFiniteToastTimers?: FiniteToastTimerProbe };
        const nativeSet = target.setInterval;
        const nativeClear = target.clearInterval;
        const active = new Map<number, number>();
        let peak = 0;
        target.setInterval = (
            handler: TimerHandler,
            delay?: number,
            ...args: unknown[]
        ): number => {
            const id = nativeSet.call(target, handler, delay, ...args);
            active.set(id, delay ?? 0);
            peak = Math.max(peak, active.size);
            return id;
        };
        target.clearInterval = (id?: number): void => {
            if (id !== undefined) active.delete(id);
            nativeClear.call(target, id);
        };
        target.__iexFiniteToastTimers = {
            snapshot: (): FiniteToastTimerSnapshot => ({
                active: active.size,
                peak,
                delays: [...active.values()].sort((first, second) => first - second),
            }),
            restore: (): void => {
                target.setInterval = nativeSet;
                target.clearInterval = nativeClear;
                delete target.__iexFiniteToastTimers;
            },
        };
    });
}

/**
 * Reads the resource snapshot without accessing private Angular engine fields.
 */
async function finiteToastTimers(page: Page): Promise<FiniteToastTimerSnapshot> {
    return page.evaluate(() => {
        const target = window as Window & { __iexFiniteToastTimers?: FiniteToastTimerProbe };
        if (!target.__iexFiniteToastTimers)
            throw new Error('Native timer instrumentation is missing.');
        return target.__iexFiniteToastTimers.snapshot();
    });
}

/**
 * Reads the public progress indicator in the DOM so CSS interpolation cannot affect clock
 * assertions.
 */
async function finiteToastProgress(card: Locator): Promise<number> {
    return card.locator('[data-ui-toast-progress]').evaluate((element): number => {
        if (!(element instanceof HTMLElement)) return Number.NaN;
        return Number(/scaleX\(([\d.]+)\)/.exec(element.style.transform)?.[1]);
    });
}

test('1,000 timed Toast messages keep timer counts bounded and preserve pause and progress on promotion @performance', async ({
    page,
}, info) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.getByTestId('sonner-client-ready')).toHaveText('ready');
    // Install the clock after hydration. Explicit scheduler steps keep Angular rendering,
    // ResizeObserver, and native pointer events active without sleeps.
    const epoch = Date.UTC(2026, 0, 1);
    await page.clock.install({ time: new Date(epoch) });
    await page.clock.pauseAt(new Date(epoch + 1000));
    await installFiniteToastTimerProbe(page);
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    const frame = page.locator('[data-ui-toaster-frame][data-toaster-id=""]');
    const front = frame.locator('ui-toast-item[data-limited="false"]:not(.ui-toast-leave)').first();
    const samples: Array<{
        readonly stage: string;
        readonly timers: FiniteToastTimerSnapshot;
        readonly progress: number;
    }> = [];

    /**
     * Records a completed phase and the progress value visible in the DOM.
     */
    const capture = async (stage: string): Promise<FiniteToastTimerSnapshot> => {
        const timers = await finiteToastTimers(page);
        samples.push({ stage, timers, progress: await finiteToastProgress(front) });
        return timers;
    };

    try {
        await page.getByTestId('toast-finite-burst').focus();
        await page.keyboard.press('Enter');
        await page.clock.runFor(200);
        await expect(page.getByTestId('notification-counts')).toHaveText(
            '{"toast":1000,"sonner":0,"canvas":0,"loading":0}',
        );
        await expect(frame.locator('ui-toast-item:not(.ui-toast-leave)')).toHaveCount(4);
        await expect(
            frame.locator('ui-toast-item[data-limited="false"]:not(.ui-toast-leave)'),
        ).toHaveCount(3);
        await expect(front).toBeVisible();
        const bounds = await front.boundingBox();
        expect(bounds && bounds.width > 0 && bounds.height > 0).toBe(true);
        const queued = await capture('1000-finite');
        expect(queued.active).toBe(2);
        expect(queued.peak).toBeLessThanOrEqual(2);
        const running = await finiteToastProgress(front);
        expect(running).toBeGreaterThan(0);
        expect(running).toBeLessThan(1);

        await front.hover();
        await page.clock.runFor(50);
        const paused = await finiteToastProgress(front);
        expect((await capture('hover-pause')).active).toBe(0);
        await page.clock.runFor(500);
        expect(await finiteToastProgress(front)).toBe(paused);

        await page.getByTestId('toast-clear').hover();
        // Leaving the stack starts a 100 ms grace period. Afterward only the nearest deadline and
        // visible progress intervals should remain.
        await page.clock.runFor(300);
        expect((await capture('resume')).active).toBe(2);
        expect(await finiteToastProgress(front)).toBeLessThan(paused);

        await page.getByTestId('toast-finite-dismiss').focus();
        await page.keyboard.press('Enter');
        await page.clock.runFor(50);
        await expect(page.getByTestId('notification-counts')).toHaveText(
            '{"toast":999,"sonner":0,"canvas":0,"loading":0}',
        );
        await expect(front).toContainText('Конечная задача 998');
        const promoted = await finiteToastProgress(front);
        expect(promoted).toBeGreaterThan(0);
        expect(promoted).toBeLessThan(0.99);
        expect((await capture('promoted')).active).toBe(2);
        await page.clock.runFor(300);
        expect(await finiteToastProgress(front)).toBeLessThan(promoted);

        await page.getByTestId('toast-clear').focus();
        await page.keyboard.press('Enter');
        await page.clock.runFor(50);
        await expect(page.getByTestId('notification-counts')).toHaveText(
            '{"toast":0,"sonner":0,"canvas":0,"loading":0}',
        );
        const cleared = await finiteToastTimers(page);
        expect(cleared.active).toBe(0);
        expect(errors).toEqual([]);
        await info.attach('toast-1000-finite-resources', {
            body: JSON.stringify({ count: 1000, samples, cleared, pageErrors: errors }),
            contentType: 'application/json',
        });
    } finally {
        await page.evaluate(() => {
            const target = window as Window & { __iexFiniteToastTimers?: FiniteToastTimerProbe };
            target.__iexFiniteToastTimers?.restore();
        });
    }
});
