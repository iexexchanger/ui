import { expect, test, type Page } from '@playwright/test';

/**
 * Collects runtime errors and Angular messages from initial load through the end of the scenario.
 * @param page The page that will load the server-rendered markup.
 */
function observeErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    return errors;
}

/**
 * Pauses application module loading while the test interacts with server-rendered HTML.
 * @param page The page before navigation to the adapters route.
 * @returns A callback that resumes loading and is safe to call again in finally.
 */
async function pauseHydration(page: Page): Promise<() => void> {
    let release = (): void => undefined;
    const scripts = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.m?js(?:\?.*)?$/, async (route) => {
        await scripts;
        await route.continue();
    });
    return release;
}

/**
 * Exercises the early click path separately from the listeners installed after hydration.
 */
test('a toggle pressed before hydration changes once and accepts the next click', async ({ page }) => {
    const errors = observeErrors(page);
    const release = await pauseHydration(page);
    try {
        await page.goto('/ssr', { waitUntil: 'commit' });
        const toggle = page.getByRole('button', { name: 'SSR second toggle', exact: true });
        await toggle.press('Enter');
        await expect(toggle).toHaveAttribute('aria-pressed', 'false');
        release();
        await expect(page.locator('#ssr-fixture')).toHaveAttribute('data-hydrated', 'ready');
        await page.getByRole('button', { name: 'Close SSR dialog', exact: true }).click();
        await expect(toggle).toHaveAttribute('aria-pressed', 'true');
        await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed', 'false');
        expect(errors).toEqual([]);
    } finally {
        release();
    }
});

/**
 * Pressing the server-rendered button must open exactly one Popover when Angular replays queued
 * events. No portal should exist before the modules start.
 */
test('one Enter keypress before hydration opens the responsive panel', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    const errors = observeErrors(page);
    const release = await pauseHydration(page);
    try {
        await page.goto('/interaction-adapters', { waitUntil: 'commit' });
        const fixture = page.locator('#interaction-adapters');
        const trigger = page.getByRole('button', { name: 'Фильтры' });
        const panel = page.getByRole('dialog', { name: 'Настройки фильтра' });
        await expect(fixture).toHaveAttribute('data-hydrated', 'pending');
        await trigger.press('Enter');
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await expect(panel).toHaveCount(0);

        release();
        await expect(fixture).toHaveAttribute('data-hydrated', 'ready');
        await expect(panel).toBeVisible();
        await expect(panel.locator('[data-fixture-mode="popover"]')).toBeVisible();
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        await page.keyboard.press('Escape');
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await expect(trigger).toBeFocused();
        expect(errors).toEqual([]);
    } finally {
        release();
    }
});

/**
 * Delays browser modules until the initial button and input have been inspected. Mobile hydration
 * must reuse both nodes. Closed panels must preserve the original HTML without mounting a portal
 * or requesting options.
 */
test('the responsive panel and file input reuse server nodes until the first open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const errors = observeErrors(page);
    const lookups: string[] = [];
    page.on('request', (request) => {
        if (new URL(request.url()).pathname === '/fixture-data/cities') lookups.push(request.url());
    });
    const release = await pauseHydration(page);
    try {
        await page.goto('/interaction-adapters', { waitUntil: 'commit' });
        const fixture = page.locator('#interaction-adapters');
        const trigger = page.getByRole('button', { name: 'Фильтры' });
        const panel = page.getByRole('dialog', { name: 'Настройки фильтра' });
        await expect(fixture).toHaveAttribute('data-hydrated', 'pending');
        await expect(trigger).toHaveCount(1);
        await expect(panel).toHaveCount(0);
        const original = await fixture.evaluateHandle((element) => ({
            trigger: element.querySelector('button[uiResponsiveOverlayTrigger]'),
            files: element.querySelector('#fixture-files'),
        }));
        try {
            release();
            await expect(fixture).toHaveAttribute('data-hydrated', 'ready');
            expect(
                await original.evaluate(({ trigger, files }) =>
                    Boolean(
                        trigger &&
                        trigger === document.querySelector('button[uiResponsiveOverlayTrigger]') &&
                        files &&
                        files === document.querySelector('#fixture-files'),
                    ),
                ),
            ).toBe(true);
            await expect(panel).toHaveCount(0);
            expect(lookups).toEqual([]);
            await trigger.press('Enter');
            await expect(panel).toBeVisible();
            await expect(panel).toHaveAttribute('aria-modal', 'true');
            await expect(panel.locator('[data-fixture-mode="drawer"]')).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(trigger).toBeFocused();
            expect(errors).toEqual([]);
        } finally {
            await original.dispose();
        }
    } finally {
        release();
    }
});

/**
 * Hold every client module until the native trigger was pressed. A late listener cannot
 * recover this click unless the component registered the event in server markup.
 */
for (const title of ['Image gallery', 'Filters']) {
    test(`an early click opens ${title} once and still permits a second activation`, async ({ page }) => {
        await page.setViewportSize({ width: 390, height: 844 });
        const errors = observeErrors(page);
        const release = await pauseHydration(page);
        try {
            await page.goto('/mobile-workspace', { waitUntil: 'commit' });
            const trigger = page.getByRole('button', { name: title, exact: true });
            const panel = page.getByRole('dialog', { name: title, exact: true });
            const id = await trigger.getAttribute('id');
            expect(id).toBeTruthy();
            await trigger.click();
            await expect(trigger).toHaveAttribute('aria-expanded', 'false');
            release();
            await expect(page.locator('#host-theme')).toHaveText('dark');
            await expect(panel).toBeVisible();
            // A modal drawer makes its trigger inert. Read the original SSR ID while
            // the trigger is intentionally absent from the accessibility tree.
            await expect(page.locator('[id="' + id + '"]')).toHaveAttribute('aria-expanded', 'true');
            await page.keyboard.press('Escape');
            await expect(panel).toBeHidden();
            await expect(trigger).toBeFocused();
            await trigger.click();
            await expect(panel).toBeVisible();
            await page.keyboard.press('Escape');
            await expect(panel).toBeHidden();
            expect(errors).toEqual([]);
        } finally {
            release();
        }
    });
}

/**
 * Keyboard replay runs outside the browser dispatch phase. End must still select the
 * last value, while a later live Home key must suppress native scrolling as usual.
 */
test('an early End key selects the last wheel value without replay errors', async ({ page }) => {
    const errors = observeErrors(page);
    const release = await pauseHydration(page);
    try {
        await page.goto('/mobile-workspace', { waitUntil: 'commit' });
        const wheel = page.getByRole('listbox', { name: 'Delivery time' });
        await wheel.press('End');
        await expect(page.locator('#time')).toHaveText('09:00');
        release();
        await expect(page.locator('#host-theme')).toHaveText('dark');
        await expect(page.locator('#time')).toHaveText('15:00');
        await wheel.press('Home');
        await expect(page.locator('#time')).toHaveText('09:00');
        expect(errors).toEqual([]);
    } finally {
        release();
    }
});
