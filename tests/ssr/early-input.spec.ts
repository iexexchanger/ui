import { expect, test } from '@playwright/test';
import type { Locator, Page } from '@playwright/test';

/**
 * Hold browser modules until the visitor has edited the server form. A connected handle
 * checks node reuse independently of matching text in a replacement form.
 *
 * @param page Fresh browser tab from the SSR project.
 * @param route Fixture URL relative to the temporary SSR server.
 * @param root Element marking the first completed client render.
 * @param edit Interactions to perform before releasing the browser bundle.
 * @param removedControl Selector for the one control replaced by an intentional filter or format change.
 */
async function editBeforeBootstrap(
    page: Page,
    route: string,
    root: Locator,
    edit: () => Promise<void>,
    removedControl?: string,
): Promise<void> {
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
    });
    let release: (() => void) | undefined;
    const gate = new Promise<void>((resolve) => {
        release = resolve;
    });
    await page.route(/\.(?:m?js)(?:\?.*)?$/, async (request) => {
        await gate;
        await request.continue();
    });
    try {
        const response = await page.goto(route, { waitUntil: 'commit' });
        expect(response?.status()).toBe(200);
        await expect(root).toHaveAttribute('data-hydrated', 'pending');
        await edit();
        const fields = await page.evaluateHandle(
            (removed) =>
                Array.from(
                    document.querySelectorAll('input:not([type=hidden]), select, textarea'),
                    (field) => ({
                        field,
                        filtered: removed ? field.matches(removed) : false,
                    }),
                ),
            removedControl,
        );
        release?.();
        await expect(root).toHaveAttribute('data-hydrated', 'ready');
        const detached = await fields.evaluate((elements) =>
            elements.filter(({ field }) => !field.isConnected).map(({ filtered }) => filtered),
        );
        expect(detached).toEqual(removedControl ? [true] : []);
        await fields.dispose();
        expect(errors).toEqual([]);
    } finally {
        release?.();
    }
}

/**
 * Capture caret direction too. A repeated value assignment can move the caret without
 * changing any text, and browsers may normalize backward selection differently.
 */
async function selection(field: Locator): Promise<readonly (number | string | null)[]> {
    return field.evaluate((element) => {
        if (!(element instanceof HTMLInputElement)) throw new Error('Expected a text input.');
        return [element.selectionStart, element.selectionEnd, element.selectionDirection];
    });
}

test('queued navigation keys leave native edits in place until the next live action', async ({
    page,
}) => {
    const command = page.getByLabel('Find commands', { exact: true });
    const combo = page.locator('#early-fields ui-combobox-input input');
    const chips = page.locator('#early-choices ui-combobox-chips-input input');
    const date = page.getByLabel('Pick a date', { exact: true });
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        for (const editor of [command, combo, chips]) {
            await editor.fill('East');
            await editor.press('ArrowDown');
        }
        await date.fill('12.');
        await date.press('ArrowDown');
    });
    await expect(command).toHaveValue('East');
    await expect(combo).toHaveValue('East');
    await expect(chips).toHaveValue('East');
    await expect(date).toHaveValue('12.');
    await expect(date).toBeFocused();
    const trigger = page.locator('#early-fields ui-date-picker button[uiPopoverTrigger]');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await date.press('ArrowDown');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
});

test('typing a token separator before hydration leaves one copy of each label', async ({
    page,
}) => {
    const tags = page.getByLabel('Add labels', { exact: true });
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        await tags.pressSequentially('North,East');
    });
    await expect(tags).toHaveValue('North,East');
    await tags.press('Enter');
    await expect(page.locator('#draft-tags')).toHaveText('North,East');
    await expect(tags).toHaveValue('');
});

test('an early arrow key cannot step a later number draft', async ({ page }) => {
    const signal = page.locator('#number-signal');
    await editBeforeBootstrap(
        page,
        '/number-field',
        page.locator('#number-field-fixture'),
        async () => {
            await signal.fill('5');
            await signal.press('ArrowUp');
            await signal.fill('6');
        },
    );
    await expect(signal).toBeFocused();
    await expect(signal).toHaveValue('6');
    await expect(page.locator('#number-signal-value')).toHaveText('6');
    await signal.press('ArrowUp');
    await expect(signal).toHaveValue('7');
    await expect(page.locator('#number-signal-value')).toHaveText('7');
});

