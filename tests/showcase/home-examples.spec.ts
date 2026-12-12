import { expect, test, type Locator, type Page } from '@playwright/test';

/**
 * Opens the home page examples with their related settings.
 *
 * @param page Browser tab showing the showcase.
 * @returns Examples region with its heading and catalog links.
 */
async function examples(page: Page): Promise<Locator> {
    await page.goto('/');
    await page.getByRole('heading', { name: 'More live examples' }).scrollIntoViewIfNeeded();
    const region = page.getByRole('region', { name: 'More live examples' });
    await expect(region.getByRole('heading', { name: 'New conversation' })).toBeVisible();
    return region;
}

/**
 * Sending disables the button, so focus must return to the field. IME composition must not add a
 * message before the user presses Enter to send.
 */
test('the home page sends messages from one input group and returns focus to the field', async ({ page }) => {
    const region = await examples(page);
    const input = region.getByRole('textbox', { name: 'Write a message' });
    const send = region.getByRole('button', { name: 'Send message' });
    const log = region.getByRole('log', { name: 'Demo conversation' });
    await expect(log).toHaveText('How does the new preview look?');
    await expect(send).toBeDisabled();
    await expect(input).toHaveAttribute('maxlength', '1000');
    await input.fill('   ');
    await expect(send).toBeDisabled();
    await input.fill('  Looks great!  ');
    await send.click();
    await expect(log.getByText('Looks great!', { exact: true })).toBeVisible();
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    await expect(send).toBeDisabled();

    const group = region.getByRole('group', { name: 'Message composer' });
    await expect(group.getByRole('textbox')).toBeFocused();
    await expect(group.getByRole('button', { name: 'Send message' })).toBeDisabled();
    await input.fill('ありがとう');
    await input.dispatchEvent('keydown', { key: 'Enter', isComposing: true });
    await expect(log).not.toContainText('ありがとう');
    await expect(input).toHaveValue('ありがとう');
    await input.press('Enter');
    await expect(log.getByText('ありがとう', { exact: true })).toHaveCount(1);
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
});

/**
 * A native Enter can submit while the IME is still selecting a candidate. A synthetic keydown
 * misses this case. The next Enter should send the committed text.
 */
test('Chromium preserves the chat draft when Enter commits IME input', async ({
    page,
    context,
    browserName,
}) => {
    test.skip(browserName !== 'chromium', 'Native composition requires Chromium CDP.');
    const region = await examples(page);
    const input = region.getByRole('textbox', { name: 'Write a message' });
    const send = region.getByRole('button', { name: 'Send message' });
    const log = region.getByRole('log', { name: 'Demo conversation' });
    const draft = 'ありがとう';
    const confirmed = '有難う';
    const session = await context.newCDPSession(page);
    try {
        await input.focus();
        await session.send('Input.imeSetComposition', {
            text: draft,
            selectionStart: draft.length,
            selectionEnd: draft.length,
        });
        await expect(input).toHaveValue(draft);
        await expect(send).toBeEnabled();
        await page.keyboard.press('Enter');
        await expect(log).toHaveText('How does the new preview look?');
        await expect(input).toHaveValue(draft);
        await expect(input).toBeFocused();

        // Chromium commits composition started through CDP when the selected candidate is
        // inserted.
        await session.send('Input.insertText', { text: confirmed });
        await expect(input).toHaveValue(confirmed);
        await page.keyboard.press('Enter');
        await expect(log.getByText(confirmed, { exact: true })).toHaveCount(1);
        await expect(log).not.toContainText(draft);
        await expect(input).toHaveValue('');
        await expect(input).toBeFocused();
    } finally {
        await session.detach();
    }
});

/**
 * Rapid submissions test whether Enter works before the button re-enables, history stays bounded,
 * and the latest reply scrolls into view.
 */
test('home page chat limits history and shows the latest message', async ({ page }) => {
    const region = await examples(page);
    const input = region.getByRole('textbox', { name: 'Write a message' });
    const log = region.getByRole('log', { name: 'Demo conversation' });
    await input.evaluate(
        /**
         * Sends a sequence through standard input events without waiting for the button to render
         * between messages.
         *
         * @param field The message input.
         */
        (field) => {
            if (!(field instanceof HTMLInputElement)) {
                throw new Error('Chat field not found.');
            }
            for (let index = 1; index <= 31; index++) {
                field.value = 'Reply ' + index;
                field.dispatchEvent(new Event('input', { bubbles: true }));
                field.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
                );
            }
        },
    );
    await expect(input).toHaveValue('');
    const rows = log.getByRole('paragraph');
    await expect(rows).toHaveCount(30);
    await expect(rows.first()).toHaveText('Reply 2');
    await expect(rows.last()).toHaveText('Reply 31');
    await log.scrollIntoViewIfNeeded();
    await expect(rows.last()).toBeInViewport({ ratio: 0.95 });
});

