import { expect, test } from '@playwright/test';

/**
 * The English labels must fit with enlarged text in either layout direction.
 * Scrollable code blocks can have their own scrollbars. The whole document cannot.
 */
for (const path of [
    '/',
    '/components',
    '/components/calendar',
    '/docs/theme-builder',
    '/docs/ui-sdk',
    '/examples',
    '/foundations',
]) {
    test(`the ${path} page reflows at 200% text size in a phone viewport`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(path);
        await expect(page.locator('main h1').first()).toBeVisible();
        if (path === '/components/calendar') {
            // The week number adds an eighth column. Wait for the lazy example so the
            // offscreen weekday labels participate in the document width measurement.
            const calendar = page.getByRole('group', { name: 'Calendar with year selection' });
            await expect(calendar.getByRole('columnheader', { name: 'Wednesday' })).toBeVisible();
        }
        await page.evaluate(async () => {
            document.documentElement.style.fontSize = '200%';
            await document.fonts.ready;
        });
        if (path === '/docs/theme-builder') {
            await page.locator('iex-profile-tools summary').first().click();
            const ratios = page.locator('.contrast-list .detail');
            await expect(ratios.first()).toBeVisible();
            const wrapped = await ratios.evaluateAll((nodes) =>
                nodes
                    .filter((node) => {
                        const range = document.createRange();
                        range.selectNodeContents(node);
                        return (
                            range.getBoundingClientRect().height >
                            parseFloat(getComputedStyle(node).lineHeight)
                        );
                    })
                    .map((node) => node.textContent),
            );
            expect(wrapped).toEqual([]);
        }
        for (const direction of ['ltr', 'rtl']) {
            await page.evaluate((value) => {
                document.documentElement.dir = value;
            }, direction);
            await expect
                .poll(() =>
                    page.evaluate(() => {
                        const root = document.documentElement;
                        return root.scrollWidth - root.clientWidth;
                    }),
                )
                .toBe(0);
            const controls = page.locator(
                '.catalog-filters button, .shortcuts a, iex-examples-nav a, .preset-list button, .option-group button, .color-row label, .contrast-list li',
            );
            const labels = await controls.evaluateAll((nodes) =>
                nodes
                    .filter((node) => node.clientWidth && node.scrollWidth > node.clientWidth + 1)
                    .map((node) => node.textContent?.trim()),
            );
            expect(labels).toEqual([]);
        }
    });
}

/**
 * Report toolbar collisions in a single frame. A panel can hide part of a button even
 * when no horizontal scrollbar appears on the document.
 *
 * @param nodes Heading and native controls in the editor's action bars.
 * @returns Names of controls whose hit areas overlap or whose contents no longer fit.
 */
function toolbarIssues(nodes: Element[]): string[] {
    const visible = nodes.filter((node) => node.clientHeight > 0);
    const controls = visible.map((node) => ({
        name: node.getAttribute('aria-label') ?? node.textContent?.trim() ?? node.tagName,
        box: node.getBoundingClientRect(),
        clipped:
            node.scrollWidth > node.clientWidth + 1 || node.scrollHeight > node.clientHeight + 1,
    }));
    const issues: string[] = [];
    for (const [index, control] of controls.entries()) {
        const { box, name } = control;
        if (
            control.clipped ||
            box.width < 24 ||
            box.left < -1 ||
            box.right > document.documentElement.clientWidth + 1
        ) {
            issues.push(name);
        }
        for (const other of controls.slice(index + 1)) {
            const x = Math.min(box.right, other.box.right) - Math.max(box.left, other.box.left);
            const y = Math.min(box.bottom, other.box.bottom) - Math.max(box.top, other.box.top);
            if (x > 1 && y > 1) {
                issues.push(name + ' overlaps ' + other.name);
            }
        }
    }
    return issues;
}

/**
 * Check both sides of the tablet breakpoint as well as a phone and a desktop.
 * Text-only enlargement changes the space needed by controls without resizing the viewport.
 */
