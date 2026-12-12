import { expect, test } from '@playwright/test';

const path = '/components/radio-group';

/**
 * Label size must not shift the radio buttons’ common axis or adjacent hit targets. Arrow
 * navigation must still reach the next option in RTL.
 */
test('Radio Group aligns options and responds to label clicks in both directions', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto(path);
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    const group = preview.getByRole('radiogroup');
    const current = group.getByRole('radio', { name: 'Comfortable' });
    await expect(current).toBeChecked();
    for (const rtl of [false, true]) {
        if (rtl) await preview.getByRole('button', { name: 'Right-to-left preview' }).click();
        await expect(group).toHaveCSS('direction', rtl ? 'rtl' : 'ltr');
        const positions = await group.getByRole('radio').evaluateAll((inputs) =>
            inputs.map((input) => {
                const { left, top, bottom } = input.getBoundingClientRect();
                return { left, top, bottom };
            }),
        );
        expect(positions).toHaveLength(3);
        for (const [index, position] of positions.entries()) {
            expect(position.left).toBeCloseTo(positions[0].left, 0);
            if (index > 0)
                expect(position.top).toBeGreaterThanOrEqual(positions[index - 1].bottom - 1);
        }
        await group.getByText('Comfortable', { exact: true }).click();
        await current.press(rtl ? 'ArrowLeft' : 'ArrowRight');
        await expect(group.getByRole('radio', { name: 'Compact' })).toBeChecked();
    }
});

/**
 * The error belongs to the unanswered group. A valid choice clears it, and keyboard navigation
 * still skips the unavailable method.
 */
test('selecting an available delivery method clears the error and keyboard navigation skips disabled options', async ({
    page,
}) => {
    await page.goto(path);
    const example = page.locator('[data-example="radio-invalid"]');
    const group = example.getByRole('radiogroup');
    await expect(group).toHaveAttribute('aria-invalid', 'true');
    await expect(group.getByRole('radio', { checked: true })).toHaveCount(0);
    await example.getByText('Standard delivery', { exact: true }).click();
    const standard = group.getByRole('radio', { name: 'Standard delivery' });
    await expect(standard).toBeChecked();
    await expect(group).not.toHaveAttribute('aria-invalid', 'true');
    await expect(example.getByRole('alert')).toHaveCount(0);
    await expect(group.getByRole('radio', { name: 'Pickup unavailable' })).toBeDisabled();
    await standard.press('End');
    await expect(group.getByRole('radio', { name: 'Express delivery' })).toBeFocused();
});

/**
 * Each example reports its own actions. The FormData check submits nothing and resets with the
 * original form value.
 */
test('native form submission and canceled changes show independent messages', async ({ page }) => {
    await page.goto(path);
    const form = page.locator('[data-example="radio-native-form"]');
    const blocked = page.locator('[data-example="radio-cancel"]');
    await form.getByText('Express delivery', { exact: true }).click();
    await form.getByRole('button', { name: 'Validate selection' }).click();
    await expect(form.getByRole('status')).toContainText('express');
    await blocked.getByText('Express delivery', { exact: true }).click();
    await expect(blocked.getByRole('status')).toContainText(/unavailable/);
    await expect(blocked.getByRole('radio', { name: 'Standard delivery' })).toBeChecked();
    await expect(form.getByRole('status')).toContainText('express');
    await form.getByRole('button', { name: 'Reset selection' }).click();
    await expect(form.getByRole('radio', { name: 'Standard delivery' })).toBeChecked();
    await expect(form.getByRole('status')).not.toContainText('express');
});

/**
 * Long labels and enlarged hit targets must fit within the example. An Arabic sample exercises the
 * RTL layout.
 */
test('detailed examples fit a phone screen and support RTL', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto(path);
    const examples = page.locator('iex-radio-group-examples');
    await expect(examples).toBeVisible();
    expect(
        await examples.evaluate((node) => node.scrollWidth - node.clientWidth),
    ).toBeLessThanOrEqual(1);
    const rtl = examples.locator('[data-example="radio-rtl"]');
    const group = rtl.getByRole('radiogroup');
    await expect(group).toHaveCSS('direction', 'rtl');
    await group.getByRole('radio', { name: 'قياسي' }).press('ArrowLeft');
    await expect(group.getByRole('radio', { name: 'سريع' })).toBeChecked();
});

/**
 * Paired labels share a row on wide screens. The card description is clickable while its
 * accessible name stays short.
 */
test('paired headings align and clicking a card description selects the plan', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto(path);
    const examples = page.locator('iex-radio-group-examples');
    const team = examples.getByRole('radio', { name: 'Team', exact: true });
    await expect(team).toHaveAccessibleDescription('Share projects with others.');
    await examples.getByText('Share projects with others.').click();
    await expect(team).toBeChecked();
    const headings = await examples
        .locator('section')
        .evaluateAll((sections) =>
            sections.map(
                (section) => section.querySelector('h3,legend')?.getBoundingClientRect().top,
            ),
        );
    for (let i = 0; i < headings.length; i += 2) {
        expect(headings[i + 1]).toBeCloseTo(headings[i] ?? -1, 0);
    }
});

/**
 * Reactive Forms commits the value when focus leaves the group. Signal Forms updates immediately
 * and leaves the adjacent group unchanged.
 */
test('form examples distinguish selection on blur from immediate updates', async ({ page }) => {
    await page.goto(path);
    const reactive = page.locator('[data-example="radio-angular-forms"]');
    const signal = page.locator('[data-example="radio-signal"]');
    const standard = reactive.getByRole('radio', { name: 'Standard delivery' });
    await standard.press('Space');
    await standard.press('ArrowDown');
    await expect(reactive.getByRole('status')).toContainText('null');
    await page.keyboard.press('Tab');
    await expect(reactive.getByRole('status')).toContainText('express');
    await signal.getByText('Compact', { exact: true }).click();
    await expect(signal.getByRole('status')).toContainText('compact');
    await reactive.getByRole('button', { name: 'Clear value' }).click();
    await expect(reactive.getByRole('status')).toContainText('null');
    await expect(signal.getByRole('status')).toContainText('compact');
});

/**
 * A local theme change must remain visible on a dark site. Preserve the selected option, example
 * positions, and surrounding article theme.
 */
test('Radio Group changes only the examples’ theme in both site modes', async ({ page }) => {
    await page.goto('/components/radio-group#examples');
    const globalTheme = page.getByRole('button', { name: 'Toggle theme', exact: true });
    const examples = page.locator('iex-radio-group-examples');
    const localTheme = examples.locator('footer button');
    const title = examples.getByRole('heading', { name: 'Horizontal layout' });
    const choice = examples.getByRole('radio', { name: 'Grid', exact: true });
    await choice.check();
    for (const dark of [true, false]) {
        await globalTheme.click();
        await expect(globalTheme).toHaveAttribute('aria-pressed', String(dark));
        const color = await title.evaluate((element) => getComputedStyle(element).color);
        const height = await examples.evaluate((element) => element.getBoundingClientRect().height);
        await localTheme.click();
        await expect(title).not.toHaveCSS('color', color);
        await expect(globalTheme).toHaveAttribute('aria-pressed', String(dark));
        expect(await examples.evaluate((element) => element.getBoundingClientRect().height)).toBe(
            height,
        );
        await expect(choice).toBeChecked();
        await localTheme.click();
        await expect(title).toHaveCSS('color', color);
    }
});
