import { expect, test } from '@playwright/test';
import { openBeforeHydration } from './hydration';

/**
 * A developer can choose a client while the configuration examples are still static.
 * The final click must reveal that client's instructions and leave keyboard navigation usable.
 */
test('MCP keeps the last client chosen before hydration', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/docs/mcp');
    const cursor = page.getByRole('tab', { name: 'Cursor', exact: true });
    const codex = page.getByRole('tab', { name: 'Codex', exact: true });
    try {
        await page.getByRole('tab', { name: 'VS Code', exact: true }).click();
        await cursor.click();
        await expect(codex).toHaveAttribute('aria-selected', 'true');
    } finally {
        resume();
    }
    await page.waitForLoadState('load');
    await expect(page.locator('iex-root[ngh]')).toHaveCount(0);
    await expect(cursor).toHaveAttribute('aria-selected', 'true');
    await expect(cursor).toHaveAttribute('tabindex', '0');
    await expect(page.getByRole('tabpanel', { name: 'Cursor' })).toContainText('.cursor/mcp.json');
    await cursor.press('Home');
    await expect(codex).toBeFocused();
    await expect(codex).toHaveAttribute('aria-selected', 'true');
});

/**
 * Exercise native activation instead of changing element properties. Verify both the
 * current control and the public state displayed by its owner after Angular replays it.
 */
test('home keeps the selected plan, notification preference and chart day', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/');
    const choice = page.getByRole('radio', { name: 'Second option', exact: true });
    const notifications = page.getByLabel('Example switch', { exact: true });
    const activity = page.getByRole('slider', { name: 'Activity by day' });
    try {
        await choice.press('Space');
        await notifications.press('Space');
        await activity.press('ArrowLeft');
        await expect(choice).toBeChecked();
        await expect(notifications).not.toBeChecked();
        await expect(activity).toHaveValue('5');
    } finally {
        resume();
    }
    await page.waitForLoadState('load');
    await expect(page.locator('iex-root[ngh]')).toHaveCount(0);
    await expect(activity).toBeFocused();
    await expect(activity).toHaveValue('5');
    await expect(activity).toHaveAttribute('aria-valuetext', /Saturday/);
    await expect(choice).toBeChecked();
    await expect(choice.locator('..')).toHaveAttribute('data-checked', '');
    await expect(notifications).not.toBeChecked();
    await expect(notifications).toHaveAttribute('aria-checked', 'false');
    await notifications.press('Space');
    await expect(notifications).toHaveAttribute('aria-checked', 'true');
});

/**
 * Make opposing edits before hydration. Checking an empty box and unchecking a selected
 * box must each update the completion count once and leave the access group independent.
 */
test('Create applies each early checklist edit and access choice once', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/create');
    const completed = page.getByLabel('Plan milestones', { exact: true });
    const pending = page.getByLabel('Review content', { exact: true });
    const team = page.getByRole('radio', { name: 'Workspace', exact: true });
    try {
        await completed.press('Space');
        await pending.press('Space');
        await team.press('Space');
        await expect(completed).not.toBeChecked();
        await expect(pending).toBeChecked();
        await expect(team).toBeChecked();
    } finally {
        resume();
    }
    await page.waitForLoadState('load');
    await expect(page.locator('iex-root[ngh]')).toHaveCount(0);
    await expect(page.getByLabel('Current access')).toHaveText('Members');
    await expect(team).toBeChecked();
    await expect(completed).not.toBeChecked();
    await expect(pending).toBeChecked();
    await expect(page.getByText('2 of 4 complete', { exact: true })).toBeVisible();
    await completed.press('Space');
    await expect(page.getByText('3 of 4 complete', { exact: true })).toBeVisible();
});

/**
 * Both filters share a query but own separate status messages. Check the server
 * response before letting Angular restore an early search with no matches.
 */
