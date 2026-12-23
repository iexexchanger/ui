import { expect, type Locator, type Page } from '@playwright/test';

/**
 * Locates a single editable field by its accessible name. A form or dialog locator keeps
 * duplicate labels in other parts of a page out of scope. Pass the "searchbox" role for search.
 */
export function formField(
    scope: Locator | Page,
    name: string,
    role: 'textbox' | 'searchbox' | 'spinbutton' | 'combobox' = 'textbox',
): Locator {
    return scope.getByRole(role, { name, exact: true });
}

/**
 * Finds a row by an exact accessible cell value inside one named table. Headers and the
 * structure inside the cell may change without breaking the selector.
 */
export function tableRecord(page: Page, tableName: string, cell: string): Locator {
    const table = page.getByRole('table', { name: tableName, exact: true });
    return table.getByRole('row').filter({
        has: page.getByRole('cell', { name: cell, exact: true }),
    });
}

/**
 * Opens one named overlay from its native trigger. Search from the page so content rendered
 * through a portal remains reachable. Reject ambiguous or inaccessible panels.
 */
export async function openPanel(
    page: Page,
    trigger: Locator,
    name: string,
    role: 'dialog' | 'alertdialog' | 'menu' | 'listbox' = 'dialog',
): Promise<Locator> {
    await trigger.click();
    const panel = page.getByRole(role, { name, exact: true });
    await panel.waitFor({ state: 'visible' });
    return panel;
}

/**
 * Dismisses the top panel by keyboard, preserving the real focus path. The caller can then
 * assert the intended focus destination for that specific interaction.
 */
export async function closePanel(page: Page, panel: Locator): Promise<void> {
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'hidden' });
}

/**
 * Selects one visible item through the actual portal and waits for it to close.
 *
 * @param page Page containing the overlay root.
 * @param trigger The labeled combobox in the example.
 * @param label Exact accessible name of the requested option.
 */
export async function chooseOption(page: Page, trigger: Locator, label: string): Promise<void> {
    await trigger.click();
    const list = page.locator('[data-slot="select-list"][role="listbox"]');
    await list.getByRole('option', { name: label, exact: true }).click();
    await expect(list).toBeHidden();
    await expect(trigger).toHaveText(label);
}
