import { expect, test, type Page } from '@playwright/test';

for (const viewport of [
    { width: 1280, height: 900 },
    { width: 390, height: 844 },
]) {
    for (const mode of ['light', 'dark'] as const) {
        test.describe(`UI SDK ${viewport.width}px ${mode}`, () => {
            test.use({ viewport });

            test.beforeEach(async ({ page }) => {
                await page.goto('/docs/ui-sdk');
                await expect(page.locator('[data-sdk-hydrated]')).toHaveAttribute(
                    'data-sdk-hydrated',
                    'true',
                );
                const theme = page.getByRole('button', { name: 'Toggle theme', exact: true });
                const dark = (await theme.getAttribute('aria-pressed')) === 'true';
                if (dark !== (mode === 'dark')) {
                    await theme.click();
                }
                await expect(theme).toHaveAttribute('aria-pressed', String(mode === 'dark'));
            });

            test('fuzzy search preserves text, navigation, and the standard filter', async ({ page }) => {
                const errors: string[] = [];
                page.on('pageerror', (error) => errors.push(error.message));
                const fuzzy = page.locator('[data-sdk-fuzzy]');
                const native = page.locator('[data-sdk-native]');
                await fuzzy.locator('input').fill('opst');

                await expect(fuzzy.locator('[data-value="Open settings"]')).toBeVisible();
                await expect(native.locator('[data-value="Open settings"]')).toBeHidden();
                await expect(fuzzy.locator('mark')).toHaveText(['Op', 's', 't']);
                await fuzzy.locator('input').press('ArrowDown');
                await fuzzy.locator('input').press('Enter');
                await expect(
                    page.getByRole('status').filter({ hasText: 'Selected: Open settings' }),
                ).toBeVisible();
                // Read both bounds in the same frame. The browser may still be scrolling the
                // selected command, making separate boundingBox measurements unreliable.
                const overlap = await fuzzy.evaluate((element) => {
                    const command = element.querySelector('ui-command');
                    const status = element.closest('search')?.nextElementSibling;
                    if (!command || !status) {
                        throw new Error('Missing bounds for the list and selected result.');
                    }
                    return (
                        command.getBoundingClientRect().bottom - status.getBoundingClientRect().top
                    );
                });
                expect(overlap).toBeLessThanOrEqual(1);

                const framework = page.locator('[data-sdk-combobox] input[role="combobox"]');
                await framework.fill('agl');
                const angular = page.getByRole('option', { name: 'Angular Material', exact: true });
                await expect(angular).toBeVisible();
                await expect(
                    page.getByRole('option', { name: 'Solid Start', exact: true }),
                ).toBeHidden();
                await framework.press('Enter');
                await expect(framework).toHaveValue('Angular Material');
                await expect(angular).toBeHidden();

                expect(
                    await page.evaluate(
                        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
                    ),
                ).toBe(true);
                expect(errors).toEqual([]);
                await page.evaluate(() => window.scrollTo(0, 0));
                await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
                await page.screenshot({
                    path: `dist/verification/ui-sdk-${viewport.width}-${mode}.png`,
                    fullPage: true,
                });
            });

            test('keyboard input preserves Angular Forms behavior, cancellation, and route isolation', async ({
                page,
            }) => {
                const panel = page.locator('#sdk-typeahead');
                const name = panel.getByRole('textbox', { name: 'Workspace name', exact: true });
                const trigger = panel.getByRole('combobox', {
                    name: 'Workspace region',
                    exact: true,
                });
                const toggle = panel.getByRole('switch', { name: 'Email updates', exact: true });
                const model = panel.locator('[data-sdk-model]');
                const feedback = panel.locator('[data-sdk-result]');
                await expect(model).toHaveText('Apollo | false | asia');
                await name.fill('Atlas');
                await toggle.press('Space');
                await trigger.press('e');
                await expect(trigger).toBeFocused();
                await expect(trigger).toContainText('Europe');
                await expect(trigger).toHaveAttribute('aria-expanded', 'false');

                await panel.getByRole('button', { name: 'Apply workspace', exact: true }).click();
                await expect(model).toHaveText('Atlas | true | europe');
                await expect(panel.locator('[data-sdk-dirty]')).toHaveText('true | true');
                await expect(panel.locator('[data-sdk-applied]')).toHaveText('1');
                await expect(name).toHaveValue('Atlas');
                await expect(toggle).toBeChecked();
                await expect(feedback).toHaveText('Workspace applied.');

                await trigger.click();
                await page.getByRole('option', { name: 'Restricted region', exact: true }).click();
                await expect(feedback).toHaveText('Restricted region is unavailable.');
                await expect(model).toHaveText('Atlas | true | europe');
                if (viewport.width < 768) {
                    await expect(page.getByRole('dialog', { name: 'Workspace region' })).toBeVisible();
                    await expect(trigger).toHaveCount(0);
                }
                await expect(panel.locator('button[role="combobox"]')).toContainText('Europe');
                await page.keyboard.press('Escape');
                await expect(trigger).toContainText('Europe');
                await expect(trigger).toBeFocused();

                await followDocumentationLink(page, 'Components');
                await expect(page).toHaveURL(/\/components$/);
                await followDocumentationLink(page, 'UI SDK');
                await expect(page).toHaveURL(/\/docs\/ui-sdk$/);
                await expect(model).toHaveText('Apollo | false | asia');
                await expect(name).toHaveValue('Apollo');
                await expect(toggle).not.toBeChecked();
                await expect(trigger).toContainText('Asia');
                await expect(panel.locator('[data-sdk-applied]')).toHaveText('0');
                await expect(panel.locator('[data-sdk-dirty]')).toHaveText('false | false');
                await expect(feedback).toHaveText('');
            });
        });
    }
}

/**
 * Navigates from the open menu or documentation sidebar. On mobile, follow the link inside the
 * dialog without accessing navigation behind it.
 *
 * @param page A page with the example or catalog already loaded.
 * @param name Visible name of the destination section.
 */
async function followDocumentationLink(page: Page, name: 'Components' | 'UI SDK'): Promise<void> {
    const trigger = page.getByRole('button', { name: 'Open menu', exact: true });
    const mobile = await trigger.isVisible();
    const menu = page.getByRole('dialog', { name: 'iEX UI navigation' });
    if (mobile) {
        await trigger.click();
        await expect(menu).toBeVisible();
    }
    const navigation = mobile
        ? menu
        : page.getByRole('navigation', { name: 'Documentation and components' });
    await navigation.getByRole('link', { name, exact: true }).click();
    if (mobile) {
        await expect(menu).toBeHidden();
    }
}
