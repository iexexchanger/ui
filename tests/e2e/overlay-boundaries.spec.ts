import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Accounts for the Safari setting that includes native buttons in Option+Tab navigation.
 * @param browserName Browser engine for the current Playwright project.
 */
function nextBoundaryControlKey(browserName: string): string {
    return browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab';
}

test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/overlay-boundaries');
    await expect(page.locator('#overlay-boundaries-fixture')).toBeVisible();
    await assertFixtureBuild(page);
});

test('wheel events inside a child portal preserve the tree and outside wheel events close it', async ({
    page,
}) => {
    await page.locator('#boundary-parent').click();
    await page.locator('#boundary-child').click();
    const scroller = page.locator('#boundary-child-scroller');
    await scroller.hover();
    await page.mouse.wheel(0, 160);
    await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0);
    await expect(page.locator('#boundary-tree-state')).toHaveText('true:true:false');
    await page.locator('#boundary-outside-scroller').hover();
    await page.mouse.wheel(0, 160);
    await expect(page.locator('#boundary-tree-state')).toHaveText('false:false:false');
    await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
});

test('closing an ancestor explicitly closes three portals and restores focus to its trigger', async ({
    page,
}) => {
    await page.locator('#boundary-parent').click();
    await page.locator('#boundary-child').click();
    await page.locator('#boundary-grandchild').click();
    await page.locator('#boundary-close-parent').click();
    await expect(page.locator('#boundary-tree-state')).toHaveText('false:false:false');
    await expect(page.locator('[data-slot="popover-content"]')).toHaveCount(0);
    await expect(page.locator('#boundary-parent')).toBeFocused();
});

test('one native backdrop click closes only the top layer', async ({ page }) => {
    await page.locator('#boundary-backdrop').check();
    await page.locator('#boundary-parent').click();
    await page.locator('#boundary-child').click();
    // Coordinate clicks do not wait for Angular to render. Verify the model and child portal first
    // so the click hits a two-layer stack.
    await expect(page.locator('#boundary-tree-state')).toHaveText('true:true:false');
    await expect(page.getByRole('dialog', { name: 'Дочерняя панель' })).toBeVisible();
    const viewport = page.viewportSize();
    if (!viewport) throw new Error('This test requires a configured viewport.');
    await page.mouse.click(viewport.width - 20, viewport.height - 20);
    await expect(page.locator('#boundary-tree-state')).toHaveText('true:false:false');
    // The backdrop does not assign focus. An outside press keeps the browser’s native focus
    // choice.
    await page.keyboard.press('Escape');
    await expect(page.locator('#boundary-tree-state')).toHaveText('false:false:false');
});

test('changing the parent backdrop preserves focus and Escape order in the child portal', async ({
    page,
}) => {
    await page.locator('#boundary-parent').click();
    await page.locator('#boundary-child').click();
    const toggle = page.locator('#boundary-toggle-backdrop');
    // Safari may leave buttons unfocused on mouse clicks. Activate the action from the keyboard
    // and verify that existing focus stays put.
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.locator('#boundary-tree-state')).toHaveText('true:true:false');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(page.locator('#boundary-tree-state')).toHaveText('true:false:false');
    await page.keyboard.press('Escape');
    await expect(page.locator('#boundary-tree-state')).toHaveText('false:false:false');
});

test('two distinct Escape presses close nested Popovers before the next render', async ({ page }) => {
    const parent = page.locator('#boundary-parent');
    await parent.click();
    await page.locator('#boundary-child').click();
    const action = page.locator('#boundary-toggle-backdrop');
    await expect(action).toBeFocused();

    // Playwright can wait a frame between commands. Dispatch both keys in one browser task,
    // allowing the child to restore focus in the intervening microtask.
    const targets = await action.evaluate(async (button) => {
        const focused: string[] = [];
        for (const target of [button, document.querySelector('#boundary-child')]) {
            if (!target || document.activeElement !== target) break;
            focused.push(target.id);
            target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
            await Promise.resolve();
        }
        return focused;
    });

    expect(targets).toEqual(['boundary-toggle-backdrop', 'boundary-child']);
    await expect(page.locator('#boundary-tree-state')).toHaveText('false:false:false');
    await expect(parent).toBeFocused();
});

test('Tab and Shift+Tab follow tabindex until they reach the actual Popover boundary', async ({
    page,
}) => {
    await page.locator('#boundary-order-trigger').click();
    await expect(page.locator('#boundary-one')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.locator('#boundary-two')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#boundary-one')).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('#boundary-order-trigger')).toBeFocused();
    await expect(page.getByRole('dialog', { name: 'Порядок Tab' })).toHaveCount(0);
});

test('Popover treats the selected radio group as one native tab stop', async ({
    page,
}) => {
    await page.locator('#boundary-radio-trigger').click();
    await expect(page.locator('#boundary-radio-selected')).toBeFocused();
    await expect(page.locator('#boundary-radio-selected')).toBeChecked();
    await expect(page.locator('#boundary-radio-first')).not.toBeChecked();
    // Popover handles plain Tab. Alt+Tab belongs to the system and cannot exercise keyboard exit
    // from the panel.
    await page.keyboard.press('Tab');
    await expect(page.locator('#boundary-radio-after')).toBeFocused();
    await expect(page.getByRole('dialog', { name: 'Нативные radio' })).toHaveCount(0);
});

for (const kind of ['drawer', 'sheet'] as const) {
    test(`${kind} keeps an editing host without tabindex in the native tab order`, async ({
        page,
        browserName,
    }) => {
        await page.locator(`#boundary-${kind}-trigger`).click();
        const editor = page.locator(`#boundary-${kind}-editor`);
        await expect(editor).toBeFocused();
        await expect(editor).not.toHaveAttribute('tabindex');
        await page.keyboard.press(nextBoundaryControlKey(browserName));
        await expect(page.locator(`#boundary-${kind}-end`)).toBeFocused();
        await page.keyboard.press(nextBoundaryControlKey(browserName));
        await expect(editor).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(page.locator(`#boundary-${kind}-trigger`)).toBeFocused();
    });
}
