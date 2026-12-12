import { expect, test, type Locator } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Reads rendered colors and active transitions for an element and its pseudo-element. Reading
 * computed styles forces the browser to apply CSS changes without a timer.
 *
 * @param probe An element with a controlled color and a long CSS transition.
 * @returns CSS state after the theme change.
 */
async function readTransitionState(probe: Locator): Promise<{
    readonly background: string;
    readonly pseudoBackground: string;
    readonly activeAnimations: number;
}> {
    return probe.evaluate((element) => ({
        background: getComputedStyle(element).backgroundColor,
        pseudoBackground: getComputedStyle(element, '::before').backgroundColor,
        activeAnimations: element
            .getAnimations({ subtree: true })
            .filter((animation) => animation.playState === 'running').length,
    }));
}

test('ThemeService suppresses transitions in both directions and restores normal CSS transitions', async ({
    page,
}) => {
    await page.goto('/theme-transitions');
    await assertFixtureBuild(page);
    await expect(page.locator('[data-theme-portals-ready]')).toHaveAttribute(
        'data-theme-portals-ready',
        'true',
    );
    const probe = page.locator('[data-theme-transition-probe="inline"]');
    await expect(page.locator('[data-theme-state]')).toHaveText('light');
    for (const name of ['inline', 'portal', 'nested-portal']) {
        expect(
            await readTransitionState(page.locator(`[data-theme-transition-probe="${name}"]`)),
        ).toEqual({
            background: 'rgb(240, 244, 248)',
            pseudoBackground: 'rgb(240, 244, 248)',
            activeAnimations: 0,
        });
    }

    await page.getByRole('button', { name: 'Тёмная тема', exact: true }).click();
    await expect(page.locator('[data-theme-state]')).toHaveText('dark');
    for (const name of ['inline', 'portal', 'nested-portal']) {
        expect(
            await readTransitionState(page.locator(`[data-theme-transition-probe="${name}"]`)),
        ).toEqual({
            background: 'rgb(12, 24, 36)',
            pseudoBackground: 'rgb(12, 24, 36)',
            activeAnimations: 0,
        });
    }

    await page.getByRole('button', { name: 'Светлая тема', exact: true }).click();
    await expect(page.locator('[data-theme-state]')).toHaveText('light');
    for (const name of ['inline', 'portal', 'nested-portal']) {
        expect(
            await readTransitionState(page.locator(`[data-theme-transition-probe="${name}"]`)),
        ).toEqual({
            background: 'rgb(240, 244, 248)',
            pseudoBackground: 'rgb(240, 244, 248)',
            activeAnimations: 0,
        });
    }

    await page.getByRole('button', { name: 'Обычный переход', exact: true }).click();
    await expect(probe).toHaveClass(/theme-transition-probe--accent/);
    const ordinaryTransition = await readTransitionState(probe);
    expect(ordinaryTransition.activeAnimations).toBe(1);
    expect(ordinaryTransition.background).not.toBe('rgb(64, 128, 192)');
});

test('ThemeService preserves CSS transitions when suppression is disabled', async ({ page }) => {
    await page.goto('/theme-transitions?disable=false');
    await assertFixtureBuild(page);
    await expect(page.locator('[data-theme-portals-ready]')).toHaveAttribute(
        'data-theme-portals-ready',
        'true',
    );
    const probe = page.locator('[data-theme-transition-probe="inline"]');
    await expect(page.locator('[data-theme-state]')).toHaveText('light');
    expect((await readTransitionState(probe)).background).toBe('rgb(240, 244, 248)');

    await page.getByRole('button', { name: 'Тёмная тема', exact: true }).click();
    await expect(page.locator('[data-theme-state]')).toHaveText('dark');
    for (const name of ['inline', 'portal', 'nested-portal']) {
        const transition = await readTransitionState(
            page.locator(`[data-theme-transition-probe="${name}"]`),
        );
        expect(transition.activeAnimations).toBe(2);
        expect(transition.background).not.toBe('rgb(12, 24, 36)');
        expect(transition.pseudoBackground).not.toBe('rgb(12, 24, 36)');
    }
});
