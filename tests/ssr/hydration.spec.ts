import { expect, test, type Page } from '@playwright/test';

function observeErrors(page: Page) {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') {
            errors.push(message.text());
        }
    });
    return errors;
}

/** Compare the browser’s DOMRects with the native visualViewport. */
async function fitsVisibleViewport(page: Page, selector: string): Promise<boolean> {
    return page.locator(selector).evaluate((element) => {
        const bounds = element.getBoundingClientRect();
        const viewport = window.visualViewport;
        const left = viewport?.offsetLeft ?? 0;
        const top = viewport?.offsetTop ?? 0;
        const width = viewport?.width ?? window.innerWidth;
        const height = viewport?.height ?? window.innerHeight;
        // Allow two pixels for CDK’s subpixel rounding. A panel obscured by the keyboard or its
        // container must still fail.
        return (
            bounds.width > 0 &&
            bounds.height > 0 &&
            bounds.left >= left - 2 &&
            bounds.top >= top - 2 &&
            bounds.right <= left + width + 2 &&
            bounds.bottom <= top + height + 2
        );
    });
}

/**
 * Reuse server controls, release temporary validation errors without losing the
 * caller's grammar warning and attach the dialog to a browser-only portal.
 */
test('hydration reuses server DOM and IDs and an open Dialog creates a browser portal', async ({
    page,
}) => {
    const errors = observeErrors(page);
    let releaseScripts!: () => void;
    const scriptsAllowed = new Promise<void>((resolve) => {
        releaseScripts = resolve;
    });

    // Save the server-rendered node objects before Angular loads. Comparing innerHTML or text
    // alone would miss a full DOM replacement.
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (route) => {
        await scriptsAllowed;
        await route.continue();
    });
    try {
        const response = await page.goto('/ssr', { waitUntil: 'commit' });
        expect(response?.status()).toBe(200);
        await expect(page.locator('#ssr-fixture')).toHaveAttribute('data-hydrated', 'pending');
        const input = page.locator('#hydration-input');
        const note = page.locator('#hydration-invalid-note');
        const grammar = page.locator('#hydration-grammar');
        const nativeError = page.locator('#hydration-native-error');
        await expect(input).toHaveValue('Preserved server value');
        await expect(page.locator('#hydration-textarea')).toHaveValue('Preserved textarea value');
        for (const field of [input, note, grammar, nativeError]) {
            await expect(field).toHaveAttribute('aria-invalid', 'true');
        }
        await expect(
            page.getByRole('button', { name: 'SSR native toggle', exact: true }),
        ).toHaveAttribute('aria-pressed', 'true');
        await expect(
            page.getByRole('button', { name: 'SSR second toggle', exact: true }),
        ).toHaveAttribute('aria-pressed', 'false');
        await expect(page.locator('.cdk-overlay-container')).toHaveCount(0);
        const initialIds = await page.evaluate(() => {
            const nodes = Array.from(document.querySelectorAll<HTMLElement>('#ssr-fixture [id]'));
            Reflect.set(
                window,
                '__iexServerNodes',
                nodes.map((node) => ({ id: node.id, node })),
            );
            return nodes.map((node) => node.id);
        });
        expect(initialIds.length).toBeGreaterThan(10);
        expect(new Set(initialIds).size).toBe(initialIds.length);
        const initialCascadeId = await page
            .locator('ui-cascade-select button[aria-controls]')
            .getAttribute('aria-controls');
        expect(initialCascadeId).toMatch(/^ui-cascade-select-panel-/);
        await page.evaluate(() => {
            // Keep nodes without IDs as well. A closed CascadeSelect panel’s future ID exists only
            // in the trigger’s aria-controls.
            const attributes = ['aria-controls', 'aria-labelledby', 'aria-describedby'];
            const nodes = Array.from(
                document.querySelectorAll<HTMLElement>(
                    '#ssr-fixture [aria-controls],#ssr-fixture [aria-labelledby],#ssr-fixture [aria-describedby]',
                ),
            );
            Reflect.set(
                window,
                '__iexServerReferences',
                nodes.map((node) => ({
                    node,
                    values: attributes.map((attribute) => node.getAttribute(attribute)),
                })),
            );
        });
        releaseScripts();
        await expect(page.locator('#ssr-fixture')).toHaveAttribute('data-hydrated', 'ready');
        await expect(page.locator('#hydration-textarea')).toHaveValue('Preserved textarea value');
        await expect(input).not.toHaveAttribute('aria-invalid');
        await expect(note).not.toHaveAttribute('aria-invalid');
        await expect(grammar).toHaveAttribute('aria-invalid', 'grammar');
        await expect(nativeError).toHaveAttribute('aria-invalid', 'true');
        await expect(page.locator('[data-ui-ssr-invalid]')).toHaveCount(0);
        const dialog = page.getByRole('dialog', { name: 'SSR initially open dialog', exact: true });
        await expect(dialog).toBeVisible();
        const replaced = await page.evaluate(() => {
            const records = Reflect.get(window, '__iexServerNodes') as Array<{
                id: string;
                node: HTMLElement;
            }>;
            return records
                .filter(({ id, node }) => !node.isConnected || document.getElementById(id) !== node)
                .map(({ id }) => id);
        });
        expect(replaced).toEqual([]);
        const changedReferences = await page.evaluate(() => {
            const attributes = ['aria-controls', 'aria-labelledby', 'aria-describedby'];
            const records = Reflect.get(window, '__iexServerReferences') as Array<{
                node: HTMLElement;
                values: Array<string | null>;
            }>;
            return records.filter(
                ({ node, values }) =>
                    !node.isConnected ||
                    attributes.some(
                        (attribute, index) => node.getAttribute(attribute) !== values[index],
                    ),
            ).length;
        });
        expect(changedReferences).toBe(0);
        expect(
            await dialog.evaluate((element) => element.closest('.cdk-overlay-container') !== null),
        ).toBe(true);
        expect(await dialog.evaluate((element) => element.closest('.ssr-contained') === null)).toBe(
            true,
        );
        await expect(page.locator('#ssr-dialog-input')).toBeFocused();
        await expect.poll(() => fitsVisibleViewport(page, '.ui-dialog-panel')).toBe(true);
        await page.getByRole('button', { name: 'Close SSR dialog', exact: true }).click();
        await expect(dialog).toBeHidden();
        // Verify independent activation of both buttons after hydration.
        const nativeToggle = page.getByRole('button', { name: 'SSR native toggle', exact: true });
        const secondToggle = page.getByRole('button', { name: 'SSR second toggle', exact: true });
        await nativeToggle.click();
        await expect(nativeToggle).toHaveAttribute('aria-pressed', 'false');
        await secondToggle.click();
        await expect(secondToggle).toHaveAttribute('aria-pressed', 'true');
        const cascadeTrigger = page.locator('ui-cascade-select button[aria-controls]');
        await expect(cascadeTrigger).toHaveAttribute('aria-controls', initialCascadeId!);
        await cascadeTrigger.click();
        const cascadePanel = page.getByRole('dialog', { name: 'SSR cascade root', exact: true });
        await expect(cascadePanel).toHaveAttribute('id', initialCascadeId!);
        await page.keyboard.press('Escape');
        await expect(cascadePanel).toBeHidden();
        await page.getByRole('tab', { name: 'SSR security', exact: true }).click();
        await expect(
            page.getByRole('tabpanel', { name: 'SSR security', exact: true }),
        ).toContainText('SSR security content');
        expect(errors).toEqual([]);
    } finally {
        releaseScripts();
    }
});