test('paste replay reads the final code and labels without inserting the clipboard twice', async ({
    page,
}) => {
    const tags = page.getByLabel('Add labels', { exact: true });
    const code = page.getByLabel('Six-digit code');
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        for (const [field, text] of [
            [tags, 'East,West'],
            [code, '012'],
        ] as const) {
            await field.focus();
            // Model the browser's paste followed by its native edit without using the OS clipboard.
            await field.evaluate((element, value) => {
                const data = new DataTransfer();
                data.setData('text/plain', value);
                element.dispatchEvent(
                    new ClipboardEvent('paste', { bubbles: true, clipboardData: data }),
                );
            }, text);
            await page.keyboard.insertText(text);
        }
    });
    await expect(code).toHaveValue('012');
    await expect(tags).toHaveValue('East,West');
    await tags.press('Enter');
    await expect(page.locator('#draft-tags')).toHaveText('East,West');
});

test('keeps the selected digits when a visitor edits a verification code before hydration', async ({
    page,
}) => {
    const code = page.getByLabel('Six-digit code');
    let range: Awaited<ReturnType<typeof selection>> = [];
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        await code.pressSequentially('012345');
        await code.evaluate((field) => {
            if (field instanceof HTMLInputElement) field.setSelectionRange(1, 4, 'backward');
        });
        range = await selection(code);
        expect(range.slice(0, 2)).toEqual([1, 4]);
    });

    await expect(code).toBeFocused();
    await expect(code).toHaveValue('012345');
    expect(await selection(code)).toEqual(range);
    await code.press('8');
    await expect(code).toHaveValue('0845');
    await expect(page.locator('iex-verification-code button[type=submit]')).toBeDisabled();
});

test('translated blocks reuse edited form controls and submit exact values once', async ({
    page,
}) => {
    const amount = page.getByRole('textbox', { name: 'Amount', exact: true });
    const unit = page.locator('iex-amount-form select');
    const code = page.getByLabel('Six-digit code');
    const title = page.locator('iex-settings-panel input');
    const query = page.getByRole('searchbox', { name: 'Search records' });
    const email = page.getByLabel('Email address');
    const role = page.getByRole('combobox', { name: 'Role', exact: true });
    const from = page.locator('iex-date-range-filter').getByLabel('Start date');
    const to = page.locator('iex-date-range-filter').getByLabel('End date');
    const result = page.locator('#result');
    let range: Awaited<ReturnType<typeof selection>> = [];
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        await amount.fill('001.123456789012345678');
        await unit.selectOption('kg');
        await code.fill('012345');
        await email.fill('reader@example.org');
        await role.selectOption('Reader');
        await from.fill('2026-05-20');
        await to.fill('2026-05-21');
        await title.fill('Revised title');
        await expect(query).toHaveValue('Initial filter');
        await query.fill('  Angular SSR 123  ');
        await query.evaluate((element) => {
            if (element instanceof HTMLInputElement) element.setSelectionRange(3, 9, 'backward');
        });
        range = await selection(query);
    });

    await expect(query).toBeFocused();
    expect(await selection(query)).toEqual(range);
    await expect(query).toHaveValue('  Angular SSR 123  ');
    await expect(page.locator('#query')).toHaveText('Angular SSR 123');
    await expect(page.locator('#requests')).toHaveText('0');
    await expect(amount).toHaveValue('001.123456789012345678');
    await expect(unit).toHaveValue('kg');
    await expect(code).toHaveValue('012345');
    await expect(email).toHaveValue('reader@example.org');
    await expect(role).toHaveValue('Reader');
    await expect(from).toHaveValue('2026-05-20');
    await expect(to).toHaveValue('2026-05-21');
    await expect(to).toHaveAttribute('min', '2026-05-20');
    await expect(title).toHaveValue('Revised title');

    await query.press('Enter');
    await expect(result).toHaveText('Angular SSR 123');
    await expect(page.locator('#requests')).toHaveText('1');
    await page.getByRole('button', { name: 'Replace query' }).click();
    await expect(query).toHaveValue('Host filter');
    await page.getByRole('button', { name: 'Clear search', exact: true }).click();
    await expect(query).toHaveValue('');
    await expect(page.locator('#requests')).toHaveText('2');
    await page.getByRole('button', { name: 'Submit amount' }).click();
    await expect(page.locator('#amount')).toHaveText('1.123456789012345678 kg');
    await page.locator('iex-amount-form button[type=reset]').click();
    await expect(amount).toHaveValue('');
    await expect(unit).toHaveValue('g');
    await page.locator('iex-verification-code button[type=submit]').click();
    await expect(result).toHaveText('012345');
    await page.getByRole('button', { name: 'Send invitation' }).click();
    await expect(result).toHaveText('Reader');
    await page.getByRole('button', { name: 'Apply dates' }).click();
    await expect(result).toHaveText('2026-05-20');
    await page.locator('iex-settings-panel button[type=submit]').click();
    await expect(result).toHaveText('Revised title');
    await page.locator('iex-settings-panel button[type=reset]').click();
    await expect(title).toHaveValue('Initial title');
});

