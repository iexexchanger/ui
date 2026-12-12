import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Opens the editor with the supplied URL parameters and waits for the live sample. Returns the
 * document region to keep checks scoped away from the showcase menus.
 * @param page An isolated Playwright page.
 * @param query Editor parameters including the leading question mark.
 */
async function openTypeset(page: Page, query = ''): Promise<Locator> {
    await page.goto('/typeset' + query);
    const preview = page.getByRole('region', { name: 'Live preview' });
    await expect(preview).toBeVisible();
    return preview.locator('.typeset');
}

/**
 * A malformed link may already show the default document. An explicit reset must clear the editor
 * parameters while preserving the fragment and unrelated query fields.
 */
test('Typeset clears invalid URL parameters on reset', async ({ page }) => {
    await openTypeset(page, '?scale=999&item=docs&item=chat&lang=en#sample');
    await page.getByRole('button', { name: 'Reset', exact: true }).click();
    expect(new URL(page.url()).search).toBe('?lang=en');
    expect(new URL(page.url()).hash).toBe('#sample');
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
});

/**
 * Checks every format and restores settings from a link. An invalid size must not reset nearby
 * valid fields.
 */
test('Typeset loads shared settings, switches samples and opens a clean preview', async ({
    page,
}) => {
    const article = await openTypeset(
        page,
        '?scale=999&body=georgia&measure=60&leading=1.9&flow=2em',
    );
    await expect(article).toHaveCSS('font-size', '15px');
    await expect(article).toHaveCSS('line-height', '28.5px');
    await expect(article).toHaveCSS('max-width', '420px');
    await expect(article).toHaveCSS('font-family', /Georgia/i);
    await expect(article.getByRole('heading').first()).toHaveCSS('font-family', /Georgia/i);
    const sample = page.getByRole('group', { name: 'Sample', exact: true });
    for (const name of [
        'Docs',
        'Chat',
        'Article',
        'Changelog',
        'Notes',
        'Recipe',
        'Elements',
        'Tailwind',
    ]) {
        const button = sample.getByRole('button', { name, exact: true });
        await button.click();
        await expect(button).toHaveAttribute('aria-pressed', 'true');
        await expect(article).toHaveClass(new RegExp('typeset-' + name.toLowerCase()));
        await expect(article).not.toHaveText('');
    }
    await expect(page).toHaveURL(/item=tailwind/);
    await page.reload();
    await expect(article).toHaveClass(/typeset-tailwind/);
    const link = page.getByRole('link', { name: 'Open preview in new tab' });
    await expect(link).toHaveAttribute('target', '_blank');
    const previewUrl = await link.getAttribute('href');
    expect(previewUrl).toContain('preview=1');
    if (!previewUrl) throw new Error('Missing standalone preview link');
    await page.goto(previewUrl);
    await expect(article).toHaveClass(/typeset-tailwind/);
    await expect(page.getByRole('button', { name: 'Shuffle' })).toHaveCount(0);
    await page.getByRole('link', { name: 'Edit typeset' }).click();
    await expect(sample).toBeVisible();
    await expect(article).toHaveClass(/typeset-tailwind/);
});

/**
 * Previewing a choice creates no history entry. Escape reverts it. Committing changes only the
 * relevant field and supports keyboard undo and redo.
 */
test('Typeset previews picker options before committing changes and supports undo', async ({
    page,
}) => {
    const article = await openTypeset(page);
    const size = page.getByRole('combobox', { name: 'Size', exact: true });
    await size.click();
    const eighteen = page.getByRole('option', { name: '18px', exact: true });
    await eighteen.hover();
    await expect(article).toHaveCSS('font-size', '18px');
    expect(new URL(page.url()).searchParams.has('scale')).toBe(false);
    await page.keyboard.press('Escape');
    await expect(article).toHaveCSS('font-size', '15px');
    await expect(page.getByRole('button', { name: 'Undo', exact: true })).toBeDisabled();
    await size.click();
    await eighteen.click();
    await expect(page).toHaveURL(/scale=18/);
    await expect(article).toHaveCSS('font-size', '18px');
    await page.getByRole('button', { name: 'Undo', exact: true }).click();
    await expect(article).toHaveCSS('font-size', '15px');
    await page.keyboard.press('Control+Shift+z');
    await expect(article).toHaveCSS('font-size', '18px');
    await page.keyboard.press('Control+z');
    await expect(article).toHaveCSS('font-size', '15px');
});

/**
 * A lock protects a setting from randomization but allows an explicit reset. Random font and
 * spacing choices must leave the selected sample unchanged.
 */
