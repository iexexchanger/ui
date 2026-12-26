import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/contracts');
    await assertFixtureBuild(page);
});

test('a touch on the combobox arrow opens the list and commits a result', async ({ page }) => {
    const country = page.locator('ui-combobox[name="country"]');
    await country.locator('ui-combobox-input button[aria-expanded]').tap();
    const option = page.getByRole('option', { name: 'Россия', exact: true });
    await expect(option).toBeVisible({ timeout: 3000 });
    if ((page.viewportSize()?.width ?? 0) < 768) {
        const editor = page.locator('[data-ui-presentation="fullscreen"] input[role="combobox"]');
        await expect(editor).toBeFocused();
        await editor.fill('Рос');
        await expect(page.getByRole('option', { name: 'ОАЭ' })).toBeHidden();
    }
    await option.tap();
    const input = country.locator('input[role="combobox"]');
    await expect(input).toHaveValue('Россия');
    await country.getByRole('button', { name: 'Очистить выбор' }).tap();
    await expect(input).toHaveValue('');
    await expect(country.locator('button[aria-expanded]')).toHaveAttribute(
        'aria-expanded',
        'false',
    );
    await expect(page.locator('ui-combobox-list')).toHaveCount(0);
    await expect(input).toBeFocused();
});

test('a compact select uses a named drawer and a tablet keeps an anchored list', async ({
    page,
}) => {
    const button = page.locator('ui-select[name="currency"] button[role="combobox"]');
    await button.tap();
    const list = page.getByRole('listbox');
    await expect(list).toBeVisible();
    if ((page.viewportSize()?.width ?? 0) < 768) {
        const dialog = page.getByRole('dialog', { name: 'Валюта' });
        await expect(dialog).toBeVisible({ timeout: 3000 });
        await expect(dialog.getByRole('listbox')).toBeVisible();
        await expect(button).toHaveAttribute('aria-haspopup', 'dialog');
    } else {
        await expect(button).toHaveAttribute('aria-haspopup', 'listbox');
    }
    await page.getByRole('option', { name: 'Евро', exact: true }).tap();
    await expect(list).toBeHidden();
    await expect(button).toBeFocused();
    await expect(page.locator('[data-slot="drawer-popup"]')).toHaveCount(0);
});

test('calendar and dialog adapt in place on a phone', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const trigger = page.locator('ui-date-picker[name="booking"] [uiPopoverTrigger]');
    await trigger.tap();
    const drawer = page.locator('[data-ui-presentation="drawer"]');
    await expect(drawer.getByRole('grid')).toBeVisible({ timeout: 3000 });
    const day = drawer.locator('[data-slot="calendar-day-button"]').first();
    await expect
        .poll(() => day.evaluate((el) => el.getBoundingClientRect().width))
        .toBeGreaterThanOrEqual(44);
    await drawer.getByRole('button', { name: 'Close', exact: true }).tap();
    await expect(drawer).toHaveCount(0);
    await page.getByRole('button', { name: 'Открыть диалог', exact: true }).tap();
    const panel = page.getByRole('dialog', { name: 'Проверочный диалог' });
    await expect(panel).toBeVisible();
    await expect(panel).toHaveAttribute('data-presentation', 'bottom', { timeout: 3000 });
    const editor = panel.locator('#cancel-escape');
    await editor.fill('draft');
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(panel).toHaveAttribute('data-presentation', 'centered');
    await expect(editor).toHaveValue('draft');
    expect(
        await page.evaluate(() =>
            document.dispatchEvent(new Event('host-back', { cancelable: true })),
        ),
    ).toBe(false);
    await expect(panel).toBeHidden();
    expect(
        await page.evaluate(() =>
            document.dispatchEvent(new Event('host-back', { cancelable: true })),
        ),
    ).toBe(true);
});

test('a virtual picker keeps the query across rotation and commits only the selected row', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/adaptive-virtual');
    await expect(page.locator('#select-virtual-fixture')).toHaveAttribute('data-hydrated', 'ready');
    await page.getByLabel('Включить поиск').check();
    const trigger = page.getByRole('combobox', { name: 'Виртуальный выбор', exact: true });
    await trigger.tap();
    const list = page.getByRole('listbox');
    await expect(list).toBeFocused();
    await list.press('End');
    const last = page.getByRole('option', { name: 'Вариант 4999', exact: true });
    await expect(last).toBeInViewport();
    const search = page.locator('[data-ui-select-search-input]');
    await list.press('Shift+Tab');
    await expect(search).toBeFocused();
    await search.press('Tab');
    await expect(list).toBeFocused();
    await search.tap();
    await search.fill('4999');
    await search.evaluate((element: HTMLInputElement) => element.setSelectionRange(1, 3));
    await expect(list.getByRole('option')).toHaveCount(1);
    await page.setViewportSize({ width: 1024, height: 768 });
    await expect(page.locator('[data-slot="drawer-popup"]')).toHaveCount(0);
    await expect(search).toHaveValue('4999');
    await expect(search).toBeFocused();
    await expect(search).toHaveJSProperty('selectionStart', 1);
    await expect(search).toHaveJSProperty('selectionEnd', 3);
    await expect(list).toHaveCount(1);
    await last.tap();
    await expect(page.getByTestId('virtual-value')).toHaveText('"4999"');
});

