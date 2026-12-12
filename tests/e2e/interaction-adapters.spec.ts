import { expect, test, type JSHandle, type Locator, type Page, type Route } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

const path = '/interaction-adapters';
const catalog = '**/fixture-data/cities?*';

/**
 * Wait for the SSR page to render on the client before interacting. The initial HTML already
 * contains the build marker before client handlers attach.
 * @param page Playwright page with request interception configured.
 */
async function openAdapters(page: Page): Promise<void> {
    await page.goto(path);
    await assertFixtureBuild(page);
    await expect(page.locator('#interaction-adapters')).toHaveAttribute('data-hydrated', 'ready');
}

/**
 * Checks that resizing leaves one open portal linked to the trigger. Keyboard focus and selection
 * must transfer to the equivalent field in the new portal.
 */
test('an open panel switches from Popover to Drawer and restores focus', async ({ page }) => {
    await page.setViewportSize({ width: 1100, height: 800 });
    await openAdapters(page);
    const trigger = page.getByRole('button', { name: 'Фильтры' });
    const field = page.getByRole('textbox', { name: 'Название фильтра' });
    await trigger.press('Enter');
    await expect(page.locator('[data-fixture-mode="popover"]')).toBeVisible();
    await field.fill('Мой фильтр');
    await field.evaluate((input: HTMLInputElement) => input.setSelectionRange(1, 7, 'backward'));
    for (const [width, mode] of [
        [1023, 'drawer'],
        [1024, 'popover'],
    ] as const) {
        await page.setViewportSize({ width, height: 800 });
        await expect(page.locator('[data-fixture-mode]')).toHaveCount(1);
        await expect(page.locator('[data-fixture-mode="' + mode + '"]')).toBeVisible();
        await expect(field).toBeFocused();
        await expect(field).toHaveValue('Мой фильтр');
        expect(
            await field.evaluate((input: HTMLInputElement) => [
                input.selectionStart,
                input.selectionEnd,
                input.selectionDirection,
            ]),
        ).toEqual([1, 7, 'backward']);
        const panelId = await page
            .locator('button[uiResponsiveOverlayTrigger]')
            .getAttribute('aria-controls');
        expect(panelId).toBeTruthy();
        expect(
            await field.evaluate(
                (input, id) => id !== null && document.getElementById(id)?.contains(input),
                panelId,
            ),
        ).toBe(true);
    }
    await field.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(field).toHaveCount(0);
});

test.describe('Narrow touchscreen', () => {
    test.use({ hasTouch: true, viewport: { width: 390, height: 844 } });

    /**
     * Taps the trigger and checks Drawer modal semantics and focus restoration on close.
     */
    test('a tap opens a single modal Drawer on mobile', async ({
        page,
    }) => {
        await openAdapters(page);
        const trigger = page.getByRole('button', { name: 'Фильтры' });
        await trigger.tap();
        const panel = page.getByRole('dialog', { name: 'Настройки фильтра' });
        await expect(panel).toHaveCount(1);
        await expect(panel).toHaveAttribute('aria-modal', 'true');
        await expect(panel.locator('[data-fixture-mode="drawer"]')).toBeVisible();
        await panel.getByRole('textbox').press('Escape');
        await expect(trigger).toBeFocused();
    });
});

/**
 * Adds files to the ClipboardEvent’s own DataTransfer because Firefox recreates it in the
 * constructor. Returns true if the app handled the paste.
 */
async function pasteFiles(zone: Locator, files: JSHandle<DataTransfer>): Promise<boolean> {
    return zone.evaluate((element, source) => {
        const event = new ClipboardEvent('paste', {
            clipboardData: new DataTransfer(),
            bubbles: true,
            cancelable: true,
        });
        if (!event.clipboardData) throw new Error('The browser did not provide clipboard data for paste.');
        for (const file of source.files) event.clipboardData.items.add(file);
        return !element.dispatchEvent(event);
    }, files);
}

/**
 * Opens the native picker with the keyboard and selects the same file again. Drop and paste use
 * the browser’s File and DataTransfer objects.
 */
test('the picker, drop, and paste deliver files once each and disabled state blocks selection', async ({
    page,
}) => {
    await openAdapters(page);
    const zone = page.getByRole('button', { name: 'Выбрать файлы' });
    const field = page.locator('#fixture-files');
    const events = page.getByRole('list', { name: 'Полученные файлы' }).getByRole('listitem');
    const file = { name: 'первый.txt', mimeType: 'text/plain', buffer: Buffer.from('один') };
    for (const key of ['Enter', 'Space']) {
        const chooser = page.waitForEvent('filechooser');
        await zone.press(key);
        await (await chooser).setFiles(file);
        await expect(field).toHaveValue('');
    }
    await expect(events).toHaveText([file.name, file.name]);

    const data = await page.evaluateHandle(() => {
        const transfer = new DataTransfer();
        transfer.items.add(new File(['a'], 'a.txt', { type: 'text/plain' }));
        transfer.items.add(new File(['b'], 'b.png', { type: 'image/png' }));
        return transfer;
    });
    try {
        await zone.dispatchEvent('dragover', { dataTransfer: data });
        await expect(zone).toHaveAttribute('data-dragging', '');
        await zone.dispatchEvent('drop', { dataTransfer: data });
        await expect(zone).not.toHaveAttribute('data-dragging');
        expect(await pasteFiles(zone, data)).toBe(true);
        const expected = [file.name, file.name, 'a.txt, b.png', 'a.txt, b.png'];
        await expect(events).toHaveText(expected);

        await page.getByRole('checkbox', { name: 'Отключить выбор файлов' }).check();
        await expect(zone).toHaveAttribute('aria-disabled', 'true');
        await expect(field).toBeDisabled();
        await zone.dispatchEvent('dragover', { dataTransfer: data });
        await expect(zone).not.toHaveAttribute('data-dragging');
        await zone.dispatchEvent('drop', { dataTransfer: data });
        expect(await pasteFiles(zone, data)).toBe(false);
        await expect(events).toHaveText(expected);
    } finally {
        await data.dispose();
    }
});