test('Typeset respects locks, exposes an accessible theme shortcut and resets settings', async ({
    page,
}) => {
    const article = await openTypeset(page, '?scale=18&item=article');
    await page.getByRole('button', { name: 'Lock size', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Unlock size' })).toBeVisible();
    const initial = page.url();
    await page.keyboard.press('r');
    await expect(page).not.toHaveURL(initial);
    await expect(article).toHaveCSS('font-size', '18px');
    await expect(article).toHaveClass(/typeset-article/);
    const color = await article.evaluate((node) => getComputedStyle(node).color);
    await page.keyboard.press('d');
    await expect(article).not.toHaveCSS('color', color);
    await page.keyboard.press('d');
    await expect(article).toHaveCSS('color', color);
    await page.keyboard.press('Shift+r');
    await expect(article).toHaveCSS('font-size', '15px');
    await expect(article).toHaveClass(/typeset-docs/);
    await expect(page).toHaveURL(/\/typeset$/);
});

/**
 * Export uses the current configuration to produce standalone CSS and an Angular wrapper. Closing
 * restores focus to the trigger.
 */
test('Typeset exports reusable CSS and the configured Angular wrapper', async ({ page }) => {
    await page.addInitScript(() => {
        // Intercept browser writes to check their contents without changing the system clipboard.
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                writeText: async (value: string): Promise<void> => {
                    document.documentElement.setAttribute('data-copied', value);
                },
            },
        });
    });
    await openTypeset(page, '?item=recipe&heading=georgia&scale=18&measure=90&flow=2em');
    const open = page.getByRole('button', { name: 'Get code', exact: true });
    await open.click();
    const code = page.getByRole('dialog');
    await expect(code).toBeVisible();
    await expect(code).toContainText('.typeset-recipe');
    await expect(code).toContainText('--typeset-size: 18px');
    await expect(code).toContainText('--typeset-flow: 2em');
    await expect(code).toContainText('Georgia');
    await expect(code).toContainText('class="typeset typeset-recipe"');
    await expect(code).toContainText('42em');
    await code.getByRole('button', { name: 'Copy typeset.css', exact: true }).click();
    await expect(code.getByRole('button', { name: 'Copied', exact: true })).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-copied', /\.typeset [^{]+not-typeset/);
    await code.getByRole('button', { name: 'Copy preset' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-copied', /--typeset-size: 18px/);
    await expect(code.getByRole('tab')).toHaveCount(0);
    await expect(code.locator('iex-typeset-snippet')).toHaveCount(3);
    await code.getByRole('button', { name: 'Copy Angular template', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute(
        'data-copied',
        '<article class="typeset typeset-recipe">\n  <ng-content />\n</article>',
    );
    await page.keyboard.press('Escape');
    await expect(code).toBeHidden();
    await expect(open).toBeFocused();
});

/**
 * On phones the panel leaves part of the text visible. Every sample and setting must be reachable
 * without scrolling the page horizontally.
 */
test('Typeset offers a compact editor at 320px', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    const article = await openTypeset(page);
    const toggle = page.getByRole('button', { name: 'Customize', exact: true });
    await toggle.click();
    await page.getByRole('combobox', { name: 'Body', exact: true }).click();
    await page.getByRole('option', { name: 'Georgia', exact: true }).click();
    await expect(article).toHaveCSS('font-family', /Georgia/i);
    await toggle.click();
    await page
        .getByRole('group', { name: 'Sample', exact: true })
        .getByRole('button', { name: 'Elements' })
        .click();
    await expect(article).toHaveClass(/typeset-elements/);
    await expect(page.getByRole('button', { name: 'Copy link', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
        320,
    );
});

/**
 * When the Clipboard API rejects a write, the full stylesheet stays in the modal. Focus and
 * selection must remain outside the document hidden behind it.
 */
test('Typeset keeps the stylesheet selectable when clipboard access is denied', async ({
    page,
}) => {
    await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
            configurable: true,
            value: {
                writeText: async (): Promise<void> => {
                    throw new DOMException('Denied', 'NotAllowedError');
                },
            },
        });
    });
    await openTypeset(page);
    await page.getByRole('button', { name: 'Get code', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('button', { name: 'Copy typeset.css' }).click();
    const manual = dialog.getByRole('textbox', { name: 'Copy typeset.css manually' });
    await expect(manual).toBeFocused();
    await expect(manual).toHaveValue(/--typeset-font-body/);
    expect(
        await manual.evaluate(
            (node) =>
                node instanceof HTMLTextAreaElement &&
                node.selectionStart === 0 &&
                node.selectionEnd === node.value.length,
        ),
    ).toBe(true);
});

/**
 * The horizontal toolbar must bring the document selected by the direct link into view.
 */
test('Typeset keeps a linked sample in view on narrow screens', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await openTypeset(page, '?item=tailwind');
    const selected = page
        .getByRole('group', { name: 'Sample', exact: true })
        .getByRole('button', { name: 'Tailwind' });
    await expect(selected).toBeInViewport({ ratio: 0.99 });
});

/**
 * The link reproduces the committed selection. Stub the system copy command to avoid changing the
 * user’s clipboard.
 */
test('Typeset shares the selected font and sample without default values', async ({ page }) => {
    await page.addInitScript(() => {
        document.execCommand = (command: string): boolean => {
            const field = document.activeElement;
            if (command !== 'copy' || !(field instanceof HTMLTextAreaElement)) return false;
            document.documentElement.setAttribute(
                'data-copied',
                field.value.slice(field.selectionStart, field.selectionEnd),
            );
            return true;
        };
    });
    await openTypeset(page, '?item=chat&leading=1.75&measure=80');
    await page.getByRole('combobox', { name: 'Heading', exact: true }).click();
    await page.getByRole('option', { name: 'Georgia', exact: true }).click();
    await page.getByRole('button', { name: 'Copy link', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Link copied', exact: true })).toBeVisible();
    const expected = new URL('/typeset?heading=georgia&item=chat', page.url());
    await expect(page.locator('html')).toHaveAttribute('data-copied', expected.href);
});