test('staged changes commit once and compact summaries share selection with the native table', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/adaptive-controls');
    const trigger = page.getByRole('combobox', { name: 'Categories' });
    await expect(trigger).toBeVisible({ timeout: 2500 });
    await trigger.tap();
    await page.getByRole('option', { name: 'Books' }).tap();
    await expect(page.locator('#category-value')).toHaveText('0');
    await page.getByRole('button', { name: 'Cancel', exact: true }).tap();
    await trigger.tap();
    const books = page.getByRole('option', { name: 'Books' });
    await expect(books).toHaveAttribute('aria-selected', 'false');
    await books.tap();
    await page.getByRole('button', { name: 'Apply', exact: true }).tap();
    await expect(page.locator('#category-value')).toHaveText('1');
    const table = page.locator('ui-data-table');
    const summary = table.locator('[data-slot="data-table-summary"]');
    await expect(summary).toContainText('Entry 1');
    await summary.getByRole('checkbox').first().check();
    await table.getByRole('button', { name: 'Summary' }).tap();
    await expect(table.getByRole('table')).toBeVisible();
    await expect(table.locator('tbody input').first()).toBeChecked();
});

test('a single-choice drawer has an icon-only close button with an accessible name', async ({
    page,
}) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const trigger = page.locator('ui-select[name="currency"] button[role="combobox"]');
    await trigger.tap();
    const dialog = page.getByRole('dialog', { name: 'Валюта' });
    const close = dialog.getByRole('button', { name: 'Close', exact: true });
    await expect(close).toBeVisible();
    await expect(close.locator('svg')).toBeVisible({ timeout: 2000 });
    await expect(close).toHaveText('');
    const bounds = await close.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(44);
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
    await close.tap();
    await expect(dialog).toBeHidden();
    await expect(trigger).toBeFocused();
});

/**
 * Send a trusted horizontal gesture from the middle of a row or image. All points stay
 * within the measured element so leaving a target cannot turn a swipe into a click.
 */
async function swipeAcross(
    session: import('@playwright/test').CDPSession,
    target: import('@playwright/test').Locator,
    direction: 'left' | 'right',
): Promise<void> {
    await target.scrollIntoViewIfNeeded();
    const rect = await target.boundingBox();
    if (!rect) throw new Error('A swipe requires a visible surface.');
    const center = rect.x + rect.width / 2;
    const y = rect.y + rect.height / 2;
    const distance = Math.min(72, rect.width * 0.4) * (direction === 'left' ? -1 : 1);
    await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: center - distance, y }],
    });
    for (let i = 1; i <= 10; i++) {
        await session.send('Input.dispatchTouchEvent', {
            type: 'touchMove',
            touchPoints: [{ x: center - distance + (2 * distance * i) / 10, y }],
        });
    }
    await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test('row gestures reveal actions without committing and gallery navigation respects zoom', async ({
    page,
    context,
    browserName,
}) => {
    await page.goto('/mobile-workspace');
    await expect(page.locator('#host-theme')).toHaveText('dark');
    const row = page.locator('ui-swipe-actions');
    const toggle = row.getByRole('button', { name: 'Row actions' });
    const result = page.locator('#last');
    const session = browserName === 'chromium' ? await context.newCDPSession(page) : null;
    try {
        for (const direction of ['ltr', 'rtl']) {
            await row.evaluate((element, dir) => element.setAttribute('dir', dir), direction);
            const was = await result.textContent();
            if (session) {
                const surface = row.getByText('North region', { exact: true });
                await swipeAcross(session, surface, direction === 'ltr' ? 'left' : 'right');
            } else {
                await toggle.tap();
            }
            await expect(toggle).toHaveAttribute('aria-expanded', 'true');
            await expect(result).toHaveText(was ?? '');
            const save = direction === 'ltr';
            await row.getByRole('button', { name: save ? 'Save' : 'Copy link' }).tap();
            await expect(result).toHaveText(save ? 'save' : 'copy');
            await expect(toggle).toHaveAttribute('aria-expanded', 'false');
        }

        await page.getByRole('button', { name: 'Image gallery' }).tap();
        const gallery = page.getByRole('dialog', { name: 'Image gallery' });
        const image = gallery.getByRole('img');
        await expect(image).toHaveAttribute('alt', 'Teal marker');
        if (session) await swipeAcross(session, image, 'left');
        else await gallery.getByRole('button', { name: 'Next', exact: true }).tap();
        await expect(image).toHaveAttribute('alt', 'Blue marker');
        await gallery.getByRole('button', { name: 'Zoom in' }).tap();
        await expect(image).toHaveAttribute('style', /200%/);
        if (session) await swipeAcross(session, image, 'right');
        await expect(image).toHaveAttribute('alt', 'Blue marker');
    } finally {
        await session?.detach();
    }
});
