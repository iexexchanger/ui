import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';

test('Create downloads a reviewable recipe with the selected block and the exact source revision', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await page.goto('/create?theme=emerald&mode=dark&dir=rtl');
    await page.getByRole('button', { name: 'Create Project', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Project' });
    await dialog.getByRole('radio', { name: 'Existing Project' }).check();
    await dialog.getByRole('radio', { name: 'Recipe', exact: true }).check();
    await dialog.getByRole('radio', { name: 'Workspace' }).check();
    await dialog.getByText('Optional blocks', { exact: false }).click();
    await dialog.getByRole('checkbox', { name: 'Summary card' }).check();
    await expect(dialog.getByLabel('Commands', { exact: true })).toHaveValue(
        /iex-ui recipe iex-recipe.json --project web --dry-run/,
    );
    await expect(dialog.getByLabel('Commands', { exact: true })).not.toHaveValue(/--apply/);
    expect(await dialog.evaluate((node): boolean => node.scrollWidth <= node.clientWidth)).toBe(
        true,
    );
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download JSON' }).click();
    const file = await download;
    expect(file.suggestedFilename()).toBe('iex-recipe.json');
    const registry: unknown = JSON.parse(await readFile('registry/registry.json', 'utf8'));
    const source = await readFile('templates/blocks/summary-card.component.ts');
    const recipe: unknown = JSON.parse(await readFile(await file.path(), 'utf8'));
    expect(recipe).toMatchObject({
        schemaVersion: 1,
        catalog: {
            revision: createHash('sha256').update(JSON.stringify(registry)).digest('hex'),
        },
        template: 'angular-workspace',
        components: ['button'],
        blocks: { 'summary-card': createHash('sha256').update(source).digest('hex') },
        profile: {
            schemaVersion: 2,
            editor: { create: { theme: 'emerald', mode: 'dark', dir: 'rtl' } },
        },
    });
});

test('optional dependency choices are retained in the recipe without changing the starter defaults', async ({
    page,
}) => {
    await page.goto('/create');
    await page.getByRole('button', { name: 'Create Project', exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Create Project' });
    await dialog.getByRole('radio', { name: 'Existing Project' }).check();
    await dialog.getByRole('radio', { name: 'Recipe', exact: true }).check();
    await dialog.getByText('Optional blocks', { exact: false }).click();
    await dialog.getByRole('radio', { name: 'No icons' }).check();
    await dialog.getByRole('checkbox', { name: 'Natural language dates' }).uncheck();
    const download = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download JSON' }).click();
    const recipe: unknown = JSON.parse(await readFile(await (await download).path(), 'utf8'));
    expect(recipe).toMatchObject({ icons: 'none', naturalDates: false });
    await dialog.getByRole('radio', { name: 'New Project' }).check();
    const zip = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'Download ZIP' }).click();
    const bytes = await readFile(await (await zip).path());
    expect(bytes.includes('my-app/iex-recipe.json')).toBe(true);
    expect(bytes.includes('"icons": "lucide"')).toBe(true);
    expect(bytes.includes('"naturalDates": true')).toBe(true);
});
