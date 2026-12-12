import { expect, test } from '@playwright/test';

/**
 * Demo messages must stay in the editor. Check both send methods, empty input, and keyboard focus
 * for the next message.
 */
test('chat adds messages locally and clears the reply field', async ({ page }) => {
    await page.goto('/create');
    const chat = page.locator('iex-sample-chat');
    await expect(chat.getByRole('heading', { name: 'Team chat' })).toBeVisible();
    const input = chat.getByRole('textbox', { name: 'Chat message' });
    const send = chat.getByRole('button', { name: 'Send message' });
    const log = chat.getByRole('log', { name: 'Team messages' });
    const requests: string[] = [];
    page.on('request', (request) => {
        if (request.method() === 'POST') requests.push(request.url());
    });
    await input.fill('    ');
    await expect(send).toBeDisabled();
    await input.fill('  See you there.  ');
    await input.press('Enter');
    await expect(log.getByText('See you there.', { exact: true })).toBeVisible();
    await expect(input).toHaveValue('');
    await expect(input).toBeFocused();
    await input.fill('Bring the mockups.');
    await send.click();
    await expect(log.getByText('Bring the mockups.')).toBeInViewport();
    await expect(input).toBeFocused();
    await expect(send).toBeDisabled();
    expect(requests).toEqual([]);
    await page.reload();
    await expect(page.locator('iex-sample-chat').getByRole('log')).toBeVisible();
    await expect(log.getByText('Bring the mockups.')).toHaveCount(0);
});

/**
 * The selected time belongs to the adjacent calendar date. Users can revise a confirmed time.
 * Changing the day clears it. Check the visible focus indicator during keyboard selection.
 */
test('users can revise the meeting time and changing dates clears it', async ({ page }) => {
    await page.goto('/create');
    const schedule = page.locator('iex-sample-schedule');
    await expect(schedule.getByRole('heading', { name: 'Meeting time' })).toBeVisible();
    const confirm = schedule.getByRole('button', { name: 'Confirm time' });
    const slot = schedule.getByRole('button', { name: '10:30', exact: true });
    await expect(confirm).toBeDisabled();
    await slot.press('Space');
    await expect(slot).toHaveAttribute('aria-pressed', 'true');
    await expect(slot).toBeFocused();
    await expect
        .poll(() =>
            slot.evaluate((button) => {
                const style = getComputedStyle(button);
                return style.outlineStyle !== 'none' || style.boxShadow !== 'none';
            }),
        )
        .toBe(true);
    await confirm.press('Enter');
    await expect(schedule.getByRole('status')).toContainText('10:30');
    const edit = schedule.getByRole('button', { name: 'Edit time' });
    await expect(edit).toBeFocused();
    await edit.press('Enter');
    await expect(slot).toHaveAttribute('aria-pressed', 'true');
    await schedule.getByRole('button', { name: '14:00', exact: true }).click();
    await expect(slot).toHaveAttribute('aria-pressed', 'false');
    await confirm.click();
    await expect(schedule.getByRole('status')).toContainText('14:00');

    await page.locator('iex-workspace-samples ui-calendar [data-date="2026-06-18"]').click();
    await expect(schedule.locator('time')).toHaveAttribute('datetime', '2026-06-18');
    await expect(confirm).toBeDisabled();
    await expect(schedule.getByRole('button', { pressed: true })).toHaveCount(0);
});

/**
 * A long message must fit the narrow RTL grid without hiding controls. The latest reply stays in
 * the scrollable area.
 */
test('chat and scheduling fit a phone screen in dark mode and RTL', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 780 });
    await page.goto('/create?mode=dark&dir=rtl&font=geist-mono');
    const chat = page.locator('iex-sample-chat');
    const schedule = page.locator('iex-sample-schedule');
    await expect(chat.getByRole('log')).toBeVisible();
    await expect(chat.getByText('Is the design ready?')).toHaveCSS('direction', 'ltr');
    const input = chat.getByRole('textbox', { name: 'Chat message' });
    // The card starts below the fold. In WebKit and Firefox, fill may succeed offscreen while the
    // user still cannot see the conversation.
    await input.click();
    await expect(input).toBeInViewport();
    await input.fill('مرحباً'.repeat(24));
    await input.press('Enter');
    await input.fill('تم');
    await input.press('Enter');
    await expect(chat.getByText('تم', { exact: true })).toBeInViewport();
    for (const sample of [chat, schedule]) {
        await expect(sample).toHaveCSS('direction', 'rtl');
        expect(await sample.evaluate((node) => node.scrollWidth - node.clientWidth)).toBe(0);
    }
    await schedule.getByRole('button', { name: '14:00', exact: true }).click();
    await schedule.getByRole('button', { name: 'Confirm time' }).click();
    await expect(schedule.getByRole('status')).toContainText('14:00');
});