test('replay preserves independent cleared, edited and partially entered drafts', async ({
    page,
}) => {
    const title = page.getByLabel('Draft title');
    const phrase = page.getByLabel('Test phrase', { exact: true });
    const search = page.getByRole('searchbox', { name: 'Find articles' });
    const command = page.getByLabel('Find commands', { exact: true });
    const token = page.getByLabel('Add labels', { exact: true });
    const date = page.getByLabel('Pick a date', { exact: true });
    const records = page.locator('iex-records-workspace input[type=search]').first();
    const documents = page.locator('iex-documents-table input[type=search]').first();
    const query = page.getByRole('searchbox', { name: 'Search records' });
    await editBeforeBootstrap(
        page,
        '/early-input',
        page.locator('#early-fields'),
        async () => {
            await title.fill('Revised');
            await phrase.fill('Example');
            await search.fill('');
            await command.fill('Find');
            await token.fill('Unfinished');
            await date.fill('12.');
            await records.fill('Paper');
            await documents.fill('Absent');
            await query.fill('');
        },
        'iex-documents-table tbody input[type=checkbox]',
    );
    await expect.soft(query).toHaveValue('', { timeout: 1000 });
    await expect.soft(title).toHaveValue('Revised', { timeout: 1000 });
    await expect.soft(phrase).toHaveValue('Example', { timeout: 1000 });
    await expect.soft(search).toHaveValue('', { timeout: 1000 });
    await expect.soft(command).toHaveValue('Find', { timeout: 1000 });
    await expect.soft(token).toHaveValue('Unfinished', { timeout: 1000 });
    await expect.soft(date).toHaveValue('12.', { timeout: 1000 });
    await expect.soft(records).toHaveValue('Paper', { timeout: 1000 });
    await expect.soft(documents).toHaveValue('Absent', { timeout: 1000 });
    await expect(page.locator('#query')).toHaveText('');
    await expect(page.locator('#draft-title')).toHaveText('Revised');
    await expect(page.locator('#draft-length')).toHaveText('7');
    await expect(page.locator('#draft-search')).toHaveText('');
    await expect(page.locator('#draft-command')).toHaveText('Find');
    await expect(page.locator('iex-records-workspace')).not.toContainText('Report');
    await expect(page.locator('iex-documents-table')).not.toContainText('Field notes');
    await token.press('Enter');
    await expect(page.locator('#draft-tags')).toHaveText('Unfinished');
});

test('number fields forward early edits to the owning form without replacing the focused draft', async ({
    page,
}) => {
    const reactive = page.locator('#number-reactive');
    const signal = page.locator('#number-signal');
    await editBeforeBootstrap(
        page,
        '/number-field',
        page.locator('#number-field-fixture'),
        async () => {
            await reactive.fill('5');
            await signal.fill('6');
        },
    );
    await expect(signal).toBeFocused();
    await expect(signal).toHaveValue('6');
    await expect(reactive).toHaveValue('5');
    await expect(page.locator('#number-reactive-value')).toHaveText('5');
    await expect(page.locator('#number-signal-value')).toHaveText('6');
});

test('a combobox keeps the search entered before the options become interactive', async ({
    page,
}) => {
    const editor = page.locator('#early-fields ui-combobox-input input');
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        await editor.fill('East');
    });
    await expect(editor).toHaveValue('East');
    await expect(editor).toBeFocused();
});

/**
 * Exercise the native fallbacks used in installations without optional editor adapters.
 * The projected chips field and questionnaire share no state with the booking form.
 */
