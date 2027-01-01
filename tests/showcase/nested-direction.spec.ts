import { expect, test, type Locator } from '@playwright/test';

test.use({ reducedMotion: 'reduce' });

/**
 * Place an example inside a page that reads in the opposite direction. An ancestor
 * selector alone would match both directions, even when the layout has only one.
 */
async function setNestedDirection(control: Locator, direction: 'ltr' | 'rtl'): Promise<void> {
    await control.evaluate((node, dir) => {
        const parent = node.parentElement;
        if (!parent) throw new Error('Expected a mounted example.');
        parent.dir = dir === 'ltr' ? 'rtl' : 'ltr';
        node.setAttribute('dir', dir);
    }, direction);
    await expect(control).toHaveCSS('direction', direction);
}

test('the segment indicator follows keyboard selection in a nested language', async ({ page }) => {
    await page.goto('/components/segmented-control');
    const control = page.locator('ui-segmented-control').filter({
        has: page.getByRole('radiogroup', { name: 'Verification mode' }),
    });
    const automatic = control.getByRole('radio', { name: 'Auto', exact: true });
    const manual = control.getByRole('radio', { name: 'Manual' });
    for (const dir of ['ltr', 'rtl'] as const) {
        await setNestedDirection(control, dir);
        await automatic.press(dir === 'ltr' ? 'ArrowRight' : 'ArrowLeft');
        await expect(manual).toBeChecked();
        await expect(manual).toBeFocused();
        const offset = await manual.evaluate((button) => {
            const indicator = button.parentElement?.querySelector(':scope > span');
            if (!indicator) throw new Error('Expected a selection indicator.');
            return indicator.getBoundingClientRect().left - button.getBoundingClientRect().left;
        });
        expect.soft(Math.abs(offset)).toBeLessThan(1);
        await manual.press('Home');
        await expect(automatic).toBeChecked();
    }
});

test('the checked thumb stays inside the track at the logical end', async ({ page }) => {
    await page.goto('/components/switch#examples');
    const track = page.locator('ui-switch:has(#switch-default)');
    await expect(track.getByRole('switch')).toBeChecked();
    for (const dir of ['ltr', 'rtl'] as const) {
        await setNestedDirection(track, dir);
        const gap = await track.evaluate((node, direction) => {
            const thumb = node.querySelector('[data-slot="switch-thumb"]');
            if (!thumb) throw new Error('Expected the switch thumb.');
            const box = node.getBoundingClientRect();
            const handle = thumb.getBoundingClientRect();
            return direction === 'ltr' ? box.right - handle.right : handle.left - box.left;
        }, dir);
        expect.soft(gap).toBeCloseTo(1, 0);
    }
});

test('the add-on reduces padding only on its own side of a URL field', async ({ page }) => {
    await page.goto('/components/input-group#examples');
    const field = page.getByRole('textbox', { name: 'Website address', exact: true });
    const group = page.locator('ui-input-group').filter({ has: field });
    for (const dir of ['ltr', 'rtl'] as const) {
        await setNestedDirection(group, dir);
        await expect(field).toHaveCSS('direction', 'ltr');
        const padding = await field.evaluate((node) => {
            const style = getComputedStyle(node);
            return [parseFloat(style.paddingLeft), parseFloat(style.paddingRight)];
        });
        expect.soft(padding).toEqual(dir === 'ltr' ? [6, 12] : [12, 6]);
    }
});

for (const [family, container, arrow] of [
    ['pagination', '[aria-label="Boundary pages"]', 'ui-icon'],
    ['data-table', '[data-slot="data-table-pagination"]', 'button svg'],
    ['tree', '[role="tree"]', '[aria-expanded="false"] svg'],
    [
        'navigation-menu',
        'iex-navigation-menu-detailed-examples ui-navigation-menu',
        'ui-navigation-menu-trigger ui-icon',
    ],
    ['dropdown-menu', '[role="menu"]', 'ui-dropdown-menu-sub-trigger ui-icon'],
] as const) {
    test(`${family} arrows respect the nearest direction`, async ({ page }) => {
        await page.goto('/components/' + family + '#examples');
        if (family === 'navigation-menu') {
            await page.getByRole('button', { name: 'Vertical', exact: true }).click();
        }
        if (family === 'dropdown-menu') {
            await page
                .locator('[data-example="menu-nested"]')
                .getByRole('button', { name: 'Export' })
                .press('Enter');
        }
        const scope = page
            .locator(container)
            .filter({ has: page.locator(arrow) })
            .first();
        const arrows = scope.locator(arrow);
        await expect(arrows.first()).toBeVisible();
        if (family === 'pagination' || family === 'data-table') await expect(arrows).toHaveCount(4);
        for (const dir of ['ltr', 'rtl'] as const) {
            await setNestedDirection(scope, dir);
            const rotations = await arrows.evaluateAll((icons) =>
                Array.from(new Set(icons.map((icon) => getComputedStyle(icon).rotate))),
            );
            const expected =
                family === 'navigation-menu' ? ['-90deg', '90deg'] : ['none', '180deg'];
            expect.soft(rotations).toEqual([expected[dir === 'ltr' ? 0 : 1]]);
        }
    });
}