/**
 * Builds a response for a specific page and explicitly indicates whether more results follow.
 */
async function respond(route: Route, items: string[], more = false): Promise<void> {
    await route.fulfill({ json: items, headers: { 'x-has-more': String(more) } });
}

/**
 * Confirms a keyboard selection after a controlled server response.
 */
async function selectWithKeyboard(input: Locator, option: Locator): Promise<void> {
    await input.focus();
    await input.press('ArrowDown');
    await expect(option).toHaveAttribute('data-highlighted', 'true');
    await input.press('Enter');
}

test('the options list loads and retries the same page and retains selection after closing', async ({
    page,
}) => {
    const requests: string[] = [];
    let failed = false;
    await page.route(catalog, async (route) => {
        const url = new URL(route.request().url());
        const index = url.searchParams.get('page');
        const query = url.searchParams.get('q');
        requests.push(query + '/' + index);
        if (index === '1' && !failed) {
            failed = true;
            await route.fulfill({ status: 503, body: '' });
        } else {
            await respond(route, index === '1' ? ['Бордо'] : ['Берлин'], index === '0');
        }
    });
    await openAdapters(page);
    const input = page.getByRole('combobox', { name: 'Город' });
    const city = page.getByRole('option', { name: 'Бордо' });
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    expect(requests).toEqual([]);
    await input.press('ArrowDown');
    await expect(page.getByRole('option', { name: 'Берлин' })).toBeVisible();
    await page.getByRole('button', { name: 'Ещё города' }).click();
    await page.getByRole('button', { name: 'Повторить запрос' }).click();
    await expect(city).toBeVisible();
    expect(requests).toEqual(['/0', '/1', '/1']);
    await city.click();
    await expect(input).toHaveAttribute('aria-expanded', 'false');
    await expect(page.locator('#fixture-city')).toHaveText('Бордо');
    await expect(input).toHaveValue('Бордо');
});

test('late responses cannot replace newer results and closing aborts a pending search', async ({
    page,
}) => {
    const replies: string[] = [];
    let releaseSearch = (): void => undefined;
    const delayedSearch = new Promise<void>((resolve) => {
        releaseSearch = resolve;
    });
    let releaseClose = (): void => undefined;
    const delayedClose = new Promise<void>((resolve) => {
        releaseClose = resolve;
    });
    await page.route(catalog, async (route) => {
        const query = new URL(route.request().url()).searchParams.get('q') ?? '';
        if (query === 'старый') await delayedSearch;
        if (query === 'закрыть') await delayedClose;
        await respond(route, [query === 'новый' ? 'Свежий результат' : 'Прежний результат']);
        replies.push(query);
    });
    try {
        await openAdapters(page);
        const input = page.getByRole('combobox', { name: 'Город' });
        await input.press('ArrowDown');
        await expect(page.getByRole('option', { name: 'Прежний результат' })).toBeVisible();
        const started = page.waitForRequest(
            (request) => new URL(request.url()).searchParams.get('q') === 'старый',
        );
        await input.fill('старый');
        await started;
        await expect(page.getByRole('option')).toHaveCount(0);
        await expect(page.locator('#fixture-catalog-status')).toHaveText('loading');
        await input.fill('новый');
        const aborted = page
            .getByRole('list', { name: 'Отменённые HTTP-запросы' })
            .getByRole('listitem');
        await expect(aborted).toContainText(['старый']);
        const fresh = page.getByRole('option', { name: 'Свежий результат' });
        await expect(fresh).toBeVisible();
        releaseSearch();
        await expect.poll(() => replies.includes('старый')).toBe(true);
        await expect(page.getByRole('option')).toHaveText(['Свежий результат']);
        await selectWithKeyboard(input, fresh);
        await expect(page.locator('#fixture-city')).toHaveText('Свежий результат');

        const closing = page.waitForRequest(
            (request) => new URL(request.url()).searchParams.get('q') === 'закрыть',
        );
        await input.fill('закрыть');
        await closing;
        await input.press('Escape');
        await expect(input).toHaveAttribute('aria-expanded', 'false');
        await expect(aborted).toContainText(['старый', 'закрыть']);
        releaseClose();
        await expect.poll(() => replies.includes('закрыть')).toBe(true);
        await expect(page.locator('#fixture-catalog-status')).toHaveText('idle');
        await expect(page.getByRole('option')).toHaveCount(0);
        await expect(page.locator('#fixture-city')).toHaveText('Свежий результат');
    } finally {
        releaseSearch();
        releaseClose();
    }
});