test('Command preserves custom empty messages across hydration and recovery', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/docs/ui-sdk');
    const input = page.locator('[data-sdk-fuzzy] input').first();
    const messages = page.locator(
        '[data-sdk-native] ui-command-empty, [data-sdk-fuzzy] ui-command-empty',
    );
    const expected = ['No matching commands', 'No matching commands'];
    try {
        await messages.nth(1).waitFor({ state: 'attached' });
        expect(await messages.allTextContents()).toEqual(expected);
        await input.fill('zzzz-unmatched');
    } finally {
        resume();
    }

    await expect(page.locator('[data-sdk-hydrated]')).toHaveAttribute('data-sdk-hydrated', 'true');
    await expect(input).toBeFocused();
    await expect(messages).toHaveText(expected);
    await expect(messages.first()).toBeVisible();
    await expect(messages.last()).toBeVisible();
    await input.clear();
    await expect(messages.first()).toBeHidden();
    await expect(messages.last()).toBeHidden();
    await expect(input).toBeFocused();
});

/**
 * Verify the SDK page reads the final Angular controls, including a reactive text field.
 * Typing and toggling a preference must leave Apply pending until explicit activation.
 */
test('SDK demos hydrate command, city and workspace drafts without applying them', async ({
    page,
}) => {
    const resume = await openBeforeHydration(page, '/docs/ui-sdk');
    const command = page.locator('[data-sdk-fuzzy] input').first();
    const city = page.getByRole('combobox', { name: 'City' });
    const project = page.getByLabel('Workspace name');
    const updates = page.getByLabel('Email updates');
    try {
        await command.fill('se');
        await city.fill('Ber');
        await updates.press('Space');
        await project.fill('Atlas');
        await expect(updates).toBeChecked();
    } finally {
        resume();
    }
    await expect(page.locator('[data-sdk-hydrated]')).toHaveAttribute('data-sdk-hydrated', 'true');
    await expect(project).toBeFocused();
    await expect(project).toHaveValue('Atlas');
    await expect(command).toHaveValue('se');
    await expect(city).toHaveValue('Ber');
    await expect(updates).toBeChecked();
    await expect(page.locator('[data-sdk-model]')).toContainText('Atlas | true');
    await expect(page.locator('[data-sdk-dirty]')).toHaveText('true | false');
    await expect(page.locator('[data-sdk-applied]')).toHaveText('0');
    await page.locator('[data-sdk-apply]').click();
    await expect(page.locator('[data-sdk-applied]')).toHaveText('1');
});

/**
 * Check the accessible point as well as the native range. The chart must use the
 * visitor's last selection when drawing the tooltip and handling the next key.
 */
test('Create preserves a chart position chosen while the client bundle loads', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/create');
    const cursor = page.getByRole('slider', { name: 'Visits · Last 7 days' });
    let original: string | null;
    try {
        await expect(cursor).toHaveValue('6');
        original = await cursor.getAttribute('aria-valuetext');
        await cursor.press('ArrowLeft');
        await expect(cursor).toHaveValue('5');
    } finally {
        resume();
    }
    await page.waitForLoadState('load');
    await expect(page.locator('iex-root[ngh]')).toHaveCount(0);
    await expect(cursor).toBeFocused();
    await expect(cursor).toHaveValue('5');
    expect(original).toBeTruthy();
    await expect(cursor).not.toHaveAttribute('aria-valuetext', original ?? '');
    await cursor.press('ArrowRight');
    await expect(cursor).toHaveValue('6');
    await expect(cursor).toHaveAttribute('aria-valuetext', original ?? '');
});

/**
 * The profile editor uses a native disclosure. A visitor can open it, change motion and
 * start naming a revision before Angular is ready. The exported profile must agree with
 * the checkbox, including when the user changes their mind after hydration.
 */
test('Theme Builder preserves early motion settings and the revision name', async ({ page }) => {
    const resume = await openBeforeHydration(page, '/docs/theme-builder');
    const summary = page.locator('summary').filter({ hasText: 'Design profile' });
    const motion = page.getByLabel('Reduce motion', { exact: true });
    const revision = page.getByLabel('Revision name');
    try {
        await summary.click();
        await motion.press('Space');
        await expect(motion).toBeChecked();
        await revision.fill('Quiet workspace');
    } finally {
        resume();
    }
    await expect(summary).toContainText('1 change');
    await expect(motion).toBeChecked();
    await expect(revision).toHaveValue('Quiet workspace');
    await expect(revision).toBeFocused();
    await motion.press('Space');
    await expect(summary).toContainText('0 changes');
    await expect(motion).not.toBeChecked();
});
