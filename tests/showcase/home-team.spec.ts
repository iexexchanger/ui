import { expect, test } from '@playwright/test';

/**
 * Checks independent roles, stable accessible names, and keyboard selection entirely through the
 * menus, without reading Angular state.
 */
test('changing one member’s role preserves all other roles', async ({ page }) => {
    await page.goto('/');
    const team = page.getByRole('article', { name: 'Team members' });
    await expect(team.getByRole('listitem')).toHaveCount(4);
    const emma = team.getByRole('combobox', { name: 'Role for Emma Carter' });
    await expect(emma).toHaveText('Admin');
    await emma.press('Enter');
    await page.getByRole('option', { name: 'Viewer' }).click();
    await expect(emma).toHaveText('Viewer');
    await expect(team.getByRole('combobox', { name: 'Role for Liam Brooks' })).toHaveText('Member');
    await page.reload();
    await expect(emma).toHaveText('Admin');
});

/**
 * On a narrow screen the form keeps native email validation and restores focus. A repeated address
 * must not create a duplicate, and canceling must leave the team unchanged.
 */
test('invitations add a member only to the demo on this page', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/#team');
    const team = page.getByRole('article', { name: 'Team members' });
    await expect(team).toBeVisible();
    const invite = team.getByRole('button', { name: 'Invite', exact: true });
    await invite.click();
    const dialog = page.getByRole('dialog', { name: 'Invite a team member' });
    await expect(dialog).toHaveAccessibleDescription(/local demo.*no email/i);
    const email = dialog.getByRole('textbox', { name: 'Email address' });
    const role = dialog.getByRole('combobox', { name: 'Role' });
    const add = dialog.getByRole('button', { name: 'Add member' });
    await email.fill('invalid');
    await add.click();
    await expect(email).toBeFocused();
    const address = 'a-long-address-for-the-team@example.com';
    await email.fill(address);
    await role.click();
    await page.getByRole('option', { name: 'Viewer' }).click();
    await add.click();
    await expect(dialog).toBeHidden();
    await expect(invite).toBeFocused();
    await expect(team.getByRole('listitem')).toHaveCount(5);
    await expect(team.getByRole('combobox', { name: 'Role for ' + address })).toHaveText('Viewer');
    expect(
        await team.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(1);

    await invite.click();
    await expect(email).toHaveValue('');
    await expect(role).toHaveText('Member');
    await email.fill(address.toUpperCase());
    await add.click();
    await expect(dialog.getByRole('alert')).toContainText('already on the team');
    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(invite).toBeFocused();
    await expect(team.getByRole('listitem')).toHaveCount(5);
    await page.reload();
    await expect(team.getByRole('listitem')).toHaveCount(4);
});

/**
 * Stubs the browser’s copy result without touching the user’s clipboard. Checks the exact URL and
 * the fallback when access is denied.
 */
test('the invitation link targets the card and remains available if copying fails', async ({ page }) => {
    await page.addInitScript(() => {
        /**
         * Saves only the text selected by the first command. The second simulates a browser denial
         * to exercise manual copying on the same page.
         */
        document.execCommand = (command: string): boolean => {
            const selected = document.activeElement;
            if (command !== 'copy' || !(selected instanceof HTMLTextAreaElement)) {
                return false;
            }
            const root = document.documentElement;
            if (root.hasAttribute('data-copied')) {
                return false;
            }
            root.setAttribute(
                'data-copied',
                selected.value.slice(selected.selectionStart, selected.selectionEnd),
            );
            return true;
        };
    });
    await page.goto('/?ref=example');
    const team = page.getByRole('article', { name: 'Team members' });
    await expect(team).toBeVisible();
    const link = new URL('/#team', page.url()).href;
    await team.getByRole('button', { name: 'Copy invite link' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-copied', link);
    await team.getByRole('button', { name: 'Link copied' }).click();
    await expect(team.getByRole('textbox', { name: 'Invite link' })).toHaveValue(link);
    await page.goto(link);
    await expect(team).toHaveAttribute('id', 'team');
});

/**
 * The invite button leaves space for the second heading line. Long job titles and the role must
 * fit side by side at the minimum card width.
 */
test('team labels and roles fit in a narrow column', async ({ page }) => {
    await page.goto('/');
    const team = page.getByRole('article', { name: 'Team members' });
    await expect(team).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [320, 390, 1024, 1440]) {
        await page.setViewportSize({ width, height: 820 });
        const labels = team.locator(
            'header p, li strong, li .member-details span, [role="combobox"] ui-select-value > span',
        );
        const clipped = await labels.evaluateAll(
            /**
             * Detects hidden or wrapped text from rendered line height, allowing for differences
             * in fractional font rounding across browsers.
             */
            (items) =>
                items
                    .filter(
                        (item) =>
                            item.scrollWidth > item.clientWidth + 1 ||
                            item.clientHeight > parseFloat(getComputedStyle(item).lineHeight) + 1,
                    )
                    .map((item) => item.textContent?.trim()),
        );
        expect(clipped, 'Viewport width: ' + width).toEqual([]);
    }
});

/**
 * Checks that local portraits load in the wide column and rows are tall enough for the larger role
 * selectors.
 */
test('the desktop card shows every portrait without clipping rows', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1060 });
    await page.goto('/');
    const team = page.getByRole('article', { name: 'Team members' });
    const photos = team.locator('img');
    await expect(photos).toHaveCount(4);
    const portraits = await photos.evaluateAll(
        /**
         * Waits for each portrait to decode and measures the image itself so an avatar fallback
         * cannot hide a missing file.
         */
        async (images: HTMLImageElement[]) => {
            await Promise.all(images.map((image) => image.decode()));
            return images.map((image) => ({
                width: image.clientWidth,
                height: image.clientHeight,
                path: new URL(image.src).pathname,
            }));
        },
    );
    expect(portraits.map((photo) => photo.path)).toEqual(
        ['emma', 'liam', 'olivia', 'noah'].map((name) => '/demo-data/avatars/' + name + '.jpg'),
    );
    for (const photo of portraits) {
        expect(photo.width).toBeGreaterThanOrEqual(48);
        expect(photo.width).toBe(photo.height);
    }
    const rows = await team
        .getByRole('listitem')
        .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));
    expect(Math.min(...rows)).toBeGreaterThanOrEqual(64);
});

/**
 * Repeated invitations must not stretch the adjacent chart. The newest row appears at the top
 * immediately, and keyboard users can still reach the other roles.
 */
test('a growing team stays inside the card', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 980 });
    await page.goto('/');
    const team = page.getByRole('article', { name: 'Team members' });
    const chart = page.getByRole('article', { name: 'Activity' });
    const invite = team.getByRole('button', { name: 'Invite', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Invite a team member' });
    await expect(invite).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    const initialHeight = await chart.evaluate((element) => element.clientHeight);
    for (const address of ['a@example.org', 'b@example.org', 'c@example.org']) {
        await invite.click();
        await dialog.getByLabel('Email address').fill(address);
        await dialog.getByRole('button', { name: 'Add member' }).click();
        await expect(invite).toBeFocused();
    }
    const entries = team.getByRole('listitem');
    await expect(entries).toHaveCount(7);
    await expect(entries.first()).toContainText('c@example.org');
    await expect(entries.first()).toBeInViewport();
    const lastRole = entries.last().getByRole('combobox');
    await lastRole.focus();
    await expect(lastRole).toBeInViewport();
    expect(await chart.evaluate((element) => element.clientHeight)).toBe(initialHeight);
});
