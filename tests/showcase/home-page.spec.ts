import { expect, test } from '@playwright/test';

/**
 * Exercises the library’s menu from the keyboard. The live button and both source views must
 * reflect the selected values.
 */
test('the home page configures a button through iEX UI menus and preserves selection across code views', async ({
    page,
}) => {
    await page.goto('/');
    const docs = page.getByRole('region', { name: 'Documentation' });
    const variant = docs.getByRole('combobox', { name: 'Variant', exact: true });
    const size = docs.getByRole('combobox', { name: 'Size', exact: true });
    await expect(variant).toBeVisible();
    await expect(variant).toHaveAttribute('data-slot', 'select-trigger');
    await variant.press('Enter');
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.getByRole('option', { name: 'Outline', exact: true }).click();
    await expect(variant).toContainText('Outline');
    await expect(variant).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByRole('listbox')).toHaveCount(0);
    await size.click();
    await expect(page.getByRole('listbox')).toBeVisible();
    await page.keyboard.press('End');
    await page.keyboard.press('Enter');
    await expect(size).toContainText('Large');
    await expect(size).toBeFocused();
    await expect(page.getByRole('listbox')).toHaveCount(0);
    const example = docs.getByRole('button', { name: 'Button', exact: true });
    await expect(example).toHaveAttribute('data-variant', 'outline');
    await expect(example).toHaveAttribute('data-size', 'lg');
    await example.click();
    const code = docs.getByRole('tabpanel');
    await expect(code).toContainText('variant="outline"');
    await expect(code).toContainText('size="lg"');
    await expect(code).toContainText('Done');
    await docs.getByRole('tab', { name: 'TypeScript' }).click();
    await expect(code).toContainText('UiButtonComponent');
    await expect(code).toContainText('variant="outline"');
    await expect(code).toContainText('size="lg"');
});

/**
 * Observe the entire deferred render. A transient resize above the playground can move
 * the tab between pointer down and pointer up even when the final height is correct.
 */
test('deferred example cards keep the button playground in place at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 750 });
    await page.goto('/');
    const examples = page.getByRole('region', { name: 'More live examples' });
    const cards = examples.locator('.more-reserve');
    await expect(cards).toBeAttached();
    await page.evaluate(() => document.fonts.ready);
    const measure = await cards.evaluateHandle((container) => {
        const initial = container.getBoundingClientRect().height;
        let largestShift = 0;
        /**
         * Measure at insertion as well as after the first bindings have settled. Waiting
         * until the next paint alone can miss the browser's intermediate scroll adjustment.
         */
        function sampleHeight(): void {
            const shift = Math.abs(container.getBoundingClientRect().height - initial);
            largestShift = Math.max(largestShift, shift);
        }
        const observer = new MutationObserver(sampleHeight);
        observer.observe(container, { childList: true, subtree: true });
        return (): number => {
            observer.disconnect();
            sampleHeight();
            return largestShift;
        };
    });
    await page.getByRole('tab', { name: 'TypeScript', exact: true }).scrollIntoViewIfNeeded();
    await expect(examples.getByRole('textbox', { name: 'Write a message' })).toBeVisible();
    await expect(examples.getByRole('button', { name: 'Send message' })).toBeDisabled();
    expect(await measure.evaluate((finish) => finish())).toBeLessThanOrEqual(1);
});

/**
 * After switching to a long source file, the keyboard should scroll Code Block independently of
 * the page.
 */
test('home page code regions have accessible names and TypeScript supports keyboard scrolling', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 750 });
    await page.goto('/');
    const docs = page.getByRole('region', { name: 'Documentation' });
    await expect(docs.getByRole('tab', { name: 'HTML' })).toBeVisible();
    await expect(docs.getByRole('region', { name: 'Button HTML' })).toContainText('uiButton');
    await docs.getByRole('tab', { name: 'TypeScript' }).click();
    const source = docs.getByRole('region', { name: 'Button TypeScript' });
    await expect(source).toContainText('ButtonExample');
    await expect(source).toHaveAttribute('tabindex', '0');
    await source.press('End');
    await expect(source).toBeFocused();
    await expect.poll(() => source.evaluate((node) => node.scrollTop)).toBeGreaterThan(0);
    await expect(docs.getByRole('button', { name: 'Copy code' })).toHaveCount(1);
});

