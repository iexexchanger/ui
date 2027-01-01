import { expect, test, type Page } from '@playwright/test';

/**
 * Enlarge text without changing the CSS viewport or the application's responsive breakpoints.
 * Wait for the page's fonts before comparing the space required by adjacent controls.
 */
async function enlargeText(page: Page, path: string, selector: string): Promise<void> {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(path);
    await expect(page.locator(selector).first()).toBeVisible();
    await page.evaluate(async () => {
        document.documentElement.style.fontSize = '200%';
        await document.fonts.ready;
    });
}

/**
 * A field can have a visible border and no space to display the caret. Measure the native
 * content box, excluding padding, instead of the surrounding group or its focus ring.
 *
 * @returns Accessible names of fields with less than 24 CSS pixels for typed text.
 */
function narrowFields(fields: Element[]): string[] {
    return fields
        .filter((field) => {
            const style = getComputedStyle(field);
            const padding = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
            return field.clientWidth - padding < 24;
        })
        .map((field) => field.getAttribute('aria-label') ?? field.id);
}

for (const [path, selector] of [
    ['/components/input-group', '#component-demo ui-input-group input[uiInputGroupInput]'],
    ['/components/button-group', '[data-example="bg-input-group"] input'],
    ['/components/collapsible', 'input[aria-label="Top left"], input[aria-label="Top right"]'],
    ['/create', 'iex-sample-chat input'],
] as const) {
    test(`${path} leaves room for typed text when adjacent controls grow`, async ({ page }) => {
        await enlargeText(page, path, selector);
        const fields = page.locator(selector);
        for (const dir of ['ltr', 'rtl']) {
            await page.evaluate((value) => {
                document.documentElement.dir = value;
            }, dir);
            await expect(fields.first()).toBeVisible();
            expect(await fields.evaluateAll(narrowFields)).toEqual([]);
        }
        const field = fields.first();
        await field.fill('42');
        await expect(field).toHaveValue('42');
        await expect(field).toBeFocused();
    });
}

/**
 * Color values are short and must fit even with a fourth channel. Switching the format
 * should keep the full number visible, including a three-digit channel or opacity.
 */
test('the color editor shows complete hex and RGB values at double text size', async ({ page }) => {
    const selector = '#component-demo ui-color-picker';
    await enlargeText(page, '/components/color-picker', selector);
    const editor = page.locator(selector).first();
    for (const format of ['hex', 'rgb', 'hsl']) {
        await editor.locator('select').selectOption(format);
        const fields = editor.locator('input[type="text"], input[type="number"]');
        await expect(fields.first()).toBeVisible();
        const hidden = await fields.evaluateAll((nodes) =>
            nodes
                .filter((node) => node.scrollWidth > node.clientWidth + 1)
                .map((node) => node.getAttribute('aria-label')),
        );
        expect(hidden, format).toEqual([]);
    }
});

/**
 * Action labels must fit within their hit targets. Open the real menu after reflow and
 * confirm that the query remains editable after choosing a new scope.
 */
test('the scope action stays inside its group with enlarged text', async ({ page }) => {
    const selector = '[data-example="ig-menu"]';
    await enlargeText(page, '/components/input-group', selector);
    const section = page.locator(selector);
    const scope = section.getByRole('button', { name: 'Search scope: Everywhere' });
    await expect(scope).toBeVisible();
    const excess = await scope.evaluate((button) => button.scrollHeight - button.clientHeight);
    expect(excess).toBeLessThanOrEqual(1);
    const field = section.getByRole('textbox', { name: 'Search query with scope' });
    await field.fill('Components');
    await scope.click();
    const option = page.getByRole('menuitem').nth(1);
    await expect(option).toBeVisible();
    await option.click();
    await expect(field).toHaveValue('Components');
});

/**
 * The pager may move below a short heading. It must not force each word to break
 * across lines while there is enough space to display it in full.
 */
test('the page heading gives each short word room beside the pager', async ({ page }) => {
    const selector = '.docs-page-header h1';
    await enlargeText(page, '/components/input-group', selector);
    const title = page.locator(selector);
    await expect(title).toHaveText('Input Group');
    const broken = await title.evaluate((heading) => {
        const label = heading.firstChild;
        if (!label || label.nodeType !== Node.TEXT_NODE) {
            throw new Error('The heading has no text node.');
        }
        const range = new Range();
        return Array.from((label.textContent ?? '').matchAll(/\S+/g))
            .filter((word) => {
                range.setStart(label, word.index);
                range.setEnd(label, word.index + word[0].length);
                return range.getClientRects().length > 1;
            })
            .map((word) => word[0]);
    });
    expect(broken).toEqual([]);
});

/**
 * A slider thumb as wide as its track makes different pointer positions indistinguishable.
 * Drag to two separated positions and compare the resulting native channel values.
 */
test('the color rails keep a usable pointer range at double text size', async ({ page }) => {
    const selector = '#component-demo ui-color-picker';
    await enlargeText(page, '/components/color-picker', selector);
    const sliders = page.locator(selector).first().locator('input[type="range"]');
    await expect(sliders).toHaveCount(2);
    for (const slider of await sliders.all()) {
        await slider.scrollIntoViewIfNeeded();
        const bounds = await slider.boundingBox();
        if (!bounds) throw new Error('The native color slider is missing.');
        const y = bounds.y + bounds.height / 2;
        await page.mouse.click(bounds.x + bounds.width / 4, y);
        const start = Number(await slider.inputValue());
        await page.mouse.click(bounds.x + (3 * bounds.width) / 4, y);
        expect(Number(await slider.inputValue())).toBeGreaterThan(start);
    }
});

