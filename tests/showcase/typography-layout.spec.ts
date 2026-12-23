import { expect, test } from '@playwright/test';
import { chooseOption } from '../helpers/ui-actions';

/**
 * Measures the text width inside the borders. The table and additional variants must not take half
 * the article’s available space.
 */
test('the article fills its column up to a comfortable line length', async ({ page }) => {
    await page.goto('/components/typography');
    const article = page.locator('[data-example="typography-article"]');
    await expect(article).toBeVisible();
    for (const width of [1440, 1200, 1024, 768, 390, 320]) {
        await page.setViewportSize({ width, height: 820 });
        const line = await article.locator('p').first().boundingBox();
        const frame = await page.locator('#preview').boundingBox();
        if (!line || !frame) throw new Error('Could not measure the article.');
        expect(line.width).toBeGreaterThanOrEqual(Math.min(frame.width - 44, 560));
        expect(line.width).toBeLessThanOrEqual(760);
        await expect(page.locator('html')).toHaveJSProperty('scrollWidth', width);
    }
});

/**
 * Switches the sample independently of density. A document theme change must leave navigation
 * untouched. Changing examples must preserve text the user added.
 */
test('Typography variants share narrow screens without crowding', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 820 });
    await page.goto('/components/typography');
    const frame = page.locator('#preview');
    const settings = frame.getByRole('group', { name: 'Typography settings' });
    const select = settings.getByRole('combobox', { name: 'Text sample' });
    await expect(select).toHaveText('Article');
    await settings.getByRole('button', { name: 'Reading', exact: true }).click();
    const banner = page.getByRole('banner');
    const headerColor = await banner.evaluate((element) => getComputedStyle(element).color);
    const article = frame.locator('[data-example="typography-article"]');
    const ink = await article.evaluate((element) => getComputedStyle(element).color);
    await settings.getByRole('button', { name: 'Invert sample theme' }).click();
    await expect(article).not.toHaveCSS('color', ink);
    await expect(banner).toHaveCSS('color', headerColor);
    await chooseOption(page, select, 'Live updates');
    await frame.getByRole('button', { name: 'Add paragraph' }).click();
    await frame.getByRole('button', { name: 'Right-to-left preview' }).click();
    for (const [sample, label] of [
        ['table', 'Tables'],
        ['html', 'HTML content'],
        ['exclusion', 'Nested widget'],
        ['utilities', 'Text styles'],
        ['rtl', 'Right to left'],
        ['article', 'Article'],
        ['stream', 'Live updates'],
    ]) {
        await chooseOption(page, select, label);
        const content = frame.locator('[data-example="typography-' + sample + '"]');
        await expect(content).toBeVisible();
        await expect(content).toHaveAttribute('data-preset', 'reading');
        await expect(frame.locator('[data-preset]:not([data-not-typeset] *):visible')).toHaveCount(
            1,
        );
        await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 320);
    }
    await expect(frame.locator('[data-example="typography-stream"] p')).toHaveCount(2);
    await frame.getByRole('button', { name: 'Reset text' }).click();
    await expect(frame.locator('[data-example="typography-stream"] p')).toHaveCount(1);
});

/**
 * Reading mode increases the font size. The compact table must still fit whole words while
 * allowing a long identifier to wrap separately.
 */
test('the compact Typography table keeps words intact', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/typography');
    const sample = page.locator('#preview');
    await chooseOption(page, sample.getByRole('combobox', { name: 'Text sample' }), 'Tables');
    await sample.getByRole('button', { name: 'Reading', exact: true }).click();
    const table = sample.getByRole('table', { name: 'Typography modes' });
    await expect(table).toHaveCSS('table-layout', 'fixed');
    const broken = await table.evaluate(async (element) => {
        await document.fonts.ready;
        const words: string[] = [];
        for (const cell of element.querySelectorAll('th, td')) {
            const text = cell.firstChild;
            if (!text || text.nodeType !== Node.TEXT_NODE) throw new Error('Empty cell.');
            for (const word of (text.textContent ?? '').matchAll(/\S+/g)) {
                const range = document.createRange();
                range.setStart(text, word.index);
                range.setEnd(text, word.index + word[0].length);
                if (range.getClientRects().length > 1) words.push(word[0]);
            }
        }
        return words;
    });
    expect(broken).toEqual([]);
});
