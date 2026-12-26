import { expect, test } from '@playwright/test';

test('the device preview isolates live overlays and rotates without losing the field', async ({
    page,
}) => {
    await page.goto('/components/select');
    const open = page.getByRole('button', { name: 'Devices', exact: true });
    await expect(open).toBeVisible({ timeout: 4000 });
    await open.click();
    const frame = page.frameLocator('iframe[title="Device preview"]');
    const trigger = frame.getByRole('combobox').first();
    await trigger.click();
    await expect(frame.getByRole('dialog')).toBeVisible();
    await page.getByRole('button', { name: 'Rotate', exact: true }).click();
    await expect(frame.getByRole('listbox')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await open.click();
    await expect(page.locator('iframe[title="Device preview"]')).toHaveCount(0);
});

test('the initial device frame fits a narrow page and keeps the close button reachable', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/components/select');
    await page.getByRole('button', { name: 'Devices', exact: true }).click();
    const viewer = page.locator('iex-device-preview');
    const panel = viewer.getByRole('region', { name: 'Device comparison' });
    const device = viewer.locator('iframe[title="Device preview"]');
    const preview = device.contentFrame();
    const trigger = preview.getByRole('combobox').first();
    await expect(trigger).toBeVisible();
    await expect
        .poll(() =>
            panel.evaluate((node) => [
                node.scrollWidth - node.clientWidth,
                node.scrollHeight - node.clientHeight,
            ]),
        )
        .toEqual([0, 0]);
    await trigger.click();
    await preview.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(trigger).toBeFocused();
    const preset = viewer.getByRole('combobox', { name: 'Device', exact: true });
    await preset.selectOption({ label: 'Tablet' });
    await expect(device).toHaveCSS('width', '768px');
    await preset.selectOption({ label: 'Fit' });
    await expect.poll(() => panel.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
});