test('native date, time, choice and questionnaire drafts reach their owners after replay', async ({
    page,
}) => {
    const tags = page.getByLabel('Filter tags');
    const start = page.getByLabel('Start time', { exact: true });
    const end = page.getByLabel('End time', { exact: true });
    const notes = page.getByLabel('Extra comments');
    const topic = page.locator('input[name=topic][value=code]');
    const checkIn = page.getByLabel('Stay From');
    const checkOut = page.getByLabel('Stay To');
    const region = page.locator('input[name=region][value=south]');
    const venue = page.locator('select[name=venue]');
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        await start.fill('09:07');
        await end.fill('12:31');
        await notes.fill('New topic');
        await topic.press('Space');
        await expect(topic).toBeChecked();
        await expect(notes).toHaveValue('New topic');
        await checkIn.fill('2026-05-02');
        await checkOut.fill('2026-05-05');
        await region.press('Space');
        await expect(region).toBeChecked();
        await venue.selectOption('hall');
        await tags.fill('After');
    });
    await expect.soft(start).toHaveValue('09:07', { timeout: 1200 });
    await expect.soft(end).toHaveValue('12:31', { timeout: 1200 });
    await expect.soft(notes).toHaveValue('New topic', { timeout: 1200 });
    await expect.soft(topic).toBeChecked({ timeout: 1200 });
    await expect.soft(checkIn).toHaveValue('2026-05-02', { timeout: 1200 });
    await expect.soft(checkOut).toHaveValue('2026-05-05', { timeout: 1200 });
    await expect.soft(region).toBeChecked({ timeout: 1200 });
    await expect.soft(venue).toHaveValue('hall', { timeout: 1200 });
    await expect.soft(tags).toHaveValue('After', { timeout: 1200 });
    await expect(page.locator('#times')).toHaveText('09:07 – 12:31');
    await expect(page.locator('#comment')).toHaveText('New topic');
    await expect(page.locator('#topic')).toHaveText('code');
    await expect(page.locator('#stay')).toHaveText('2026-05-02/2026-05-05');
    await expect(page.locator('#region')).toHaveText('south');
    await expect(page.locator('#venue')).toHaveText('hall');
    await expect(page.locator('#tag-search')).toHaveText('After');
});

test('a partially typed color keeps its caret and accepts a complete value after hydration', async ({
    page,
}) => {
    const hex = page.locator('[data-slot=color-picker-hex]');
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        await hex.fill('#188c');
    });
    await expect(hex).toBeFocused();
    await expect(hex).toHaveValue('#188c');
    await hex.pressSequentially('d0cc');
    await hex.press('Enter');
    await expect(page.locator('#label-color')).toHaveText('#188cd0cc');
});

test('a color picker keeps early opacity and format changes', async ({ page }) => {
    const alpha = page.locator('[data-slot=color-picker-alpha]');
    const format = page.locator('[data-slot=color-picker-format]');
    await editBeforeBootstrap(
        page,
        '/early-input',
        page.locator('#early-fields'),
        async () => {
            await alpha.press('ArrowLeft');
            await expect(alpha).toHaveValue('99');
            await format.selectOption('rgb');
        },
        '[data-slot=color-picker-hex]',
    );
    await expect(alpha).toHaveValue('99');
    await expect(format).toHaveValue('rgb');
    // Alpha remains editable alongside the three RGB channels.
    await expect(page.locator('#early-choices ui-color-picker input[type=number]')).toHaveCount(4);
});

test('dynamic text, multiline drafts, dates and multi-selects retain early edits together', async ({
    page,
}) => {
    const arrival = page.locator('input[name=arrival]');
    const name = page.locator('input[name=guest]');
    const purpose = page.locator('textarea[name=purpose]');
    const updates = page.locator('input[name=updates]');
    const extras = page.locator('select[name=extras]');
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        await arrival.fill('2026-09-12');
        await updates.press('Space');
        await extras.selectOption(['food', 'bus']);
        await name.fill('Taylor');
        await purpose.fill('Book a room\nCheck in early');
    });
    await expect.soft(arrival).toHaveValue('2026-09-12', { timeout: 1200 });
    await expect.soft(name).toHaveValue('Taylor', { timeout: 1200 });
    await expect.soft(purpose).toHaveValue('Book a room\nCheck in early', { timeout: 1200 });
    await expect.soft(updates).toBeChecked({ timeout: 1200 });
    await expect.soft(extras).toHaveValues(['food', 'bus'], { timeout: 1200 });
    await expect(page.locator('#guest-summary')).toHaveText(
        '2026-09-12 | Taylor | Book a room Check in early | true | ["food","bus"]',
    );
});

test('changing opacity before hydration updates the selected color', async ({ page }) => {
    const alpha = page.locator('[data-slot=color-picker-alpha]');
    await editBeforeBootstrap(page, '/early-input', page.locator('#early-fields'), async () => {
        await alpha.press('ArrowLeft');
        await expect(alpha).toHaveValue('99');
    });
    await expect(alpha).toHaveValue('99');
    await expect(page.locator('#label-color')).toHaveText('#2255aafc');
});