/**
 * A horizontal seam only belongs between controls on the same line. After a wrap the
 * outer border must be complete, and it must rejoin the field when space returns.
 */
test('wrapped buttons restore their outer borders and rejoin after resizing', async ({ page }) => {
    const selector = '[data-example="ig-menu"] ui-button-group';
    await enlargeText(page, '/components/input-group', selector);
    const row = page.locator(selector);
    const action = row.getByRole('button', { name: 'Search', exact: true });
    await expect(action).toBeVisible();
    for (const dir of ['ltr', 'rtl']) {
        await row.evaluate((group, direction) => group.setAttribute('dir', direction), dir);
        for (const size of ['200%', '100%', '200%']) {
            await page.evaluate((value) => {
                document.documentElement.style.fontSize = value;
            }, size);
            await expect
                .poll(() =>
                    action.evaluate((button) => {
                        const field = button.previousElementSibling;
                        if (!field) throw new Error('Expected the input beside the action.');
                        const input = field.getBoundingClientRect();
                        const action = button.getBoundingClientRect();
                        const wrapped = action.top >= input.bottom;
                        const border = parseFloat(getComputedStyle(button).borderInlineStartWidth);
                        return { wrapped, border };
                    }),
                )
                .toEqual(
                    size === '200%' ? { wrapped: true, border: 1 } : { wrapped: false, border: 0 },
                );
        }
    }
});

/**
 * Reflow must leave the compact layout unchanged when the original row has enough room.
 * Compare rendered controls with the native examples sharing the same density tokens.
 */
test('the compact examples retain their normal geometry at 320 pixels', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/input-group');
    const section = page.locator('[data-example="ig-actions"]');
    const search = section.getByRole('button', { name: /Search.*size default/ });
    await expect(search).toBeVisible();
    expect.soft(await search.evaluate((button) => button.getBoundingClientRect().height)).toBe(32);

    await page.goto('/components/color-picker');
    const picker = page.locator('#component-demo ui-color-picker').first();
    await expect(picker.locator('select')).toBeVisible();
    const aligned = await picker.evaluate((node) => {
        const format = node.querySelector('select');
        const hex = node.querySelector('input[type="text"]');
        return format?.getBoundingClientRect().top === hex?.getBoundingClientRect().top;
    });
    expect.soft(aligned).toBe(true);

    await page.goto('/components/collapsible');
    await page.getByRole('button', { name: 'Custom corner radius' }).click();
    const left = page.getByRole('spinbutton', { name: 'Top left' });
    const right = page.getByRole('spinbutton', { name: 'Bottom right' });
    await expect(right).toBeVisible();
    const leftBox = await left.boundingBox();
    const rightBox = await right.boundingBox();
    if (!leftBox || !rightBox) throw new Error('Expected both corner inputs.');
    expect.soft(leftBox.width).toBeGreaterThan(80);
    expect(rightBox.x).toBeGreaterThan(leftBox.x);
});

/**
 * Measure punctuation in the rendered line. The accessibility tree can report the right
 * string while the browser displays the protocol or the at sign at the wrong end.
 */
test('the protocol and the domain suffix stay readable in the RTL preview', async ({ page }) => {
    const selector = '[data-example="ig-text"]';
    await enlargeText(page, '/components/input-group', selector);
    await page.getByRole('button', { name: 'Right-to-left preview' }).click();
    for (const text of ['https://', '@company.com']) {
        const label = page.locator(selector).getByText(text, { exact: true });
        const result = await label.evaluate((element) => {
            const node = element.firstChild;
            if (!node || node.nodeType !== Node.TEXT_NODE) {
                throw new Error('The domain example needs a text label.');
            }
            const range = new Range();
            const box = element.getBoundingClientRect();
            let outside = false;
            let previous: DOMRect | undefined;
            let reversed = false;
            for (let index = 0; index < (node.textContent?.length ?? 0); index++) {
                range.setStart(node, index);
                range.setEnd(node, index + 1);
                const rect = range.getBoundingClientRect();
                if (rect.left < box.left - 1 || rect.right > box.right + 1) outside = true;
                if (previous && rect.top === previous.top && rect.left < previous.left - 1) {
                    reversed = true;
                }
                previous = rect;
            }
            return { reversed, outside };
        });
        expect.soft(result, text).toEqual({ reversed: false, outside: false });
    }
});

/**
 * A compact field can share a button with a larger minimum height. Check actual border
 * clearance so an action cannot cover the focus ring or bleed into the neighboring row.
 */
test('compact input groups keep their actions inside the border', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/input-group');
    const choices = page.getByRole('group', { name: 'Input Group size' });
    const controls = page.locator('[data-example="ig-actions"] button[data-input-group-button]');
    for (const size of ['XS', 'SM', 'Standard', 'LG', 'XL']) {
        const choice = choices.getByRole('button', { name: new RegExp('^' + size + ' ') });
        await choice.click();
        await expect(choice).toHaveAttribute('aria-pressed', 'true');
        await expect(controls.first()).toBeVisible();
        const crowded = await controls.evaluateAll((buttons) =>
            buttons
                .filter((button) => {
                    const group = button.closest('[data-slot="input-group"]');
                    if (!group) throw new Error('Expected an Input Group around the action.');
                    const frame = group.getBoundingClientRect();
                    const action = button.getBoundingClientRect();
                    return Math.min(frame.bottom - action.bottom, action.top - frame.top) < 3.9;
                })
                .map((button) => button.getAttribute('data-size')),
        );
        expect.soft(crowded, size).toEqual([]);
    }
});
