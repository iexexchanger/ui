import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/**
 * Send a key to the server control and wait for its owner to finish the first client render.
 * Capture errors even if the handler updated a signal before attempting to cancel the event.
 *
 * @param control Server-rendered focus target in this tab.
 * @param key Physical key to dispatch with any native follow-up events.
 * @param path Verification route, initially the form and block fixture.
 * @param edit Optional native edit to make before sending the key.
 */
async function replayKey(
    control: Locator,
    key: string,
    path = '/early-input',
    edit?: (page: Page) => Promise<void>,
): Promise<void> {
    const page = control.page();
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (entry) => {
        if (entry.type() === 'error') errors.push(entry.text());
    });
    let resume: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
        resume = resolve;
    });
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (route) => {
        await gate;
        await route.continue();
    });
    try {
        await page.goto(path, { waitUntil: 'commit' });
        await expect(page.locator('script#ng-state')).toBeAttached();
        await expect(page.locator('[data-hydrated=pending]').first()).toBeAttached();
        await edit?.(page);
        await control.press(key);
        resume?.();
        await expect(page.locator('[data-hydrated=ready]').first()).toBeAttached();
        await page.evaluate(
            () => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())),
        );
        expect(errors).toEqual([]);
    } finally {
        resume?.();
    }
}

/**
 * Read the names and values a browser would submit, independently of the Angular models.
 */
async function preferences(page: Page): Promise<Record<string, FormDataEntryValue>> {
    return page.locator('#early-preferences').evaluate((form) => {
        if (!(form instanceof HTMLFormElement)) throw new Error('Expected a preferences form.');
        return Object.fromEntries(new FormData(form));
    });
}

test('clearing a new rating before hydration removes the checked star from the form', async ({
    page,
}) => {
    const stars = page.locator('ui-rating input');
    await replayKey(stars.nth(3), 'Space', '/early-input', async () => {
        await stars.nth(2).press('ArrowRight');
        await expect(stars.nth(3)).toBeChecked();
    });
    await expect(page.locator('#book-rating')).toHaveText('0');
    await expect(stars.nth(3)).toBeFocused();
    expect(await preferences(page)).not.toHaveProperty('rating');
    await expect(page.locator('ui-rating input:checked')).toHaveCount(0);
    expect(await page.locator('ui-rating [data-pulse]').count()).toBe(0);
    await stars.nth(3).press('Space');
    expect(await preferences(page)).toHaveProperty('rating', '4');
});

test('opposing rating arrows can return to the original star during replay', async ({ page }) => {
    const stars = page.locator('ui-rating input');
    await replayKey(stars.nth(3), 'ArrowLeft', '/early-input', async () => {
        await stars.nth(2).press('ArrowRight');
        await expect(stars.nth(3)).toBeChecked();
    });
    await expect(stars.nth(2)).toBeChecked();
    await expect(page.locator('#book-rating')).toHaveText('3');
    expect(await preferences(page)).toHaveProperty('rating', '3');
});

test('read-only preferences restore their submitted values after early Space presses', async ({
    page,
}) => {
    const checkbox = page.locator('input[name=notices]');
    const toggle = page.locator('input[name=alerts]');
    await replayKey(toggle, 'Space', '/early-input', async () => {
        await checkbox.press('Space');
        await expect(checkbox).not.toBeChecked();
    });
    await expect(checkbox).toBeChecked();
    await expect(toggle).toBeChecked();
    await expect(toggle).toBeFocused();
    expect(await preferences(page)).toMatchObject({ notices: 'on', alerts: 'on' });
    await checkbox.press('Space');
    await toggle.press('Space');
    await expect(checkbox).toBeChecked();
    await expect(toggle).toBeChecked();
});

for (const [key, edge, later] of [
    ['Home', 'daily', 'monthly'],
    ['End', 'monthly', 'daily'],
] as const) {
    test(`an early ${key} leaves a later native radio choice and focus intact`, async ({
        page,
    }) => {
        const selected = page.locator(`input[name=digest][value=${later}]`);
        const destination = page.getByLabel('Draft title', { exact: true });
        await replayKey(destination, 'End', '/early-input', async () => {
            await page.locator('input[name=digest][value=weekly]').press(key);
            await selected.press('Space');
            await expect(selected).toBeChecked();
        });
        await expect(destination).toBeFocused();
        await expect(selected).toBeChecked();
        await expect(page.locator('#digest-value')).toHaveText(later);
        expect(await preferences(page)).toHaveProperty('digest', later);
    });

    test(`an early radio ${key} still commits on blur without reclaiming focus`, async ({
        page,
    }) => {
        const destination = page.getByLabel('Draft title', { exact: true });
        await replayKey(destination, 'End', '/early-input', async () => {
            await page.locator('input[name=digest][value=weekly]').press(key);
        });
        await expect(destination).toBeFocused();
        await expect(page.locator('#digest-value')).toHaveText(edge);
        expect(await preferences(page)).toHaveProperty('digest', edge);
    });
}

