import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';

import { assertFixtureBuild } from './fixture';

/**
 * Compare the painted edges of the panel and its controls after any transitions finish.
 * A detached element cannot establish that the actions stayed inside the panel.
 *
 * @param part Visible dialog element or control.
 * @returns Its top and bottom edges in viewport CSS pixels.
 */
async function verticalEdges(part: Locator): Promise<{ top: number; bottom: number }> {
    const box = await part.boundingBox();
    if (!box) {
        throw new Error('Expected a visible dialog element.');
    }
    return { top: box.y, bottom: box.y + box.height };
}

/**
 * A narrow dialog can appear on a wide screen. Exercise the same real form with both
 * breakpoint layouts and ensure the label wraps without covering the secondary action.
 */
for (const width of [320, 1280]) {
    test(`Dialog fits long actions in a narrow form at ${width}px`, async ({
        page,
    }): Promise<void> => {
        await page.setViewportSize({ width, height: 640 });
        await page.goto('/dialog-context');
        await assertFixtureBuild(page);
        const trigger = page.getByRole('button', { name: 'Open compact form' });
        await trigger.press('Enter');
        const panel = page.getByRole('dialog', { name: 'Delivery preferences' });
        await expect(panel).toHaveAttribute('data-state', 'open');
        await expect(panel).toHaveCSS('transform', 'none');
        const footer = panel.locator('ui-dialog-footer');
        const save = footer.getByRole('button', { name: /Save and continue/ });
        const cancel = footer.getByRole('button', { name: 'Cancel' });
        for (const part of [panel, footer, save]) {
            expect(
                await part.evaluate((element) => element.scrollWidth - element.clientWidth),
            ).toBe(0);
        }
        expect(await save.evaluate((element) => element.scrollHeight - element.clientHeight)).toBe(
            0,
        );
        expect((await verticalEdges(save)).bottom).toBeLessThan((await verticalEdges(cancel)).top);
        await save.click();
        await expect(trigger).toBeFocused();
    });
}

/**
 * Angular inserts the service component's host between the panel and the scrollable part.
 * Both sticky controls must stay reachable while only the inner content scrolls.
 */
test('Dialog constrains scrolling through a service component host', async ({
    page,
}): Promise<void> => {
    await page.goto('/dialog-context');
    await assertFixtureBuild(page);
    const trigger = page.getByRole('button', { name: 'Review sections' });
    await trigger.press('Enter');
    const panel = page.getByRole('dialog', { name: 'Review sections' });
    await expect(panel).toHaveAttribute('data-state', 'open');
    await expect(panel).toHaveCSS('transform', 'none');
    const region = panel.getByRole('region', { name: 'Sections' });
    const heading = panel.getByRole('heading', { name: 'Review sections' });
    const footer = panel.locator('ui-dialog-footer');
    const titleStart = await verticalEdges(heading);
    const barStart = await verticalEdges(footer);
    expect(barStart.bottom).toBeCloseTo((await verticalEdges(panel)).bottom, 2);
    expect(
        await region.evaluate((element) => element.scrollHeight - element.clientHeight),
    ).toBeGreaterThan(0);
    const last = panel.getByText('Section 32', { exact: true });
    await region.press('End');
    await expect(last).toBeInViewport({ ratio: 1 });
    await expect
        .poll(async () => (await verticalEdges(last)).bottom)
        .toBeLessThanOrEqual(barStart.top);
    expect(await verticalEdges(heading)).toEqual(titleStart);
    expect(await verticalEdges(footer)).toEqual(barStart);
    await footer.getByRole('button').click();
    await expect(trigger).toBeFocused();
});