for (const [path, selector] of [
    ['/create', '.controls-head, .controls-actions, .preview-actions'],
    ['/typeset', '.toolbar, .sample-toolbar, .tools, .settings'],
] as const) {
    test(`${path} keeps its actions separate and readable as text grows`, async ({ page }) => {
        await page.goto(path);
        const controls = page
            .locator(selector)
            .locator('h1, button:not(iex-typeset-controls *), a');
        await expect(controls.first()).toBeVisible();
        for (const size of ['100%', '200%']) {
            await page.evaluate(async (fontSize) => {
                document.documentElement.style.fontSize = fontSize;
                await document.fonts.ready;
            }, size);
            for (const width of [320, 390, 612, 768, 1024, 1240, 1440]) {
                await page.setViewportSize({ width, height: 800 });
                const problems = await controls.evaluateAll(toolbarIssues);
                expect(problems, `${path} at ${width}px with ${size} text`).toEqual([]);
            }
        }
    });
}

/**
 * Native selects clip the selected text internally when a two-column layout becomes
 * too narrow. Measure the chosen labels using the rendered font, including fallback.
 */
test('changelog filter labels fit when text is doubled', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/docs/changelog');
    const filters = page.getByRole('search', { name: 'Filter changes' }).getByRole('combobox');
    await expect(filters).toHaveCount(3);
    await page.evaluate(async () => {
        document.documentElement.style.fontSize = '200%';
        await document.fonts.ready;
    });
    for (const filter of await filters.all()) {
        const remaining = await filter.evaluate((node) => {
            if (!(node instanceof HTMLSelectElement)) {
                throw new Error('Expected a native changelog filter.');
            }
            const style = getComputedStyle(node);
            const sample = document.createElement('span');
            sample.style.fontFamily = style.fontFamily;
            sample.style.fontSize = style.fontSize;
            sample.style.fontWeight = style.fontWeight;
            sample.style.letterSpacing = style.letterSpacing;
            sample.style.position = 'fixed';
            sample.style.whiteSpace = 'nowrap';
            sample.textContent = node.selectedOptions[0]?.textContent?.trim() ?? '';
            document.body.append(sample);
            const width = sample.getBoundingClientRect().width;
            sample.remove();
            const padding =
                parseFloat(style.paddingInlineStart) + parseFloat(style.paddingInlineEnd);
            return node.clientWidth - padding - width;
        });
        expect(remaining).toBeGreaterThanOrEqual(0);
    }
});

/**
 * A visible arrow alone cannot convey which value is selected. Inspect the text
 * region inside each real trigger after expanding the mobile settings.
 */
for (const [path, panel] of [
    ['/create', 'iex-create-appearance'],
    ['/typeset', 'iex-typeset-controls'],
] as const) {
    test(`${path} leaves room for the selected values with 200% text`, async ({ page }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto(path);
        await page.getByRole('button', { name: 'Customize', exact: true }).click();
        await page.evaluate(async () => {
            document.documentElement.style.fontSize = '200%';
            await document.fonts.ready;
        });
        const values = page.locator(panel).locator('ui-select-value');
        await expect(values.first()).toBeVisible();
        const unreadable = await values.evaluateAll((items) =>
            items
                .filter((node) => node.getBoundingClientRect().width < 48)
                .map((node) => node.closest('button')?.getAttribute('aria-label')),
        );
        expect(unreadable).toEqual([]);
    });
}

/**
 * The example card owns the layout of the controls. Only the code snippet itself
 * may scroll horizontally.
 */
test('the home playground keeps both choices, code tabs and copy action inside its card', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    const card = page.locator('.playground');
    await expect(card).toBeVisible();
    await page.evaluate(async () => {
        document.documentElement.style.fontSize = '200%';
        await document.fonts.ready;
    });
    const documentation = page
        .locator('#playground > header')
        .getByRole('link', { name: 'Documentation' });
    const lines = await documentation.evaluate((node) => {
        const text = Array.from(node.childNodes).find(
            (child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim(),
        );
        if (!text) {
            throw new Error('The documentation link has no text.');
        }
        const range = document.createRange();
        range.selectNodeContents(text);
        return new Set(Array.from(range.getClientRects(), (rect) => rect.top)).size;
    });
    expect(lines).toBe(1);
    const controls = card.locator('button');
    await expect(card.getByRole('tab', { name: 'TypeScript' })).toBeVisible();
    const issues = await controls.evaluateAll(toolbarIssues);
    expect(issues).toEqual([]);
    expect(await card.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    await card.getByRole('tab', { name: 'TypeScript' }).click();
    await expect(card.getByRole('region', { name: 'Button TypeScript' })).toBeVisible();
});

/**
 * Reuse the native checkbox example in a card and on its own page. The label must not
 * rely on text wrapping inherited from the documentation layout.
 */
for (const path of ['/forms#label-examples', '/components/label']) {
    test(`a nested label fits and toggles its checkbox on ${path} with enlarged text`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 320, height: 800 });
        await page.goto(path);
        const label = page.locator('[data-example="label-nested"]').first();
        await expect(label).toBeVisible();
        await page.evaluate(async () => {
            document.documentElement.style.fontSize = '200%';
            await document.fonts.ready;
        });
        const checkbox = label.getByRole('checkbox', { name: 'Remember selection' });
        await expect(checkbox).not.toBeChecked();
        expect(await label.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
        await label.click();
        await expect(checkbox).toBeChecked();
    });
}

