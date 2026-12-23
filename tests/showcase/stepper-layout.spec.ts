import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';
import { chooseOption } from '../helpers/ui-actions';

/**
 * Opens the live catalog example and waits for all controls. Limit element queries to the example
 * so they exclude later documentation snippets.
 *
 * @param page A showcase tab.
 * @returns The interactive example region after its module loads.
 */
async function openWorkspace(page: Page): Promise<Locator> {
    await page.goto('/components/stepper');
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    await expect(preview.locator('ui-stepper-trigger button')).toHaveCount(3);
    await page.evaluate(async () => {
        await document.fonts.ready;
    });
    return preview;
}

/**
 * Checks circle, text, and line positions after labels wrap. Measure gaps from the visible edges
 * of both circles in either direction. Allow one pixel for fractional column widths.
 *
 * @param stepper The example root in the current orientation.
 */
async function expectAlignedSteps(stepper: Locator): Promise<void> {
    const layout = await stepper.evaluate((root) => {
        /**
         * Measures a visible part of a step, including display: contents layouts. Report a missing
         * component part as a separate contract failure.
         */
        function bounds(item: Element, part: string): DOMRect {
            const target = item.querySelector('ui-stepper-' + part + ' > :first-child');
            if (!target) throw new Error('Missing stepper part ' + part);
            return target.getBoundingClientRect();
        }

        const horizontal = root.getAttribute('data-orientation') === 'horizontal';
        const rtl = getComputedStyle(root).direction === 'rtl';
        const steps = Array.from(root.querySelectorAll('ui-stepper-item'));
        const items = steps.map((item) => {
            const circle = bounds(item, 'indicator');
            const title = bounds(item, 'title');
            const frame = item.getBoundingClientRect();
            const gap = horizontal
                ? title.top - circle.bottom
                : rtl
                  ? circle.left - title.right
                  : title.left - circle.right;
            return {
                gap,
                overflow: Math.max(frame.left - title.left, title.right - frame.right),
                diameter: circle.width,
                distortion: Math.abs(circle.width - circle.height),
            };
        });

        const connectors = steps.slice(0, -1).map((item, index) => {
            const start = bounds(item, 'indicator');
            const end = bounds(steps[index + 1], 'indicator');
            const line = bounds(item, 'separator');
            if (!horizontal) {
                const axis = line.left + line.width / 2;
                return {
                    startOffset: axis - start.left - start.width / 2,
                    endOffset: axis - end.left - end.width / 2,
                    startGap: line.top - start.bottom,
                    endGap: end.top - line.bottom,
                };
            }
            const axis = line.top + line.height / 2;
            return {
                startOffset: axis - start.top - start.height / 2,
                endOffset: axis - end.top - end.height / 2,
                startGap: rtl ? start.left - line.right : line.left - start.right,
                endGap: rtl ? line.left - end.right : end.left - line.right,
            };
        });
        return { items, connectors, overflow: root.scrollWidth - root.clientWidth };
    });

    for (const line of layout.connectors) {
        expect(Math.abs(line.startOffset)).toBeLessThanOrEqual(1);
        expect(Math.abs(line.endOffset)).toBeLessThanOrEqual(1);
        expect(line.startGap).toBeGreaterThanOrEqual(2);
        expect(line.endGap).toBeGreaterThanOrEqual(2);
        expect(Math.abs(line.startGap - line.endGap)).toBeLessThanOrEqual(1);
    }
    for (const item of layout.items) {
        expect(item.diameter).toBeGreaterThanOrEqual(28);
        expect(item.distortion).toBeLessThanOrEqual(1);
        expect(item.gap).toBeGreaterThanOrEqual(4);
        expect(item.overflow).toBeLessThanOrEqual(1);
    }
    expect(layout.overflow).toBeLessThanOrEqual(1);
}

test('Stepper preserves connector alignment and label spacing when switching to RTL', async ({
    page,
}) => {
    const preview = await openWorkspace(page);
    const stepper = preview.locator('ui-stepper');
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expect(stepper).toHaveCSS('direction', 'rtl');
    await expectAlignedSteps(stepper);
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expectAlignedSteps(stepper);
});

