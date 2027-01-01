import { expect, test } from '@playwright/test';

/**
 * Checks native keyboard activation and bubbling from the icon inside a single button.
 */
test('Toggle changes once per click, Enter and Space', async ({ page }) => {
    await page.goto('/components/toggle#examples');
    const button = page.getByRole('button', { name: 'Outlined bold', exact: true });
    await expect(button).toHaveAttribute('type', 'button');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await button.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await button.press('Space');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(button).toBeFocused();
});

/**
 * A press during the opening delay cancels the pending hover. Leaving and focusing
 * the trigger again should still open a single keyboard-accessible description.
 */
test('Tooltip stays closed after a press and reopens from the keyboard', async ({
    page,
    browserName,
}) => {
    await page.goto('/components/tooltip#examples');
    const trigger = page.getByRole('button', { name: 'Add to library', exact: true });
    const popup = page.locator('[data-ui-tooltip-overlay][data-open]');
    await trigger.hover();
    await trigger.click();
    await expect(popup).toHaveCount(0);
    await page.mouse.move(0, 0);
    // macOS WebKit includes buttons in the tab order when Option is held.
    const option = browserName === 'webkit' && process.platform === 'darwin';
    const previous = page.getByRole('button', { name: 'Dark Tooltip theme', exact: true });
    await previous.press(option ? 'Alt+Tab' : 'Tab');
    await expect(trigger).toBeFocused();
    await expect(popup).toHaveText('Add to library');
    await trigger.press('Escape');
    await expect(popup).toHaveCount(0);
    await expect(trigger).toBeFocused();
});

/**
 * The floating button leaves the tab order at the end of the feed. Focus belongs
 * to the viewport so the next keyboard scroll continues in the conversation.
 */
test('Message Scroller jumps to the latest message and restores focus', async ({ page }) => {
    await page.goto('/components/message-scroller#examples');
    const feed = page.locator('[data-example="message-scroller-live"]');
    const viewport = feed.locator('ui-message-scroller-viewport');
    const button = feed.locator('button[data-slot="message-scroller-button"]');
    await expect(viewport).toBeVisible();
    await page.getByText('Settings and scroll behavior', { exact: true }).click();
    await page.getByRole('button', { name: 'Load history', exact: true }).click();
    await expect(viewport).toHaveAttribute('data-scrollable', /start/);
    await viewport.press('Home');
    // A floating action can appear halfway through an interrupted native scroll.
    // Home must finish even as offscreen message heights become known.
    await expect.poll(() => viewport.evaluate((node) => node.scrollTop)).toBeLessThan(1);
    await expect(button).toHaveAttribute('data-active', 'true');
    await button.press('Enter');
    await expect(viewport).toBeFocused();
    await expect(button).toHaveAttribute('tabindex', '-1');
    await expect
        .poll(() =>
            viewport.evaluate(
                (element) => element.scrollHeight - element.clientHeight - element.scrollTop,
            ),
        )
        .toBeLessThan(2);
});