/**
 * The card can clip a button while the page still appears to fit. Verify that both
 * header actions and the entire stepper stay inside their container.
 */
test('the home controls card keeps its actions and seat stepper reachable with enlarged text', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const card = page.locator('iex-home-controls article');
    await expect(card).toBeVisible();
    await page.evaluate(async () => {
        document.documentElement.style.fontSize = '200%';
        await document.fonts.ready;
    });
    const plan = card.getByRole('combobox', { name: 'Choose a plan' });
    const placeholder = plan.getByText('Choose a plan', { exact: true });
    expect(await placeholder.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    const add = card.getByRole('button', { name: 'Add', exact: true });
    await expect(add).toBeVisible();
    expect(await card.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    const actions = card.locator('header button, ui-number-field button');
    expect(await actions.evaluateAll(toolbarIssues)).toEqual([]);
    await add.click();
    await expect(card.getByRole('spinbutton', { name: 'Seats' })).toHaveValue('13');
});

/**
 * Check the visible text rather than the cell boxes. Equal-width calendar columns can
 * conceal weekday names that collide, and a month title can be cut off by its own box.
 *
 * @returns Labels outside their column or the available space between navigation buttons.
 */
function calendarOverflow(calendar: Element): string[] {
    const caption = calendar.querySelector('.ui-calendar-caption-label');
    const issues: string[] = [];
    if (!caption || caption.scrollWidth > caption.clientWidth + 1) {
        issues.push('Month caption');
    }
    const cells = calendar.querySelectorAll('[role="columnheader"], .ui-calendar-day');
    for (const cell of cells) {
        const wrapped = Array.from(cell.querySelectorAll('span[aria-hidden="true"]')).some(
            (label) => label.getClientRects().length > 1,
        );
        if (
            cell.clientWidth &&
            (cell.scrollWidth > cell.clientWidth + 1 ||
                wrapped ||
                cell.getBoundingClientRect().width < 24)
        ) {
            issues.push(cell.getAttribute('aria-label') ?? cell.textContent?.trim() ?? 'Empty day');
        }
    }
    return issues;
}

/**
 * A horizontal calendar grid can scroll separately. The month and year stay outside
 * it, so both selected values must fit even in the Persian and week-number examples.
 */
test('the calendar keeps both dropdown values readable with enlarged text', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/components/calendar#examples');
    const values = page.locator('#examples ui-calendar ui-select-value span');
    await expect(values).toHaveCount(4);
    await page.evaluate(async () => {
        document.documentElement.style.fontSize = '200%';
        await document.fonts.ready;
    });
    const truncated = await values.evaluateAll((nodes) =>
        nodes
            .filter((node) => node.clientWidth === 0 || node.scrollWidth > node.clientWidth + 1)
            .map((node) => node.textContent?.trim()),
    );
    expect(truncated).toEqual([]);
});

/**
 * Constrain an individual calendar on a desktop to reproduce text enlargement inside
 * a narrow column without relying on any of the home page card styles.
 */