/**
 * Checks two-way notification updates between independent examples, including keyboard navigation
 * of tabs and switches.
 */
test('the home page synchronizes notifications between the Settings tab and Controls', async ({ page }) => {
    const region = await examples(page);
    const account = region.getByRole('tab', { name: 'Account' });
    const settings = region.getByRole('tab', { name: 'Settings' });
    await expect(region.getByText('Anna Demina')).toBeVisible();
    await account.press('ArrowRight');
    await expect(settings).toBeFocused();
    await settings.press('Enter');
    await expect(settings).toHaveAttribute('aria-selected', 'true');
    const local = region.getByRole('switch', { name: 'Project notifications' });
    await expect(local).toBeChecked();
    await local.press('Space');
    await expect(region.getByText('Notifications disabled')).toBeVisible();
    const controls = page
        .locator('iex-home-controls')
        .getByRole('switch', { name: /notifications/i });
    await expect(controls).not.toBeChecked();
    await controls.press('Space');
    await expect(local).toBeChecked();
    await expect(region.getByText('Notifications enabled')).toBeVisible();
    await settings.press('ArrowLeft');
    await expect(account).toBeFocused();
    await account.press('Enter');
    await expect(region.getByRole('link', { name: 'Profile', exact: true })).toHaveAttribute(
        'href',
        '/components/avatar',
    );
});

/**
 * Checks card and heading alignment across widths. The last card spans both columns on tablets.
 */
test('the home page aligns example cards and retains progress labels', async ({ page }) => {
    const region = await examples(page);
    const cards = region.locator('[data-slot="card"]');
    await expect(cards).toHaveCount(3);
    const gallery = page.getByRole('region', { name: 'Live component examples' });
    await expect(gallery.getByRole('progressbar', { name: 'Project setup' })).toHaveAttribute(
        'aria-valuenow',
        '72',
    );
    await expect(gallery.getByRole('progressbar', { name: 'Data validation' })).toHaveAttribute(
        'aria-valuenow',
        '64',
    );
    await expect(
        gallery.getByRole('progressbar', { name: 'Component catalog is ready' }),
    ).toHaveAttribute('aria-valuenow', '100');
    for (const width of [1280, 768, 320]) {
        await page.setViewportSize({ width, height: 900 });
        const [first, second, third] = await cards.evaluateAll(
            /**
             * Reads the grid after fonts load and the next frame recalculates viewport-dependent
             * page margins.
             *
             * @param elements Cards in their original document order.
             * @returns Card edges in CSS pixels.
             */
            async (elements) => {
                await document.fonts.ready;
                await new Promise(requestAnimationFrame);
                const bounds = [];
                for (const element of elements) {
                    const { left, right, top, bottom, width, height } =
                        element.getBoundingClientRect();
                    const heading = element.querySelector('h3')?.getBoundingClientRect();
                    if (!heading) {
                        throw new Error('An example card is missing its heading.');
                    }
                    const titleY = heading.top + heading.height / 2;
                    bounds.push({ left, right, top, bottom, width, height, titleY });
                }
                return bounds;
            },
        );
        if (width === 320) {
            expect(first.width).toBeGreaterThanOrEqual(288);
            expect(second.top).toBeGreaterThan(first.bottom);
            expect(third.top).toBeGreaterThan(second.bottom);
            expect(third.right).toBeLessThanOrEqual(width);
        } else {
            expect(first.height).toBeCloseTo(second.height, 0);
            expect(second.left - first.right).toBeCloseTo(20, 0);
            expect(first.titleY).toBeCloseTo(second.titleY, 0);
            if (width === 768) {
                expect(third.top).toBeGreaterThan(first.bottom);
                expect(third.left).toBeCloseTo(first.left, 0);
                expect(third.right).toBeCloseTo(second.right, 0);
            } else {
                expect(third.height).toBeCloseTo(first.height, 0);
                expect(third.top).toBeCloseTo(first.top, 0);
                expect(third.titleY).toBeCloseTo(first.titleY, 0);
            }
        }
    }
});