test('Stepper moves the single tab stop with focus and preserves selection', async ({ page }) => {
    const preview = await openWorkspace(page);
    const stepper = preview.locator('ui-stepper');
    const selected = stepper.locator('button[aria-current="step"]');
    const forward =
        (await stepper.getAttribute('data-orientation')) === 'horizontal'
            ? 'ArrowRight'
            : 'ArrowDown';
    await selected.press(forward);
    await expect(selected).not.toBeFocused();
    await expect(stepper.locator('button[tabindex="0"]')).toBeFocused({ timeout: 2000 });
    await expect(selected).toHaveAttribute('tabindex', '-1');
    await expect(stepper.locator('button[tabindex="0"]')).toHaveCount(1);
});

test('Stepper associates headings with native buttons and shows step numbers', async ({ page }) => {
    const preview = await openWorkspace(page);
    const stepper = preview.locator('ui-stepper');
    await expect(stepper).toHaveRole('list', { timeout: 2000 });
    await expect(stepper.getByRole('listitem')).toHaveCount(3);
    await expect(stepper.locator('ui-stepper-indicator').first()).toHaveText('1');
    await expect(stepper.locator('ui-stepper-separator').first()).toHaveAttribute(
        'aria-hidden',
        'true',
    );
    const first = stepper.getByRole('button').first();
    await expect(first).toHaveText('Details');
    await expect(first).toHaveAccessibleName('Details');
    await expect(first).toHaveAccessibleDescription('Workspace name');
    await expect(first).toHaveAttribute('aria-current', 'step');
    await expect(stepper.getByRole('button').last()).toBeDisabled();
});

/**
 * The number and description are clickable but must not replace the button name. Check native
 * mouse activation and disabled step behavior.
 */
test('Stepper activates an enabled step from its number or description', async ({ page }) => {
    const preview = await openWorkspace(page);
    const steps = preview.locator('ui-stepper-item');
    const access = steps.nth(1).getByRole('button');
    const indicator = steps.nth(1).locator('ui-stepper-indicator > span');
    const name = preview.getByRole('textbox', { name: 'Workspace name' });
    await name.fill('');
    await expect(access).toBeDisabled();
    // Locator.click waits for a label’s associated button to become enabled. Click the visible
    // indicator’s coordinates to test native blocking.
    await indicator.scrollIntoViewIfNeeded();
    const bounds = await indicator.boundingBox();
    if (!bounds) throw new Error('The disabled step indicator is not visible.');
    await page.mouse.click(bounds.x + bounds.width / 2, bounds.y + bounds.height / 2);
    await expect(steps.first().getByRole('button')).toHaveAttribute('aria-current', 'step');
    await expect(name).toHaveValue('');
    await name.fill('Design team');
    await expect(access).toBeEnabled();
    await indicator.click();
    await expect(access).toHaveAttribute('aria-current', 'step');
    await steps.first().locator('ui-stepper-description > span').click();
    await expect(steps.first().getByRole('button')).toHaveAttribute('aria-current', 'step');
});

test('Stepper wraps long labels in both orientations at 320 px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    const preview = await openWorkspace(page);
    const stepper = preview.locator('ui-stepper');
    const vertical = preview.getByRole('button', { name: 'Vertical', exact: true });
    await expect(vertical).toBeVisible({ timeout: 2500 });
    await expect(stepper).toHaveAttribute('data-orientation', 'horizontal');
    // Replace only the rendered text to simulate a long translated word independently of Angular
    // internals or build mode.
    await stepper
        .locator('ui-stepper-title > span')
        .first()
        .evaluate((label) => {
            label.textContent = 'AdministratorsAndWorkspacePermissions';
        });
    await stepper
        .locator('ui-stepper-description > span')
        .first()
        .evaluate((description) => {
            description.textContent = 'DeliveryAndAdministrationOfWorkspaceNotifications';
        });
    await expectAlignedSteps(stepper);
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expectAlignedSteps(stepper);
    await vertical.click();
    await expect(stepper).toHaveAttribute('data-orientation', 'vertical');
    await expectAlignedSteps(stepper);
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expectAlignedSteps(stepper);
    expect(
        await preview.evaluate((element) => element.scrollWidth - element.clientWidth),
    ).toBeLessThanOrEqual(1);
});