test('the calendar keeps weekday headers separate in a narrow column with enlarged text', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/components/calendar#examples');
    const calendar = page
        .locator('ui-calendar')
        .filter({
            has: page.getByRole('group', { name: 'Calendar size: default' }),
        })
        .first();
    await expect(calendar).toBeVisible();
    await calendar.evaluate(async (node) => {
        document.documentElement.style.fontSize = '200%';
        node.style.width = '320px';
        await document.fonts.ready;
    });
    await expect(calendar.getByRole('columnheader', { name: 'Wednesday' })).toHaveCount(1);
    expect(await calendar.evaluate(calendarOverflow)).toEqual([]);
    await calendar.evaluate((node) => {
        node.style.width = '220px';
    });
    expect(await calendar.evaluate(calendarOverflow)).toEqual([]);
    const day = calendar.locator('button[data-date]:not([disabled])').first();
    await day.focus();
    await day.press('End');
    const end = calendar.locator('button[data-date]:focus');
    await expect(end).toHaveAttribute('data-date', '2026-09-05');
    await expect(end).toBeInViewport({ ratio: 0.99 });
    await end.press('Home');
    await expect(calendar.locator('button[data-date]:focus')).toBeInViewport({ ratio: 0.99 });
});

/**
 * A card may be clipped independently of document width. Check the actual buttons,
 * titles, chart and rows as they reflow. Hidden controls have no layout boxes.
 */
test('the live cards reflow at 200% text size without losing dates, labels or actions', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    await page.locator('.showcase-calendar').scrollIntoViewIfNeeded();
    const calendar = page.locator('iex-home-calendar ui-calendar');
    await expect(calendar).toBeVisible();
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const tabs = page.getByRole('tablist', { name: 'Example tabs' });
    await expect(tabs).toBeVisible();
    await page.evaluate(async () => {
        document.documentElement.style.fontSize = '200%';
        await document.fonts.ready;
    });
    const areas = page.locator(
        '.home-card, .home-card .team-list, .home-card .member-details, .home-card .team-header h2, .home-card .days, .home-card .variants a, .home-card dl div, .home-card [role="tablist"]',
    );
    for (const width of [320, 375, 768, 1024, 1440]) {
        await page.setViewportSize({ width, height: 800 });
        const issues = await areas.evaluateAll((elements) =>
            elements
                .filter((element) => element.scrollWidth > element.clientWidth + 1)
                .map((element) => element.textContent?.trim().slice(0, 30)),
        );
        expect(issues, `Hidden card content at ${width}px`).toEqual([]);
        expect(await calendar.evaluate(calendarOverflow)).toEqual([]);
        const controls = page.locator(
            'iex-home-sampler .variants a, iex-home-sampler .actions button, iex-home-sampler .actions a, iex-home-sampler .samples [role="switch"], iex-home-team .team-header h2, iex-home-team .invite-button, .home-card [role="tab"]',
        );
        expect(await controls.evaluateAll(toolbarIssues)).toEqual([]);
    }
    await page.setViewportSize({ width: 320, height: 800 });
    await tabs.getByRole('tab', { name: 'Settings' }).click();
    await expect(page.getByRole('switch', { name: 'Project notifications' })).toBeVisible();
});

/**
 * The native inputs extend beyond their visible indicators. Click just inside the
 * trailing edge to catch a neighboring input stealing a pointer activation.
 */
test('the full radio indicator belongs to its own option in the phone gallery', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    const choices = page.getByRole('radiogroup', { name: 'Example choice' });
    const first = choices.getByRole('radio', { name: 'First option' });
    const second = choices.getByRole('radio', { name: 'Second option' });
    await second.check();
    const indicator = choices.locator('ui-radio-group-item').first();
    const box = await indicator.boundingBox();
    if (!box) {
        throw new Error('The first radio indicator is missing.');
    }
    await page.mouse.click(box.x + box.width - 1, box.y + box.height / 2);
    await expect(first).toBeChecked();
    await expect(second).not.toBeChecked();
});

/**
 * Both labels must be visible before the first tab switch. A flex item with a percentage
 * height can push the second row into an unexpected scroll area.
 */
test('the profile shows both tab labels at 200% text size', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 800 });
    await page.goto('/');
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const tabs = page.getByRole('tablist', { name: 'Example tabs' });
    await expect(tabs).toBeVisible();
    await tabs.evaluate(async (node) => {
        document.documentElement.style.fontSize = '200%';
        await document.fonts.ready;
        node.scrollIntoView({ block: 'center' });
    });
    expect(await tabs.evaluate((node) => node.scrollHeight - node.clientHeight)).toBe(0);
    await expect(tabs.getByRole('tab', { name: 'Settings' })).toBeInViewport({ ratio: 1 });
});
