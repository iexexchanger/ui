import { expect, test } from '@playwright/test';

test.use({ viewport: { width: 320, height: 800 }, reducedMotion: 'reduce' });

/**
 * Count the lines occupied by a label. A single line can contain more than one
 * text run in a bidirectional layout. Firefox also reports empty rectangles
 * for collapsed spaces in RTL, which have no visible line of their own.
 *
 * @param label Element containing only the visible text.
 * @returns Number of distinct line positions in the rendered range.
 */
function textLines(label: Element): number {
    const range = document.createRange();
    range.selectNodeContents(label);
    const boxes = Array.from(range.getClientRects()).filter((box) => box.width > 0);
    if (!boxes.length) throw new Error('Expected a visible label.');
    const tops = boxes.map((box) => Math.round(box.top));
    return new Set(tops).size;
}

/**
 * The tooltip shares a column with the first option. Reaching the disabled
 * option with the arrow key should wrap to the beginning in either direction.
 */
test('short segment labels fit beside the icon and stay readable at double text size', async ({
    page,
}) => {
    await page.goto('/components/segmented-control');
    const group = page.getByRole('radiogroup', { name: 'Verification mode' });
    const automatic = group.getByRole('radio', { name: 'Auto', exact: true });
    const manual = group.getByRole('radio', { name: 'Manual' });
    await expect(automatic).toBeChecked();
    await expect(automatic).toHaveAccessibleDescription('Automatic validation');
    await expect(group.getByRole('radio', { name: 'Off' })).toBeDisabled();
    await page.evaluate(() => document.fonts.ready);

    for (const dir of ['ltr', 'rtl']) {
        await group.evaluate((node, direction) => {
            const control = node.closest('ui-segmented-control');
            if (!control) throw new Error('Expected the segmented control host.');
            control.setAttribute('dir', direction);
        }, dir);
        for (const label of ['Auto', 'Manual', 'Off']) {
            const text = group.getByText(label, { exact: true });
            expect.soft(await text.evaluate(textLines), label).toBe(1);
        }
        const arrow = dir === 'ltr' ? 'ArrowRight' : 'ArrowLeft';
        await automatic.press(arrow);
        await expect(manual).toBeFocused();
        await expect(manual).toBeChecked();
        await manual.press(arrow);
        await expect(automatic).toBeChecked();
        await expect(automatic).toBeFocused();
    }
    await page.evaluate(() => {
        document.documentElement.style.fontSize = '200%';
    });
    for (const label of ['Auto', 'Manual', 'Off']) {
        const text = group.getByText(label, { exact: true });
        expect.soft(await text.evaluate(textLines), label).toBeLessThanOrEqual(2);
    }
    const icon = automatic.locator('ui-icon');
    await expect(icon).toBeVisible();
    const contained = await automatic.evaluate((button) => {
        const box = button.getBoundingClientRect();
        return Array.from(button.querySelectorAll('span, ui-icon')).every((child) => {
            const rect = child.getBoundingClientRect();
            return rect.left >= box.left - 1 && rect.right <= box.right + 1;
        });
    });
    expect(contained).toBe(true);
});

/**
 * The generated example uses two decorative ellipses. A second line for the
 * last arrow alone makes the relationship between pages and controls unclear.
 */
test('the generated pager keeps both arrows beside the numbers on a narrow phone', async ({
    page,
}) => {
    await page.goto('/components/pagination');
    const pager = page.getByRole('navigation', { name: 'Generated pages' });
    const current = pager.locator('[aria-current="page"]');
    await expect(current).toHaveText('6');
    await page.evaluate(() => document.fonts.ready);
    for (const dir of ['ltr', 'rtl']) {
        await pager.evaluate((node, direction) => node.setAttribute('dir', direction), dir);
        const buttons = pager.getByRole('button');
        const boxes = await buttons.evaluateAll((nodes) =>
            nodes.map((node) => {
                const { top, width, height } = node.getBoundingClientRect();
                return { top, width, height };
            }),
        );
        expect(boxes).toHaveLength(5);
        expect.soft(new Set(boxes.map((box) => box.top)).size).toBe(1);
        expect(boxes.every((box) => Math.min(box.width, box.height) >= 32)).toBe(true);
        await buttons.last().click();
        await expect(current).toHaveText('7');
        await buttons.first().click();
        await expect(current).toHaveText('6');
    }
});

/**
 * Keep the English headline and its leading component count in reading order
 * when the surrounding controls change direction.
 */
test('the home introduction keeps its words and count together in RTL', async ({ page }) => {
    await page.goto('/');
    const title = page.locator('.home-hero h1');
    await expect(title).toBeVisible();
    await page.evaluate(async () => {
        document.documentElement.dir = 'rtl';
        await document.fonts.ready;
    });
    const split = await title.evaluate((element) => {
        const text = element.firstChild;
        if (!text) throw new Error('Expected the introduction heading.');
        const range = document.createRange();
        return Array.from((text.textContent ?? '').matchAll(/[A-Za-z]+/g))
            .filter((word) => {
                range.setStart(text, word.index);
                range.setEnd(text, word.index + word[0].length);
                return range.getClientRects().length > 1;
            })
            .map((word) => word[0]);
    });
    expect.soft(split).toEqual([]);
    const ordered = await page.locator('.home-hero p').evaluate((paragraph) => {
        const text = paragraph.firstChild;
        const words = (text?.textContent ?? '').match(/(\d+) accessible/);
        if (!text || !words || words.index === undefined) throw new Error('Expected a count.');
        const range = document.createRange();
        range.setStart(text, words.index);
        range.setEnd(text, words.index + words[1].length);
        const count = range.getBoundingClientRect();
        range.setStart(text, words.index + words[1].length + 1);
        range.setEnd(text, words.index + words[0].length);
        const description = range.getBoundingClientRect();
        return count.right <= description.left && count.top === description.top;
    });
    expect(ordered).toBe(true);
});