/**
 * Input groups preserve native HTML constraints. Showing the password and returning from a tooltip
 * must not submit the form.
 */
test('the home page combines fields, icons, and actions in Input Group and validates locally', async ({
    page,
}) => {
    await page.goto('/');
    const login = page.getByRole('form', { name: 'Welcome back' });
    const email = page.getByLabel('Email address', { exact: true });
    const password = page.getByLabel('Password', { exact: true });
    await expect(email).toBeVisible();
    await expect(email).toHaveAttribute('data-slot', 'input-group-control');
    await expect(password).toHaveAttribute('data-slot', 'input-group-control');
    await expect(login.locator('[data-slot="input-group"]')).toHaveCount(2);
    const submit = login.getByRole('button', { name: 'Sign in to demo' });
    await submit.click();
    await expect(email).toBeFocused();
    await email.fill('example@example.org');
    await password.fill('demo');
    await submit.click();
    await expect(password).toBeFocused();
    await login.getByRole('button', { name: 'Show password' }).click();
    await expect(password).toHaveAttribute('type', 'text');
    await login.getByRole('button', { name: 'Hide password' }).click();
    await expect(password).toHaveAttribute('type', 'password');
    const help = login.getByRole('button', { name: 'Forgot password?' });
    await help.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Back to the form' }).click();
    await expect(help).toBeFocused();
    await expect(login.getByRole('status')).toBeEmpty();
    await password.fill('test-example');
    await submit.click();
    await expect(login.getByRole('status')).toContainText('Success!');
    await expect(page).toHaveURL(/\/$/);
});

/**
 * Checks both widths in different themes. Examples should use the library’s cards and navigation
 * buttons without opening system menus.
 */
test('the home page keeps its live example grid free of native menus at narrow and wide widths', async ({
    page,
}) => {
    await page.goto('/');
    const main = page.getByRole('main');
    const top = page.getByRole('region', { name: 'Live component examples' });
    const theme = page.getByRole('button', { name: 'Toggle theme', exact: true }).first();
    await expect(top.getByRole('heading', { name: 'Calendar', exact: false })).toBeVisible();
    await expect(main.getByRole('link', { name: 'View Components' })).toHaveAttribute(
        'data-slot',
        'button',
    );
    await top.getByRole('heading', { name: 'Calendar', exact: true }).scrollIntoViewIfNeeded();
    await expect(top.locator('ui-calendar')).toBeVisible();
    await top.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    await expect(top.locator('[data-slot="card"]')).toHaveCount(9);
    await expect(main.locator('select:visible, datalist, input[list]')).toHaveCount(0);
    for (const width of [1280, 320]) {
        await page.setViewportSize({ width, height: 860 });
        if ((await theme.getAttribute('aria-pressed')) !== String(width === 320)) {
            await theme.click();
        }
        await expect(theme).toHaveAttribute('aria-pressed', String(width === 320));
        const cards = await top.locator('[data-slot="card"]').evaluateAll(
            /**
             * Measures card bounds after the grid and theme change.
             */
            (nodes) =>
                nodes.map((node) => {
                    const { top, right, bottom, left } = node.getBoundingClientRect();
                    return { top, right, bottom, left };
                }),
        );
        for (const card of cards) {
            expect(card.left).toBeGreaterThanOrEqual(0);
            expect(card.right).toBeLessThanOrEqual(width);
        }
        if (width === 1280) {
            // Each column must align at the top and bottom without the wrappers that previously
            // disrupted mobile tab order.
            const firstRow = cards.slice(0, 3);
            expect(firstRow).toHaveLength(3);
            expect(new Set(firstRow.map((card) => card.top)).size).toBe(1);
            const lastRow = await top
                .locator('.shortcuts, .showcase-calendar, .showcase-login')
                .evaluateAll(
                    /**
                     * Compares bottom edges in physical pixels. In Firefox, adding top and height
                     * can introduce an error of about 0.00003 px.
                     */
                    (items) =>
                        items.map((item) =>
                            Math.round(item.getBoundingClientRect().bottom * devicePixelRatio),
                        ),
                );
            expect(lastRow).toHaveLength(3);
            expect(new Set(lastRow).size).toBe(1);
        } else {
            const vertical = cards.sort((first, second) => first.top - second.top);
            for (let index = 1; index < vertical.length; index++) {
                expect(vertical[index].top).toBeGreaterThan(vertical[index - 1].bottom);
            }
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    }
});
