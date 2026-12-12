import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

test.beforeEach(async ({ page }) => {
    await page.goto('/attachment-trace');
    await assertFixtureBuild(page);
    await expect(page.locator('#attachment-trace-fixture')).toHaveAttribute(
        'data-hydrated',
        'ready',
    );
});

test('the Attachment title opens the file and a separate action sends a request to its owner', async ({
    page,
}) => {
    const title = page.locator('#attachment-primary-title');
    const bounds = await title.boundingBox();
    if (!bounds) throw new Error('The Attachment title has no visible bounds.');
    // The stretched link covers the text by design. Click the text coordinates to exercise native
    // hit testing.
    await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await expect(page).toHaveURL(/#attachment-opened$/);
    // The native href respects the application base URL and may navigate away. Test the separate
    // actions on a fresh card after returning.
    await page.goto('/attachment-trace');
    await expect(page.locator('#attachment-trace-fixture')).toHaveAttribute(
        'data-hydrated',
        'ready',
    );
    await page.getByRole('button', { name: 'Удалить изображение', exact: true }).click();
    await expect(page.locator('#attachment-trace-fixture')).toHaveAttribute(
        'data-remove-requests',
        '1',
    );
    await expect(page.locator('#attachment-primary')).toBeVisible();
    await page.getByRole('button', { name: 'Повторить загрузку', exact: true }).click();
    await expect(page.locator('#attachment-trace-fixture')).toHaveAttribute(
        'data-retry-requests',
        '1',
    );
    await page.getByRole('button', { name: 'Блокировка вложения', exact: true }).click();
    await expect(
        page.getByRole('button', { name: 'Удалить изображение', exact: true }),
    ).toBeDisabled();
    await expect(
        page.getByRole('link', { name: 'Открыть изображение', exact: true }),
    ).toHaveAttribute('aria-disabled', 'true');
});

test('Attachment replaces and revokes the preview Blob URLs it owns', async ({ page }) => {
    const image = page.locator('#attachment-blob-preview img');
    await expect(image).toHaveAttribute('src', /^blob:/);
    await expect
        .poll(() => image.evaluate((element: HTMLImageElement) => element.naturalWidth))
        .toBeGreaterThan(0);
    const first = await image.getAttribute('src');
    await page.getByRole('button', { name: 'Заменить Blob preview', exact: true }).click();
    await expect(image).not.toHaveAttribute('src', first ?? '');
    await expect(image).toHaveAttribute('src', /^blob:/);
    const second = await image.getAttribute('src');
    const firstRevoked = await page.evaluate(async (url) => {
        if (!url) return false;
        try {
            await fetch(url);
            return false;
        } catch {
            return true;
        }
    }, first);
    expect(firstRevoked).toBe(true);
    await page.getByRole('button', { name: 'Убрать или вернуть вложение', exact: true }).click();
    await expect(image).toHaveCount(0);
    const secondRevoked = await page.evaluate(async (url) => {
        if (!url) return false;
        try {
            await fetch(url);
            return false;
        } catch {
            return true;
        }
    }, second);
    expect(secondRevoked).toBe(true);
});

for (const width of [390, 1280]) {
    test(`Trace preserves fields, controlled expansion, and RTL layout at ${width}px`, async ({
        page,
    }) => {
        await page.setViewportSize({ width, height: 900 });
        const trigger = page.locator('#trace-uncontrolled-trigger');
        const input = page.getByRole('textbox', { name: 'Комментарий к проверке', exact: true });
        const layout = await page.locator('#trace-stable-details').evaluate((details) => {
            const trigger = details.ownerDocument.getElementById('trace-uncontrolled-trigger');
            if (!trigger) throw new Error('Trace expand button not found.');
            return {
                display: getComputedStyle(details).display,
                top: details.getBoundingClientRect().top,
                triggerBottom: trigger.getBoundingClientRect().bottom,
            };
        });
        expect(layout.display).toBe('block');
        expect(layout.top).toBeGreaterThanOrEqual(layout.triggerBottom);
        await input.fill('Сохранённое состояние');
        await trigger.click();
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await expect(page.locator('#trace-stable-details')).toBeHidden();
        await trigger.press('Space');
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        await expect(input).toHaveValue('Сохранённое состояние');
        const controlled = page.locator('#trace-controlled-trigger');
        await controlled.press('Enter');
        await expect(controlled).toHaveAttribute('aria-expanded', 'true');
        await page.getByRole('button', { name: 'Изменить controlled шаг', exact: true }).click();
        await expect(controlled).toHaveAttribute('aria-expanded', 'false');
        await page.getByRole('button', { name: 'Направление RTL', exact: true }).click();
        await page.getByRole('button', { name: 'Тёмная тема', exact: true }).click();
        await page.getByRole('button', { name: 'Горизонтальный Trace', exact: true }).click();
        await expect(page.locator('#trace-primary')).toHaveAttribute(
            'data-orientation',
            'horizontal',
        );
        const geometry = await page.locator('#trace-primary').evaluate((element) => ({
            direction: getComputedStyle(element).direction,
            right: element.getBoundingClientRect().right,
            viewport: document.documentElement.clientWidth,
            documentWidth: document.documentElement.scrollWidth,
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
        }));
        expect(geometry.direction).toBe('rtl');
        expect(geometry.right).toBeLessThanOrEqual(geometry.viewport);
        expect(geometry.documentWidth).toBeLessThanOrEqual(geometry.viewport);
        expect(geometry.scrollWidth).toBeGreaterThanOrEqual(geometry.clientWidth);
    });
}
