import { expect, test } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

for (const settings of [
    { zoom: 1.25, theme: 'light', direction: 'ltr' },
    { zoom: 1.25, theme: 'dark', direction: 'rtl' },
    { zoom: 0.8, theme: 'light', direction: 'ltr' },
    { zoom: 1.5, theme: 'dark', direction: 'rtl' },
] as const) {
    test(`virtual Select preserves panel bounds and End navigation at zoom ${settings.zoom}, ${settings.theme}, ${settings.direction}`, async ({
        page,
    }) => {
        await page.setViewportSize({ width: 400, height: 844 });
        await page.goto('/select-virtual');
        await assertFixtureBuild(page);
        await expect(page.locator('#select-virtual-fixture')).toHaveAttribute(
            'data-hydrated',
            'ready',
        );
        await page.evaluate(({ zoom, theme, direction }) => {
            document.documentElement.style.fontSize = '17.3px';
            document.documentElement.style.zoom = String(zoom);
            document.documentElement.classList.toggle('dark', theme === 'dark');
            document.documentElement.classList.toggle('light', theme === 'light');
            document.documentElement.dir = direction;
        }, settings);
        const trigger = page.getByRole('combobox', { name: 'Виртуальный выбор', exact: true });
        await trigger.click();
        await page.mouse.move(0, 0);
        const list = page.getByRole('listbox');
        await expect(list).toBeFocused();
        await list.press('End');
        const last = list.getByRole('option', { name: 'Вариант 4999', exact: true });
        await expect(last).toHaveAttribute('data-highlighted', 'true');
        await expect
            .poll(() =>
                list.evaluate((viewport) => {
                    const panel = viewport.closest('[data-ui-select-overlay]');
                    const activeId = viewport.getAttribute('aria-activedescendant');
                    const active = activeId ? document.getElementById(activeId) : null;
                    if (!panel || !active) return false;
                    const bounds = panel.getBoundingClientRect();
                    const row = active.getBoundingClientRect();
                    const area = viewport.getBoundingClientRect();
                    const visual = window.visualViewport;
                    const left = visual?.offsetLeft ?? 0;
                    const top = visual?.offsetTop ?? 0;
                    const right = left + (visual?.width ?? window.innerWidth);
                    const bottom = top + (visual?.height ?? window.innerHeight);
                    const target = document.elementFromPoint(
                        row.left + row.width / 2,
                        row.top + row.height / 2,
                    );
                    return (
                        bounds.left >= left + 7 &&
                        bounds.right <= right - 7 &&
                        bounds.top >= top + 7 &&
                        bounds.bottom <= bottom - 7 &&
                        row.top >= area.top - 1 &&
                        row.bottom <= area.bottom + 1 &&
                        target !== null &&
                        active.contains(target)
                    );
                }),
            )
            .toBe(true);
        expect(await list.getByRole('option').count()).toBeLessThan(100);
        await expect(page.locator('.cdk-overlay-pane')).toHaveAttribute('dir', settings.direction);
        await list.press('Enter');
        await expect(page.getByTestId('virtual-value')).toHaveText('"4999"');
        await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    });
}
