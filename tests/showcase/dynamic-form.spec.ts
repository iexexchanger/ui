import { expect, test } from '@playwright/test';

/**
 * Exercise real modal portals and keyboard dispatch at the smallest supported width.
 */
test('guards an invitation across keyboard dismissal, save, discard and repeat validation', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.emulateMedia({ reducedMotion: 'reduce', colorScheme: 'dark' });
    await page.goto('/components/dynamic-form#examples');
    const open = page.getByRole('button', { name: 'Edit invitation' });
    await open.click();
    const dialog = page.getByRole('dialog', { name: 'Invitation', exact: true });
    const field = dialog.getByRole('textbox', { name: 'Event' });
    await field.fill('Meetup');
    await field.press('Control+Shift+l');
    await expect(dialog.getByText(/Guest details are optional/)).toBeVisible();
    await field.press('Escape');
    const prompt = page.getByRole('dialog', { name: 'Save changes?' });
    await expect(prompt).toBeVisible();
    await expect(prompt.getByRole('button', { name: 'Continue editing' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(prompt).toHaveCount(0);
    await expect(field).toBeFocused();
    await field.press('Escape');
    await prompt.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(dialog).toBeHidden();
    await open.click();
    await expect(field).toHaveValue('Meetup');
    await field.fill('Canceled');
    await field.press('Escape');
    await prompt.getByRole('button', { name: 'Discard' }).click();
    await expect(dialog).toBeHidden();
    await open.click();
    await expect(field).toHaveValue('Meetup');
    await dialog.getByRole('button', { name: 'Next' }).click();
    await dialog.getByRole('button', { name: 'Add Guest' }).click();
    const email = dialog.getByRole('textbox', { name: 'Email' });
    await dialog.getByRole('button', { name: 'Submit' }).click();
    await expect(email).toBeFocused();
    await expect(email).toHaveAttribute('aria-invalid', 'true');
    await email.fill('guest@example.org');
    await dialog.getByRole('button', { name: 'Submit' }).click();
    await expect(dialog).toBeHidden();
    await expect(prompt).toHaveCount(0);
    await expect(open).toBeFocused();
});

/**
 * Use the actual preview and validate reflow under a narrow RTL container.
 */
test('updates conditional fields and preserves the draft without loading production inspection tools', async ({
    page,
}) => {
    await page.goto('/components/dynamic-form');
    const form = page.locator('iex-dynamic-form-preview ui-dynamic-form');
    await expect(form).toBeVisible();
    expect(await form.evaluate((node) => node.clientWidth)).toBeGreaterThan(240);
    await form.evaluate((node) => {
        node.setAttribute('dir', 'rtl');
        node.style.width = '270px';
    });
    await form.getByLabel('Account').selectOption('company');
    await form.getByLabel('Company name').fill('Studio');
    await form.getByLabel('Account').selectOption('personal');
    await expect(form.getByLabel('Company name')).toHaveCount(0);
    await form.getByLabel('Account').selectOption('company');
    await expect(form.getByLabel('Company name')).toHaveValue('Studio');
    expect(await form.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(
        1,
    );
    await page.keyboard.press('Alt+Shift+i');
    await expect(page.locator('ui-devtools')).toHaveCount(0);
});
