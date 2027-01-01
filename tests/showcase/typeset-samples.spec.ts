import { expect, test } from '@playwright/test';

/**
 * Checks different document structures at the largest font setting. Code and wide tables may
 * scroll internally. The sample must fit its column even after the selected font loads.
 */
test('Typeset displays all eight samples in a narrow column', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/typeset?scale=18&item=docs');
    const choices = page.getByRole('group', { name: 'Sample', exact: true });
    const sample = page.locator('iex-typeset-sample');
    const examples = [
        ['Docs', 'Tracking progress in Angular', 'math'],
        ['Chat', 'Find the overflow', 'pre code'],
        ['Article', 'The last train to the coast', 'figure figcaption'],
        ['Changelog', 'Margin changelog', 'time'],
        ['Notes', 'Print review', 'label input[type="checkbox"]'],
        ['Recipe', 'Pear and oat crumble', 'ol li'],
        ['Tailwind', 'Typography with Tailwind CSS', 'dl dd'],
        ['Elements', 'Anatomy of a field guide', 'details summary'],
    ] as const;

    for (const [label, heading, element] of examples) {
        await choices.getByRole('button', { name: label, exact: true }).click();
        await expect(sample.getByRole('heading', { name: heading, exact: true })).toBeVisible();
        await expect(sample.locator(element).first()).toBeVisible();
        const bounds = await sample.evaluate(
            /**
             * Compares content width with the visible area and viewport.
             * @param host Root element of the selected sample.
             * @returns Dimensions after text layout.
             */
            async (host) => {
                await document.fonts.ready;
                const rect = host.getBoundingClientRect();
                return {
                    left: rect.left,
                    right: rect.right,
                    excess: host.scrollWidth - host.clientWidth,
                };
            },
        );
        expect(bounds.left, label).toBeGreaterThanOrEqual(0);
        expect(bounds.right, label).toBeLessThanOrEqual(320);
        expect(bounds.excess, label).toBeLessThanOrEqual(1);
    }
});

/**
 * Exercises document actions from the keyboard. Resizing must preserve checked state. Changing
 * samples must remove the old task list from the accessibility tree.
 */
test('Typeset lets users check off a task and read additional details', async ({ page }) => {
    await page.goto('/typeset?item=notes');
    const sample = page.locator('iex-typeset-sample');
    const task = sample.getByRole('checkbox', { name: 'Check the fold on a paper proof' });
    await expect(task).not.toBeChecked();
    await task.press('Space');
    await expect(task).toBeChecked();

    await page.getByRole('combobox', { name: 'Size', exact: true }).click();
    await page.getByRole('option', { name: '18px', exact: true }).click();
    await expect(sample).toHaveCSS('font-size', '18px');
    await expect(task).toBeChecked();

    await page
        .getByRole('group', { name: 'Sample', exact: true })
        .getByRole('button', { name: 'Elements', exact: true })
        .click();
    await expect(task).toHaveCount(0);
    const summary = sample.locator('summary').filter({ hasText: 'Print settings' });
    const settings = sample.locator('details pre');
    await expect(summary).toBeVisible();
    await expect(settings).toBeHidden();
    await summary.press('Enter');
    await expect(settings).toBeVisible();
    await summary.press('Enter');
    await expect(settings).toBeHidden();
});

/**
 * A block equation must retain math layout. Plain display: block places operators on separate
 * lines and stretches the fraction bar across the document.
 */
test('Typeset keeps the fraction and equation operators on one line', async ({ page }) => {
    await page.goto('/typeset?item=docs');
    const equation = page.locator('iex-typeset-sample math');
    await expect(equation).toBeVisible();
    const positions = await equation.locator('mo').evaluateAll(
        /**
         * Accounts for glyph size and fractional baseline positions.
         * @param operators Multiplication, approximation, and percent signs in reading order.
         * @returns Center coordinates of the symbols in pixels.
         */
        (operators) => {
            const centers = [];
            for (const operator of operators) {
                const rect = operator.getBoundingClientRect();
                centers.push({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
            }
            return centers;
        },
    );
    expect(positions).toHaveLength(3);
    expect(positions[0].x).toBeLessThan(positions[1].x);
    expect(positions[1].x).toBeLessThan(positions[2].x);
    expect(Math.abs(positions[0].y - positions[2].y)).toBeLessThan(4);
});

/**
 * On phones the reference table exceeds the column width. WebKit requires an explicit focus target
 * for users to scroll it with a hardware keyboard.
 */
test('arrow keys scroll a wide Typeset table', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/typeset?item=docs&scale=18');
    const table = page.getByRole('table', { name: 'Progress inputs' });
    await table.focus();
    await expect(table).toBeFocused();
    // WebKit starts scrolling on the next frame while the key is held down.
    await page.keyboard.down('ArrowRight');
    try {
        await expect
            .poll(
                /**
                 * Waits for the table itself to scroll while the parent page stays still.
                 * @returns Horizontal scroll position in pixels.
                 */
                () =>
                    table.evaluate(
                        /**
                         * Reads the current position in the browser context.
                         * @param element Scroll region containing the table columns.
                         */
                        (element) => element.scrollLeft,
                    ),
            )
            .toBeGreaterThan(0);
    } finally {
        await page.keyboard.up('ArrowRight');
    }
});

/**
 * A displayed equation can scroll independently at large text sizes. Verify keyboard
 * access in reading order, including a visible focus outline and an exit to the next link.
 */
test('the displayed formula follows the progress table in the tab order', async ({
    page,
    browserName,
}) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/typeset?scale=18&item=docs');
    const sample = page.locator('iex-typeset-sample');
    const table = sample.getByRole('table', { name: 'Progress inputs' });
    const formula = sample.locator('math');
    await table.press('Tab');
    await expect(formula).toBeFocused();
    await expect(formula).toHaveCSS('outline-style', 'solid');
    // Option+Tab includes native links in WebKit on macOS.
    await page.keyboard.press(
        browserName === 'webkit' && process.platform === 'darwin' ? 'Alt+Tab' : 'Tab',
    );
    await expect(sample.getByRole('link', { name: 'live examples' })).toBeFocused();
});
