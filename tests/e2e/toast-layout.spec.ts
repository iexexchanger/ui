import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Compare rendered rectangles because counting DOM stacks cannot establish whether they overlap.
 * Exclude outgoing animation copies from the active layout.
 */
async function expectNoToastOverlap(page: Page): Promise<void> {
    await expect
        .poll(() =>
            page.locator('[data-ui-toast-item]:not(.ui-toast-leave)').evaluateAll((cards) => {
                const collisions: string[] = [];
                for (let first = 0; first < cards.length; first++) {
                    const firstRect = cards[first]!.getBoundingClientRect();
                    for (let second = first + 1; second < cards.length; second++) {
                        const secondRect = cards[second]!.getBoundingClientRect();
                        const overlapX =
                            Math.min(firstRect.right, secondRect.right) -
                            Math.max(firstRect.left, secondRect.left);
                        const overlapY =
                            Math.min(firstRect.bottom, secondRect.bottom) -
                            Math.max(firstRect.top, secondRect.top);
                        if (overlapX > 1 && overlapY > 1) collisions.push(`${first}/${second}`);
                    }
                }
                return collisions;
            }),
        )
        .toEqual([]);
}

test('Toast merges only the conflicting tablet row and preserves source positions', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto('/toast-layout');
    await assertFixtureBuild(page);
    await page.getByRole('button', { name: 'Показать верхний левый угол', exact: true }).click();
    await page.getByRole('button', { name: 'Показать нижнюю строку', exact: true }).click();
    await expect(
        page.locator('[data-position="bottom-center"] [data-ui-toast-item]:not(.ui-toast-leave)'),
    ).toHaveCount(3);
    await expect(
        page.locator('[data-position="top-left"] [data-ui-toast-item]:not(.ui-toast-leave)'),
    ).toHaveCount(1);
    await expect(
        page.locator('[data-position="bottom-left"] [data-ui-toast-item]:not(.ui-toast-leave)'),
    ).toHaveCount(0);
    await expect(page.getByRole('status', { name: 'Исходные позиции', exact: true })).toHaveText(
        'bottom-center, bottom-left, bottom-right, top-left',
    );
    await expectNoToastOverlap(page);
    const portal = page.locator('[data-ui-toaster-portal]');
    await expect(portal).toHaveAttribute('dir', 'rtl');
    await expect(portal).toHaveAttribute('lang', 'ar');
    await expect(portal).toHaveClass(/dark/);
});

test('Toast restores six separate desktop positions without overlap after resizing', async ({
    page,
}) => {
    await page.setViewportSize({ width: 1024, height: 900 });
    await page.goto('/toast-layout');
    await assertFixtureBuild(page);
    await page.getByRole('button', { name: 'Показать верхнюю строку', exact: true }).click();
    await page.getByRole('button', { name: 'Показать нижнюю строку', exact: true }).click();
    await expect(
        page.locator('[data-position="bottom-center"] [data-ui-toast-item]:not(.ui-toast-leave)'),
    ).toHaveCount(3);
    await expectNoToastOverlap(page);
    await page.setViewportSize({ width: 1280, height: 900 });
    for (const edge of ['top', 'bottom']) {
        for (const horizontal of ['left', 'center', 'right']) {
            await expect(
                page.locator(
                    `[data-position="${edge}-${horizontal}"] [data-ui-toast-item]:not(.ui-toast-leave)`,
                ),
            ).toHaveCount(1);
        }
    }
    await expectNoToastOverlap(page);
    await expect(page.getByRole('status', { name: 'Исходные позиции', exact: true })).toHaveText(
        'bottom-center, bottom-left, bottom-right, top-center, top-left, top-right',
    );
});