test('an early rating arrow preserves the native choice and Space can clear it', async ({
    page,
}) => {
    const stars = page.locator('ui-rating input');
    await replayKey(stars.nth(2), 'ArrowRight');
    await expect(stars.nth(3)).toBeChecked();
    await expect(stars.nth(3)).toBeFocused();
    await expect(page.locator('#book-rating')).toHaveText('4');
    await stars.nth(3).press('Space');
    await expect(stars.nth(3)).not.toBeChecked();
    await expect(page.locator('#book-rating')).toHaveText('0');
});

test('an early Space clears a selected rating once when clearing is enabled', async ({ page }) => {
    const star = page.locator('ui-rating input').nth(2);
    await replayKey(star, 'Space');
    await expect(page.locator('#book-rating')).toHaveText('0');
    await expect(star).not.toBeChecked();
    await expect(star).toBeFocused();
    await star.press('Space');
    await expect(page.locator('#book-rating')).toHaveText('3');
    await expect(star).toBeChecked();
});

test('an early Space on another star selects it without clearing the rating', async ({ page }) => {
    const star = page.locator('ui-rating input').nth(4);
    await replayKey(star, 'Space');
    await expect(page.locator('#book-rating')).toHaveText('5');
    await expect(star).toBeChecked();
    await expect(star).toBeFocused();
});

for (const key of ['Enter', 'ArrowDown', 'Space']) {
    test(`an early ${key} opens one cascade panel with working dismissal`, async ({ page }) => {
        const trigger = page.locator('ui-cascade-select button').first();
        await replayKey(trigger, key);
        await expect(trigger).toHaveAttribute('aria-expanded', 'true');
        await expect(page.getByRole('option', { name: 'Fiction' })).toHaveCount(1);
        await page.keyboard.press('Escape');
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
        await expect(trigger).toBeFocused();
    });
}

test('an early color surface arrow takes one step and keeps the marker interactive', async ({
    page,
}) => {
    const area = page.locator('[data-slot=color-picker-area]');
    await replayKey(area, 'ArrowRight');
    await expect(area).toHaveAttribute('aria-valuenow', '81');
    await area.press('ArrowLeft');
    await expect(area).toHaveAttribute('aria-valuenow', '80');
});