test('breadcrumb separators mirror with the text exactly once', async ({ page }) => {
    await page.goto('/components/breadcrumb');
    const trail = page.locator('ui-breadcrumb').first();
    const separator = trail.locator('[data-slot="breadcrumb-separator"]').first();
    for (const dir of ['ltr', 'rtl'] as const) {
        await setNestedDirection(trail, dir);
        await expect(separator).toHaveText('›');
        await expect(separator).toHaveCSS('direction', dir);
        expect.soft(await separator.evaluate((node) => getComputedStyle(node).rotate)).toBe('none');
    }
});

test('the jump action stays centered in a conversation inside an RTL page', async ({ page }) => {
    await page.goto('/components/message-scroller#examples');
    const feed = page.locator('[data-example="message-scroller-live"]');
    const action = feed.locator('[data-slot="message-scroller-button"]');
    await setNestedDirection(feed, 'ltr');
    await page.getByText('Settings and scroll behavior', { exact: true }).click();
    await page.getByRole('button', { name: 'Load history', exact: true }).click();
    const viewport = feed.locator('ui-message-scroller-viewport');
    await expect(viewport).toHaveAttribute('data-scrollable', /start/);
    await viewport.press('Home');
    await expect(action).toHaveAttribute('data-active', 'true');
    const offset = await feed.evaluate((node) => {
        const button = node.querySelector('[data-slot="message-scroller-button"]');
        if (!button) throw new Error('Expected the jump action.');
        const box = button.getBoundingClientRect();
        const frame = node.getBoundingClientRect();
        return Math.abs((box.left + box.right - frame.left - frame.right) / 2);
    });
    expect(offset).toBeLessThan(1);
});

/**
 * These examples own a language switch. The surrounding document should not
 * override the initial LTR layout or interfere with switching to RTL.
 */
for (const [family, toggle, arrow] of [
    ['button', 'RTL buttons', '[data-example="button-icons"] [data-icon="inline-end"]'],
    ['button-group', 'RTL groups', '[data-example="bg-pagination"] ui-icon'],
    ['badge', 'Direction: LTR', '[data-example="badge-links"] ui-icon'],
    ['collapsible', 'RTL Collapsible', 'iex-collapsible-file-tree ui-collapsible button ui-icon'],
] as const) {
    test(`${family} example arrows follow the example’s language switch`, async ({ page }) => {
        await page.goto('/components/' + family + '#examples');
        const example = page.locator(`[data-example="${family}-showcase"]`);
        const icon = example.locator(arrow).first();
        const button = example.getByRole('button', { name: toggle, exact: true });
        await expect(icon).toBeVisible();
        await page.evaluate(() => {
            document.documentElement.dir = 'rtl';
        });
        const property = family === 'badge' ? 'scale' : 'rotate';
        const mirror = family === 'badge' ? '-1 1' : '180deg';
        await expect(example).toHaveCSS('direction', 'ltr');
        expect
            .soft(
                await icon.evaluate(
                    (el, key) => getComputedStyle(el).getPropertyValue(key),
                    property,
                ),
            )
            .toBe('none');
        await button.click();
        await expect(example).toHaveCSS('direction', 'rtl');
        await expect(icon).toHaveCSS(property, mirror);
        if (family === 'collapsible') {
            const folder = example
                .locator('iex-collapsible-file-tree ui-collapsible button')
                .first();
            await folder.click();
            await expect(icon).toHaveCSS('rotate', '90deg');
        }
    });
}