/**
 * A narrow column on a desktop needs the same space for page links as a phone.
 * Expanding it again should restore text without changing the current selection.
 */
test('pagination follows its own width without losing either accessible name', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/pagination');
    const example = page.locator('[data-example="pagination-generated"]');
    const pager = example.getByRole('navigation', { name: 'Generated pages' });
    const previous = pager.getByRole('button', { name: /previous page/i });
    const next = pager.getByRole('button', { name: /next page/i });
    const label = next.getByText('Next', { exact: true });
    await expect(label).toBeVisible();
    await page.evaluate(() => document.fonts.ready);

    await example.evaluate((section) => {
        section.style.inlineSize = '254px';
    });
    await expect(next).toBeVisible();
    await expect(previous).toBeVisible();
    const row = await pager
        .getByRole('button')
        .evaluateAll((buttons) => buttons.map((button) => button.getBoundingClientRect().top));
    expect(new Set(row).size).toBe(1);
    await expect(label).toBeHidden();
    await next.click();
    await expect(pager.locator('[aria-current="page"]')).toHaveText('7');

    await example.evaluate((section) => {
        section.style.removeProperty('inline-size');
    });
    await expect(label).toBeVisible();
    await expect(previous.getByText('Previous', { exact: true })).toBeVisible();
    await expect(pager.locator('[aria-current="page"]')).toHaveText('7');
});

/**
 * The browser must measure the grid row again when its parent changes width.
 * Otherwise the wrapped icon can consume the padding or overlap the button edge.
 */
test('segments keep their vertical padding as a column shrinks and expands', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/segmented-control');
    const group = page.getByRole('radiogroup', { name: 'Verification mode' });
    const option = group.getByRole('radio', { name: 'Auto', exact: true });
    const preview = page.locator('.example-card__preview').filter({ has: group });
    await expect(option).toBeChecked();
    await page.evaluate(() => document.fonts.ready);
    await option.focus();

    for (const width of [620, 185, 620]) {
        await preview.evaluate((node, pixels) => {
            node.style.inlineSize = `${pixels}px`;
        }, width);
        const layout = await option.evaluate((button) => {
            const label = button.querySelector('span > span');
            const icon = button.querySelector('ui-icon');
            if (!label || !icon) throw new Error('Expected a label with a help icon.');
            const bounds = button.getBoundingClientRect();
            const text = label.getBoundingClientRect();
            const glyph = icon.getBoundingClientRect();
            const style = getComputedStyle(button);
            return {
                wrapped: glyph.top >= text.bottom,
                top: Math.min(text.top, glyph.top) - bounds.top - parseFloat(style.paddingTop),
                bottom:
                    bounds.bottom -
                    Math.max(text.bottom, glyph.bottom) -
                    parseFloat(style.paddingBottom),
            };
        });
        expect(layout.wrapped).toBe(width === 185);
        expect.soft(layout.top).toBeGreaterThanOrEqual(0);
        expect.soft(layout.bottom).toBeGreaterThanOrEqual(0);
        await expect(option).toBeFocused();
        await expect(option).toBeChecked();
    }
});

/**
 * A centered density group can be narrower than the sum of three equal buttons.
 * Check both examples after the shared settings move into a row of their own.
 */
test('typography density labels stay intact when the preview changes width', async ({ page }) => {
    for (const path of ['/components/typography', '/foundations']) {
        await page.goto(path);
        const group = page.getByRole('group', { name: 'Text density' });
        const compact = group.getByRole('button', { name: 'Compact' });
        await compact.click();
        await expect(compact).toHaveAttribute('aria-pressed', 'true');
        await page.evaluate(() => document.fonts.ready);
        for (const width of [1440, 768, 320]) {
            await page.setViewportSize({ width, height: 800 });
            for (const label of ['Default', 'Compact', 'Reading']) {
                const button = group.getByRole('button', { name: label, exact: true });
                expect
                    .soft(await button.evaluate(textLines), `${path} ${width}px ${label}`)
                    .toBe(1);
            }
            await expect(compact).toHaveAttribute('aria-pressed', 'true');
        }
    }
});

/**
 * When the sample bar moves below the toolbar, the longest label needs more
 * space than its neighbors. Larger text also changes how many labels can share
 * a row on a phone. Keep the chosen sample visible across those breakpoints.
 */
test('Typeset sample labels fit on tablets and phones with enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 1024, height: 800 });
    await page.goto('/typeset');
    const samples = page.getByRole('group', { name: 'Sample', exact: true });
    const changelog = samples.getByRole('button', { name: 'Changelog', exact: true });
    await expect(changelog).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect.soft(await changelog.evaluate(textLines)).toBe(1);
    await changelog.click();
    for (const [width, scale] of [
        [1024, 100],
        [768, 100],
        [320, 100],
        [350, 125],
        [420, 150],
        [320, 200],
        [1440, 100],
    ] as const) {
        await page.setViewportSize({ width, height: 800 });
        await page.evaluate((percent) => {
            document.documentElement.style.fontSize = percent + '%';
        }, scale);
        for (const dir of ['ltr', 'rtl']) {
            await page.evaluate((direction) => {
                document.documentElement.dir = direction;
            }, dir);
            await expect(changelog).toHaveAttribute('aria-pressed', 'true');
            expect.soft(await changelog.evaluate(textLines), `${width}px ${scale}% ${dir}`).toBe(1);
        }
    }
});
