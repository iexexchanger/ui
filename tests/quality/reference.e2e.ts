import { expect, test, type Locator, type Page } from '@playwright/test';
import { chooseOption, closePanel, formField, openPanel, tableRecord } from '../helpers/ui-actions';

test('the client showcase renders sidebar navigation without hydration diagnostics', async ({
    page,
}) => {
    const diagnostics: string[] = [];
    page.on('console', (message) => {
        if (/NG05\d+/.test(message.text())) diagnostics.push(message.text());
    });
    await page.goto('/components/input');
    const sidebar = page.getByRole('navigation', { name: 'Documentation and components' });
    await expect(sidebar.getByRole('link', { name: 'Input', exact: true })).toBeVisible();
    expect(diagnostics).toEqual([]);
});

test('the component page explains availability and source compatibility', async ({ page }) => {
    await page.goto('/components/button');
    const details = page.getByLabel('Component capabilities', { exact: true });
    await expect(details).toBeVisible();
    await details.locator('summary').click();
    await expect(details).toContainText('Owner');
    await expect(details).toContainText('Stability');
    await expect(details).toContainText('Limitations');
    await expect(details.getByRole('link', { name: 'Keyboard guide' })).toHaveAttribute(
        'href',
        /components\/button#keyboard$/,
    );
    await expect(details.getByRole('link', { name: 'Family source' })).toHaveAttribute(
        'href',
        /tree\/2\.x\/packages\/ui\/components\/button$/,
    );
    await expect(details).toContainText('Keyboard');
    await expect(details).toContainText('SSR');
    await expect(details).toContainText('gzip');
    await expect(details.getByRole('link', { name: 'Migration guide' })).toHaveAttribute(
        'href',
        /blob\/2\.x\/docs\/migration\.md$/,
    );
});

/**
 * Checks the text a developer would paste into an application. The page-scoped clipboard
 * substitute keeps the system clipboard isolated from every test run.
 */
async function verifyCopiedCode(page: Page, source: Locator): Promise<void> {
    const shown = await source.locator('code').innerText();
    await source.getByRole('button', { name: 'Copy code', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-copied-code', shown);
}

test('the preview updates both source views for each selected field state', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                /**
                 * Preserves line breaks and indentation for the assertion on the host page.
                 */
                async writeText(text: string): Promise<void> {
                    document.documentElement.dataset['copiedCode'] = text;
                },
            },
        });
    });
    await page.goto('/components/input');
    const sample = page.getByLabel('Example state', { exact: true });
    await expect(sample).toBeVisible();
    for (const [value, label] of [
        ['loading', 'Loading'],
        ['stale', 'Stale'],
        ['empty', 'Empty'],
        ['failed', 'Failed'],
        ['readonly', 'Read only'],
        ['disabled', 'Disabled'],
        ['long', 'Long content'],
    ]) {
        await chooseOption(page, sample, label);
        const field = page.getByRole('textbox', { name: 'Workspace name', exact: true });
        await expect(field).toBeVisible();
        if (value === 'disabled' || value === 'loading') await expect(field).toBeDisabled();
        if (value === 'readonly') await expect(field).toHaveAttribute('readonly', '');
        if (value === 'failed') await expect(field).toHaveAttribute('aria-invalid', 'true');
        if (value === 'empty') await expect(field).toHaveValue('');
        if (value === 'stale') await expect(field).toHaveValue('River Studio');
        if (value === 'long') await expect(field).toHaveValue(/International partnerships$/);
        await page.getByRole('button', { name: 'View Code', exact: true }).click();
        const source = page.locator('#component-source');
        await expect(source).toContainText('Workspace name');
        await expect(source).toContainText('data-state="' + value + '"');
        await verifyCopiedCode(page, source);
        await page.getByRole('button', { name: 'TypeScript', exact: true }).click();
        await expect(source).toContainText('class WorkspaceExample');
        await expect(source).toContainText('data-state="' + value + '"');
        await verifyCopiedCode(page, source);
        await page.getByRole('button', { name: 'Template', exact: true }).click();
        await page.getByRole('button', { name: 'Preview', exact: true }).click();
    }
});

test('semantic helpers keep working across portals, inputs and nested table markup', async ({
    page,
}) => {
    await page.goto('/components/data-table');
    const trigger = page.getByRole('button', { name: 'Search documentation' });
    const dialog = await openPanel(page, trigger, 'Search documentation');
    await closePanel(page, dialog);
    await expect(trigger).toBeFocused();
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    await formField(preview, 'Filter emails', 'searchbox').fill('jules');
    const record = tableRecord(page, 'Payments', 'jules@example.com');
    await expect(record).toHaveCount(1);
    await expect(record).toContainText('$146.50');
});

/**
 * Hold the formatter chunks until the next fixture is already visible. Its code and state picker
 * must remain usable after the previous fixture finishes formatting.
 */
test('a delayed format cannot overwrite another field state', async ({ page }) => {
    await page.goto('/components/input');
    const sample = page.getByLabel('Example state', { exact: true });
    await chooseOption(page, sample, 'Failed');
    await page.getByRole('button', { name: 'View Code', exact: true }).click();
    const source = page.locator('#component-source');
    await expect(source).toContainText('data-state="failed"');
    let release: (() => void) | undefined;
    const pending = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route('**/*', async (route) => {
        if (route.request().resourceType() === 'script') await pending;
        await route.continue();
    });
    const format = source.getByRole('button', { name: 'Format code', exact: true });
    try {
        await format.click();
        await expect(format).toBeDisabled();
        await chooseOption(page, sample, 'Read only');
        await expect(source).toContainText('data-state="readonly"');
    } finally {
        release?.();
    }
    // The new fixture can already accept another formatting request. Wait until the prior
    // parser and all dynamically imported plugins finish loading before checking the draft.
    await page.waitForLoadState('networkidle');
    await expect(format).toBeEnabled();
    await expect(source).toContainText('data-state="readonly"');
    await expect(sample).toBeEnabled();
});
