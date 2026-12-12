import { expect, test } from '@playwright/test';

/**
 * Delays the image load to check fallback text. The visible button label must match its voice
 * command in both states. Open the menu after the portrait replaces the initials.
 */
test('the menu button’s accessible name follows the visible avatar label', async ({ page }) => {
    let release: (() => void) | undefined;
    const photo = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/demo-data/avatars/marcus.jpg', async (route) => {
        await photo;
        await route.continue();
    });
    const trigger = page.locator('#avatar-examples button[aria-haspopup="menu"]');
    try {
        await page.goto('/components/avatar#examples', { waitUntil: 'domcontentloaded' });
        await expect(trigger.getByText('ML', { exact: true })).toBeVisible();
        await expect(trigger).toHaveAccessibleName('ML Marcus Lewis');
    } finally {
        release?.();
    }
    await expect(trigger.locator('img')).toBeVisible();
    await expect(trigger).toHaveAccessibleName('Marcus Lewis');
    await trigger.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Profile' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

/**
 * Checks photos without external requests. Both entry points must use the same local images and
 * restore the current member’s own initials after an error.
 */
for (const route of ['/components/avatar', '/foundations#avatar-examples']) {
    test(`avatar groups and photo changes work without external resources on ${route}`, async ({ page }) => {
        const remote: string[] = [];
        await page.route('**/*', async (request) => {
            const url = new URL(request.request().url());
            const local = new URL(page.url());
            if (request.request().resourceType() === 'image' && url.origin !== local.origin) {
                remote.push(url.href);
                await request.abort();
                return;
            }
            await request.continue();
        });

        await page.goto(route);
        const example = page.locator('#avatar-examples');
        await expect(example).toBeVisible();
        const photo = example.locator('[data-example="avatar-loading"]');
        await photo.scrollIntoViewIfNeeded();
        await expect(example.getByText('Photo loaded')).toBeVisible();
        expect(remote).toEqual([]);

        const members = example.getByRole('group', { name: 'Team members' }).first();
        await expect(members.locator('img')).toHaveCount(3);
        const sources = await members
            .locator('img')
            .evaluateAll((images) => images.map((image) => image.getAttribute('src')));
        expect(new Set(sources).size).toBe(3);
        const image = photo.locator('img');
        await expect(image).toHaveAttribute('alt', 'Alina Davis');
        await example.getByRole('button', { name: 'Change photo' }).click();
        await expect(image).toHaveAttribute('alt', 'Marcus Lewis');
        await expect(image).toBeVisible();
        const chosen = await image.getAttribute('src');
        expect(chosen).toBe(sources[1]);
        await example.getByRole('button', { name: 'Test error' }).click();
        await expect(photo.getByText('ML')).toBeVisible();
        await example.getByRole('button', { name: 'Restore photo' }).click();
        await expect(example.getByText('Photo loaded')).toBeVisible();
        await expect(image).toBeVisible();
        expect(await image.getAttribute('src')).toBe(chosen);
        expect(remote).toEqual([]);
    });
}

/**
 * Each avatar group size uses two aligned columns on mobile. Local palette changes must remain
 * visible when the rest of the page is dark.
 */
test('compact avatar groups align and change theme independently of the page', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/components/avatar#examples');
    const example = page.locator('#avatar-examples');
    const members = example.getByRole('group', { name: 'Team members' });
    const invited = example.getByRole('group', { name: 'Invited members' });
    await expect(members).toHaveCount(3);
    await expect(invited).toHaveCount(3);
    for (let size = 0; size < 3; size++) {
        const left = await members.nth(size).boundingBox();
        const right = await invited.nth(size).boundingBox();
        if (!left || !right) throw new Error('Member group is not visible.');
        expect(Math.abs(left.y - right.y)).toBeLessThan(1);
        expect(left.x + left.width).toBeLessThan(right.x);
    }

    const theme = page.getByRole('button', { name: 'Toggle theme', exact: true });
    if ((await theme.getAttribute('aria-pressed')) !== 'true') await theme.click();
    const local = example.getByRole('button', { name: 'Dark theme' });
    await expect(local).toHaveAttribute('aria-pressed', 'true');
    await local.click();
    await expect(theme).toHaveAttribute('aria-pressed', 'true');
    await expect(local).toHaveAttribute('aria-pressed', 'false');
    await expect(example.locator('div[dir]:has([data-example="avatar-groups"])')).toHaveCSS(
        'background-color',
        'rgb(255, 255, 255)',
    );
});