test('confirming an early color draft commits the value once', async ({ page }) => {
    const hex = page.locator('[data-slot=color-picker-hex]');
    await replayKey(hex, 'Enter', '/early-input', async () => hex.fill('#224466'));
    await expect(page.locator('#label-color')).toHaveText(/^#224466(?:ff)?$/i);
    await expect(hex).toBeFocused();
});

test('a native arrow before hydration keeps the selected questionnaire answer', async ({
    page,
}) => {
    const first = page.locator('input[name=topic][value=design]');
    const second = page.locator('input[name=topic][value=code]');
    await replayKey(first, 'ArrowDown');
    await expect(second).toBeChecked();
    await expect(page.locator('#topic')).toHaveText('code');
    await second.press('ArrowUp');
    await expect(first).toBeChecked();
    await expect(page.locator('#topic')).toHaveText('design');
});

test('a tree expands on an early arrow and collapses on the next live key', async ({ page }) => {
    const tree = page.getByRole('tree');
    await replayKey(tree, 'ArrowRight');
    await expect(tree.getByRole('treeitem')).toHaveCount(2);
    await tree.press('ArrowLeft');
    await expect(tree.getByRole('treeitem')).toHaveCount(1);
});

test('an early RTL carousel arrow moves just one slide', async ({ page }) => {
    const carousel = page.locator('ui-carousel');
    await replayKey(carousel, 'ArrowLeft', '/chart-carousel');
    await expect(carousel).toHaveAttribute('data-snap', '1');
    await carousel.press('ArrowRight');
    await expect(carousel).toHaveAttribute('data-snap', '0');
});

test('an early End key reaches the bottom of a scrollable table', async ({ page }) => {
    const viewport = page.locator('#table-scroll');
    await replayKey(viewport, 'End', '/table');
    await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBeGreaterThan(0);
    await viewport.press('Home');
    await expect.poll(() => viewport.evaluate((el) => el.scrollTop)).toBe(0);
});

test('an early virtual Select arrow opens at the existing selection', async ({ page }) => {
    const trigger = page.locator('ui-select-trigger button');
    await replayKey(trigger, 'ArrowDown', '/select-virtual');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const list = page.getByRole('listbox');
    const selected = list.getByRole('option', { selected: true });
    await expect(list).toBeFocused();
    await expect(selected).toHaveAttribute('aria-posinset', '4501');
    await expect(selected).toHaveAttribute('id', /.+/);
    await expect
        .poll(() =>
            selected.evaluate(
                (row) =>
                    row.closest('[role=listbox]')?.getAttribute('aria-activedescendant') === row.id,
            ),
        )
        .toBe(true);
    await list.press('ArrowDown');
    await expect(list.locator('[data-highlighted=true]')).toHaveAttribute('aria-posinset', '4502');
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
});

for (const [family, selector, key] of [
    ['Accordion', 'ui-accordion-trigger button', 'ArrowDown'],
    [
        'Horizontal Scroll',
        'ui-horizontal-scroll .ui-horizontal-scroll__scroller button',
        'ArrowRight',
    ],
    ['Menubar', '[data-slot=menubar-trigger]', 'ArrowRight'],
    ['Segmented Control', 'ui-segmented-control button', 'ArrowRight'],
    ['Stepper', 'ui-stepper-trigger button', 'ArrowRight'],
    ['Toggle Group', 'ui-toggle-group-item button', 'ArrowRight'],
] as const) {
    test(`${family} moves focus once on a queued arrow and preserves live navigation`, async ({
        page,
    }) => {
        const items = page.locator(selector);
        await replayKey(items.first(), key, '/early-navigation');
        await expect(items.nth(1)).toBeFocused();
        await page.keyboard.press('Home');
        await expect(items.first()).toBeFocused();
    });
}

test('a replayed caret key stays with the nested text field', async ({ page }) => {
    const input = page.getByLabel('Notes', { exact: true });
    await replayKey(input, 'ArrowLeft', '/early-navigation', async () => {
        await input.focus();
        await input.evaluate((field) => {
            if (field instanceof HTMLInputElement) field.setSelectionRange(4, 4);
        });
    });
    await expect(input).toBeFocused();
    expect(
        await input.evaluate((field) => field instanceof HTMLInputElement && field.selectionStart),
    ).toBe(3);
});

test('an earlier rating change cannot overwrite the last native selection', async ({ page }) => {
    const stars = page.locator('ui-rating input');
    await replayKey(stars.nth(3), 'ArrowRight', '/early-input', async () => {
        await stars.nth(2).press('ArrowRight');
        await expect(stars.nth(3)).toBeChecked();
    });
    await expect(stars.nth(4)).toBeChecked();
    await expect(page.locator('#book-rating')).toHaveText('5');
});

/**
 * A keyboard choice updates the text and the filled indicator together, even
 * for a visitor who has disabled motion in the operating system.
 */
test('the selected segment moves its fill immediately with reduced motion', async ({ page }) => {
    await page.goto('/early-navigation');
    await expect(page.locator('[data-hydrated=ready]')).toBeAttached();
    const group = page.getByRole('radiogroup', { name: 'View' });
    const fill = group.locator(':scope > span');
    await expect(fill).toBeVisible();
    expect(await fill.evaluate((element) => getComputedStyle(element).transitionDuration)).toBe(
        '0s',
    );
    await group.getByRole('radio', { name: 'List' }).press('ArrowRight');
    await expect(group.getByRole('radio', { name: 'Grid' })).toBeChecked();
    const bounds = await group.evaluate((element) => {
        const checked = element.querySelector('[role="radio"][aria-checked="true"]');
        const marker = element.querySelector(':scope > span');
        if (!checked || !marker) throw new Error('Expected an active option and its indicator.');
        const selected = checked.getBoundingClientRect();
        const active = marker.getBoundingClientRect();
        return Math.max(
            Math.abs(selected.left - active.left),
            Math.abs(selected.right - active.right),
        );
    });
    expect(bounds).toBeLessThan(1);
});