test('Stepper keeps data on return, blocks an empty name, and supports starting over', async ({
    page,
}) => {
    const preview = await openWorkspace(page);
    const field = preview.getByRole('textbox', { name: 'Workspace name' });
    const next = preview.getByRole('button', { name: 'Next', exact: true });
    const back = preview.getByRole('button', { name: 'Back', exact: true });
    const steps = preview.locator('ui-stepper');
    await expect(field).toBeVisible({ timeout: 2500 });
    await expect(back).toBeDisabled();
    await field.fill('   ');
    await expect(next).toBeDisabled();
    await expect(steps.getByRole('button', { name: 'Access' })).toBeDisabled();
    await field.fill('Design team');
    await next.click();
    await expect(preview.getByText('Step 2 of 3', { exact: true })).toBeVisible();
    await expect(steps.locator('ui-stepper-item').first()).toHaveAttribute(
        'data-state',
        'completed',
    );
    const access = preview.getByRole('combobox', { name: 'Default access' });
    await expect(access).toHaveAttribute('aria-haspopup', 'listbox');
    await chooseOption(page, access, 'Anyone with the link');
    await back.click();
    await expect(field).toHaveValue('Design team');
    await next.click();
    await expect(access).toHaveText('Anyone with the link');
    await next.click();
    await expect(preview.getByText('Design team', { exact: true })).toBeVisible();
    await expect(preview.getByText('Anyone with the link', { exact: true })).toBeVisible();
    await preview.getByRole('button', { name: 'Finish', exact: true }).click();
    await expect(preview.getByText('Design team is ready.', { exact: true })).toBeVisible();
    await preview.getByRole('button', { name: 'Start over', exact: true }).click();
    await expect(field).not.toHaveValue('Design team');
    await expect(back).toBeDisabled();
});

test('Stepper respects RTL and vertical keys while skipping disabled steps', async ({ page }) => {
    const preview = await openWorkspace(page);
    const steps = preview.locator('ui-stepper').getByRole('button');
    const initial = steps.first();
    const second = steps.nth(1);
    const last = steps.last();
    await expect(last).toBeDisabled({ timeout: 2500 });
    await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
    await expect(initial).toHaveCSS('direction', 'rtl');
    await initial.press('End');
    await expect(second).toBeFocused();
    await second.press('Enter');
    await expect(second).toHaveAttribute('aria-current', 'step');
    await second.press('ArrowLeft');
    await expect(last).toBeFocused();
    await last.press('ArrowRight');
    await expect(second).toBeFocused();
    await preview.getByRole('button', { name: 'Vertical', exact: true }).click();
    await expect(preview.locator('ui-stepper')).toHaveAttribute('data-orientation', 'vertical');
    await second.press('ArrowDown');
    await expect(last).toBeFocused();
    await last.press('Space');
    await expect(last).toHaveAttribute('aria-current', 'step');
    await last.press('ArrowUp');
    await expect(second).toBeFocused();
    await second.press('Home');
    await expect(initial).toBeFocused();
    await expect(last).toHaveAttribute('aria-current', 'step');
});

test('Stepper centers two-line labels against vertical indicators', async ({ page }) => {
    const preview = await openWorkspace(page);
    await preview.getByRole('button', { name: 'Vertical', exact: true }).click();
    await expect(preview.locator('ui-stepper')).toHaveAttribute('data-orientation', 'vertical');
    const offsets = await preview.locator('ui-stepper-item').evaluateAll((items) =>
        items.map((item) => {
            const badge = item
                .querySelector('ui-stepper-indicator > span')
                ?.getBoundingClientRect();
            const title = item.querySelector('ui-stepper-title > span')?.getBoundingClientRect();
            const caption = item
                .querySelector('ui-stepper-description > span')
                ?.getBoundingClientRect();
            if (!badge || !title || !caption)
                throw new Error('Expected an indicator and both labels.');
            return Math.abs((badge.top + badge.bottom - title.top - caption.bottom) / 2);
        }),
    );
    expect(offsets).toHaveLength(3);
    expect(Math.max(...offsets)).toBeLessThanOrEqual(1);
});

test('Stepper keeps buttons in place between data entry and summary', async ({ page }) => {
    const preview = await openWorkspace(page);
    const back = preview.getByRole('button', { name: 'Back', exact: true });
    const next = preview.getByRole('button', { name: 'Next', exact: true });
    const initial = await back.boundingBox();
    expect(initial).not.toBeNull();
    await next.click();
    await next.click();
    await expect(preview.getByRole('button', { name: 'Finish', exact: true })).toBeVisible();
    const review = await back.boundingBox();
    expect(review).toEqual(initial);
});
