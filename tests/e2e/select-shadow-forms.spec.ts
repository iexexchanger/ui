import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Checks the field’s native form association and serialization inside its ShadowRoot.
 *
 * @param page A production fixture ready for interaction.
 * @returns The current form’s canonical value, read without accessing Angular internals.
 */
async function shadowSubmittedValue(page: Page): Promise<string | null> {
    return page.locator('verification-select-shadow-controls').evaluate((host) => {
        const root = host.shadowRoot;
        const form = root?.querySelector<HTMLFormElement>('[data-shadow-owner]');
        const input = root?.querySelector<HTMLInputElement>('input[type="hidden"]');
        if (!root || !form || !input || input.form !== form) {
            throw new Error('Select is not associated with the current form in the ShadowRoot.');
        }
        const value = new FormData(form).get('choice');
        return typeof value === 'string' ? value : null;
    });
}

/**
 * Lets the reset task and its afterNextRender hook finish checking for cancellation.
 *
 * @param page A page that has received the native reset event.
 */
async function settleNativeReset(page: Page): Promise<void> {
    await page.evaluate(
        () =>
            new Promise<void>((resolve) => {
                requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
            }),
    );
}

test.beforeEach(async ({ page }) => {
    await page.goto('/select-shadow-forms');
    await assertFixtureBuild(page);
    await expect(page.locator('#select-shadow-fixture')).toHaveAttribute('data-hydrated', 'ready');
});

test('Select ignores a document form with the same ID and resets with the current ShadowRoot form', async ({
    page,
}) => {
    await expect.poll(() => shadowSubmittedValue(page)).toBe('4999');
    await page.locator('#select-document-reset').click();
    await settleNativeReset(page);
    await expect(page.locator('#select-shadow-value')).toHaveText('4999');
    await expect.poll(() => shadowSubmittedValue(page)).toBe('4999');

    await page.locator('#select-shadow-reset').click();

    await expect(page.locator('#select-shadow-value')).toHaveText('0');
    await expect.poll(() => shadowSubmittedValue(page)).toBe('0');
});

test('Select handles a trusted reset on a replacement form with the same ID in the ShadowRoot', async ({
    page,
}) => {
    const form = page.locator('[data-shadow-owner]');
    await expect(form).toHaveAttribute('data-revision', 'even');
    await page.locator('#select-shadow-replace').click();
    await expect(form).toHaveAttribute('data-revision', 'odd');
    await expect.poll(() => shadowSubmittedValue(page)).toBe('4999');

    await page.locator('#select-shadow-reset').click();

    await expect(page.locator('#select-shadow-value')).toHaveText('0');
    await expect.poll(() => shadowSubmittedValue(page)).toBe('0');
});

test('Select keeps reset behavior after the form is removed and recreated with the same form input', async ({
    page,
}) => {
    await page.locator('#select-shadow-toggle-form').click();
    await expect(page.locator('[data-shadow-owner]')).toHaveCount(0);
    await expect(page.locator('#select-shadow-value')).toHaveText('4999');
    await page.locator('#select-shadow-toggle-form').click();
    await expect(page.locator('[data-shadow-owner]')).toHaveCount(1);
    await expect.poll(() => shadowSubmittedValue(page)).toBe('4999');

    await page.locator('#select-shadow-reset').click();

    await expect(page.locator('#select-shadow-value')).toHaveText('0');
    await expect.poll(() => shadowSubmittedValue(page)).toBe('0');
});

test('late reset cancellation by a ShadowRoot ancestor preserves the model and native submission', async ({
    page,
}) => {
    await page.locator('#select-shadow-toggle-cancel').click();
    await expect(page.locator('#select-shadow-toggle-cancel')).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    await page.locator('#select-shadow-reset').click();
    await expect(page.locator('[data-shadow-reset-count]')).toHaveAttribute('data-count', '1');
    await expect(page.locator('[data-shadow-reset-count]')).toHaveAttribute(
        'data-prevented',
        'true',
    );
    await settleNativeReset(page);
    await expect(page.locator('#select-shadow-value')).toHaveText('4999');
    await expect.poll(() => shadowSubmittedValue(page)).toBe('4999');

    await page.locator('#select-shadow-toggle-cancel').click();
    await page.locator('#select-shadow-reset').click();

    await expect(page.locator('#select-shadow-value')).toHaveText('0');
    await expect.poll(() => shadowSubmittedValue(page)).toBe('0');
});
