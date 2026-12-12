import { expect, test } from '@playwright/test';

/**
 * A shared border encloses both modes. Color distinguishes tag names and attribute values from
 * plain text. Theme changes must preserve syntax highlighting.
 */
test('the example border and Angular highlighting survive theme changes', async ({ page }) => {
    await page.goto('/components/alert');
    const frame = page.getByRole('region', { name: 'Interactive preview' });
    await expect(frame).toBeVisible();
    expect(await frame.evaluate((el) => getComputedStyle(el).borderInlineStartWidth)).toBe('1px');
    await frame.getByRole('button', { name: 'View Code' }).click();
    const code = frame.getByLabel('Preview template').locator('code');
    await expect(code).toContainText('<ui-alert-title>Changes saved</ui-alert-title>');
    for (const dark of [false, true]) {
        const toggle = page.getByRole('button', { name: 'Toggle theme' });
        if (dark) await toggle.click();
        await expect(toggle).toHaveAttribute('aria-pressed', String(dark));
        const colors = await code.evaluate((source) => {
            const tags = source.querySelector('.code-tag');
            const string = source.querySelector('.code-string');
            if (!tags || !string) throw new Error('Tag or string highlighting is missing.');
            return [source, tags, string].map((element) => getComputedStyle(element).color);
        });
        expect(new Set(colors).size).toBe(3);
    }
});

/**
 * Stub Clipboard to protect the user’s system clipboard. Copy draft text without executing it in
 * Preview.
 */
test('the editor formats HTML, copies the draft, and restores the original', async ({ page }) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            value: {
                /**
                 * Stores the supplied text only on the current test page.
                 * @param text The string a user would paste.
                 */
                async writeText(text: string): Promise<void> {
                    document.documentElement.dataset['copiedCode'] = text;
                },
            },
        });
    });
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/components/alert');
    const frame = page.getByRole('region', { name: 'Interactive preview' });
    await frame.getByRole('button', { name: 'View Code' }).click();
    const code = frame.getByLabel('Preview template').locator('code');
    const original = await code.innerText();
    const edit = frame.getByRole('button', { name: 'Edit code' });
    await expect(edit).toBeVisible();
    await edit.click();
    const input = frame.getByRole('textbox', { name: 'HTML editor' });
    await expect(input).toBeFocused();
    const draft = '<ui-alert>\n<ui-alert-title>Draft</ui-alert-title>\n</ui-alert>';
    const formatted = '<ui-alert>\n    <ui-alert-title>Draft</ui-alert-title>\n</ui-alert>';
    await input.fill(draft);
    await frame.getByRole('button', { name: 'Format code' }).click();
    await expect(input).toHaveValue(formatted);
    await frame.getByRole('button', { name: 'Copy code' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-copied-code', formatted);
    await frame.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(frame.locator('ui-alert-title')).toHaveText('Changes saved');
    await frame.getByRole('button', { name: 'View Code' }).click();
    await expect(code).toHaveText(formatted, { useInnerText: true });
    await frame.getByRole('button', { name: 'Reset code' }).click();
    await expect.poll(() => code.innerText()).toBe(original);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

/**
 * Scope drafts to the current file and family. A parser error must preserve unfinished text and
 * leave adjacent files untouched.
 */
test('the editor keeps template and TypeScript drafts separate and preserves text after errors', async ({ page }) => {
    await page.goto('/components/alert');
    const frame = page.getByRole('region', { name: 'Interactive preview' });
    await frame.getByRole('button', { name: 'View Code' }).click();
    const edit = frame.getByRole('button', { name: 'Edit code' });
    await expect(edit).toBeVisible();
    await edit.click();
    await frame.getByRole('textbox', { name: 'HTML editor' }).fill('<p>Local</p>');
    await frame.getByRole('button', { name: 'TypeScript' }).click();
    await edit.click();
    const ts = frame.getByRole('textbox', { name: 'TypeScript editor' });
    await ts.fill('const message =');
    await frame.getByRole('button', { name: 'Format code' }).click();
    await expect(frame.getByRole('alert')).toContainText('format');
    await expect(ts).toHaveValue('const message =');
    await ts.fill('const message="Hello"');
    await frame.getByRole('button', { name: 'Format code' }).click();
    await expect(ts).toHaveValue("const message = 'Hello';");
    await expect(frame.getByRole('alert')).toHaveCount(0);
    await frame.getByRole('button', { name: 'Done' }).click();
    await expect(edit).toBeFocused();
    await frame.getByRole('button', { name: 'Template' }).click();
    await expect(frame.getByLabel('Preview template')).toHaveText('<p>Local</p>');
    await page
        .locator('aside.site-sidebar')
        .getByRole('link', { name: 'Button', exact: true })
        .click();
    await expect(page.getByRole('heading', { level: 1, name: 'Button' })).toBeVisible();
    await frame.getByRole('button', { name: 'View Code' }).click();
    await expect(frame.getByLabel('Preview template')).toContainText('uiButton');
    await expect(frame.getByRole('button', { name: 'Reset code' })).toBeDisabled();
});

/**
 * The caret must stay aligned with its characters on the final line of a long draft. Check
 * scrolling on both axes and returning to the start of the file.
 */
test('highlighting follows the caret to the end of a long file', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 750 });
    await page.goto('/components/alert');
    const frame = page.locator('#preview');
    await frame.getByRole('button', { name: 'View Code' }).click();
    await frame.getByRole('button', { name: 'Edit code' }).click();
    const input = frame.getByRole('textbox', { name: 'HTML editor' });
    const draft = ('<ui-alert>' + 'Saved '.repeat(30) + '</ui-alert>\n').repeat(55);
    await input.fill(draft);
    for (const end of [true, false]) {
        await input.evaluate((editor, last) => {
            editor.scrollTop = last ? editor.scrollHeight : 0;
            editor.scrollLeft = last ? editor.scrollWidth : 0;
        }, end);
        await expect
            .poll(() =>
                frame.locator('pre').evaluate((block) => {
                    const field = block.parentElement?.querySelector('textarea');
                    if (!field) throw new Error('Editor not found.');
                    return Math.max(
                        Math.abs(block.scrollTop - field.scrollTop),
                        Math.abs(block.scrollLeft - field.scrollLeft),
                    );
                }),
            )
            .toBeLessThanOrEqual(1);
        if (end) {
            expect(await input.evaluate((el) => el.scrollTop)).toBeGreaterThan(500);
            expect(await input.evaluate((el) => el.scrollLeft)).toBeGreaterThan(500);
        }
    }
});