test('the popover escapes transform and contain boundaries and stays within visualViewport after native resizing', async ({
    page,
}) => {
    const errors = observeErrors(page);
    await page.goto('/ssr');
    await expect(page.locator('#ssr-fixture')).toHaveAttribute('data-hydrated', 'ready');
    const dialog = page.getByRole('dialog', { name: 'SSR initially open dialog', exact: true });
    await expect(dialog).toBeVisible();
    await page.getByRole('button', { name: 'Close SSR dialog', exact: true }).click();
    await expect(dialog).toBeHidden();
    const trigger = page.getByRole('button', {
        name: 'SSR contained popover trigger',
        exact: true,
    });
    await trigger.click();
    const popover = page.getByRole('dialog', { name: 'SSR contained popover', exact: true });
    await expect(popover).toBeVisible();
    expect(await popover.evaluate((element) => element.closest('.ssr-contained') === null)).toBe(
        true,
    );
    expect(
        await popover.evaluate((element) => element.closest('.cdk-overlay-container') !== null),
    ).toBe(true);
    await expect.poll(() => fitsVisibleViewport(page, '[data-slot="popover-content"]')).toBe(true);
    await page.setViewportSize({ width: 390, height: 420 });
    await trigger.scrollIntoViewIfNeeded();
    await expect
        .poll(() => page.evaluate(() => Math.round(window.visualViewport?.width ?? 0)))
        .toBe(390);
    await expect.poll(() => fitsVisibleViewport(page, '[data-slot="popover-content"]')).toBe(true);
    const relationships = await page.evaluate(() => {
        const ids = Array.from(document.querySelectorAll<HTMLElement>('[id]')).map(
            (element) => element.id,
        );
        const idSet = new Set(ids);
        const missing = Array.from(
            document.querySelectorAll('[aria-labelledby],[aria-describedby]'),
        )
            .flatMap((element) => [
                element.getAttribute('aria-labelledby'),
                element.getAttribute('aria-describedby'),
            ])
            .filter((value): value is string => Boolean(value))
            .flatMap((value) => value.split(/\s+/))
            .filter((id) => !idSet.has(id));
        return { unique: ids.length === idSet.size, missing };
    });
    expect(relationships).toEqual({ unique: true, missing: [] });
    await page.keyboard.press('Escape');
    await expect(popover).toBeHidden();
    await expect(trigger).toBeFocused();
    expect(errors).toEqual([]);
});
