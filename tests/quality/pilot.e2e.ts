import { execFileSync } from 'node:child_process';
import { expect, test, type Locator, type Page, type TestInfo } from '@playwright/test';
import { formField } from '../helpers/ui-actions';

/**
 * Mark an uncommitted workspace explicitly so local screenshots cannot be mistaken for
 * evidence from a clean build. Archive builds can supply the exact artifact ID instead.
 */
function buildRevision(): string {
    const override = process.env['QUALITY_REVISION'];
    if (override) return override;
    const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
    const changes = execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' });
    return changes ? commit + '-dirty' : commit;
}

const revision = buildRevision();
const compare = process.env['QUALITY_COMPARE'] === '1';
const sizes = { desktop: 1440, column: 1440, phone: 320 } as const;

/**
 * Waits for the actual app font and disables animation through the browser. The fixed wall
 * clock leaves timers and requestAnimationFrame available for Angular and positioning code.
 */
async function openWorkspace(
    page: Page,
    layout: keyof typeof sizes,
    palette: string,
    dir: string,
): Promise<Locator> {
    await page.clock.setFixedTime(new Date('2026-06-17T12:00:00Z'));
    await page.setViewportSize({ width: sizes[layout], height: 980 });
    await page.goto('/design-showcase');
    const workspace = page.getByRole('region', { name: 'Workspace preview' });
    await expect(workspace).toBeVisible();
    if (palette === 'dark') {
        await page.getByRole('button', { name: 'Toggle theme', exact: true }).click();
    }
    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', palette);
    await html.evaluate((node, direction) => node.setAttribute('dir', direction), dir);
    if (layout === 'column') {
        await workspace.evaluate((node) => {
            node.style.maxInlineSize = '340px';
        });
    }
    const fontReady = await page.evaluate(async () => {
        const faces = await document.fonts.load('400 14px Geist', 'Workspace');
        await document.fonts.ready;
        return faces.length > 0 && faces.every((face) => face.status === 'loaded');
    });
    expect(fontReady, 'The local Geist font must be available').toBe(true);
    return workspace;
}

/**
 * Saves a reviewable image on every run. In comparison mode Playwright also produces actual,
 * expected and diff images for a failed assertion. Never update local baselines implicitly.
 */
async function capture(target: Locator, name: string, info: TestInfo): Promise<void> {
    const options = { animations: 'disabled', caret: 'hide', scale: 'css' } as const;
    await info.attach(name, {
        body: await target.screenshot(options),
        contentType: 'image/png',
    });
    if (compare) {
        await expect(target).toHaveScreenshot(name + '.png', { ...options, maxDiffPixels: 0 });
    }
}

for (const layout of ['desktop', 'column', 'phone'] as const) {
    for (const palette of ['light', 'dark']) {
        for (const dir of ['ltr', 'rtl']) {
            for (const brand of ['iEX UI', 'Custom']) {
                for (const task of ['Operator', 'Touch']) {
                    const id = [layout, palette, dir, brand.replace(' ', '-'), task].join('-');
                    test(id, async ({ page }, info) => {
                        info.annotations.push({
                            type: 'source',
                            description: 'apps/app/src/app/demo/design-showcase.component.ts',
                        });
                        const workspace = await openWorkspace(page, layout, palette, dir);
                        await page.getByRole('button', { name: brand, exact: true }).click();
                        await page
                            .getByRole('button', { name: new RegExp('^' + task + '$', 'i') })
                            .click();
                        await expect(workspace).toHaveAttribute('data-ui-task', task.toLowerCase());
                        await expect(workspace).toHaveAttribute(
                            'data-brand',
                            brand === 'iEX UI' ? 'iex' : 'custom',
                        );
                        const filters = workspace.getByRole('group', { name: 'Record filters' });
                        const form = workspace.getByRole('form', { name: 'Customer details' });
                        const selected = workspace.getByRole('button', {
                            name: 'Select INV-1043',
                            exact: true,
                        });
                        const name = formField(form, 'Display name');
                        await selected.click();
                        await expect(selected).toHaveAttribute('aria-pressed', 'true');
                        await name.fill('Sasha Lee');
                        const active =
                            task === 'Touch'
                                ? name
                                : formField(filters, 'Find a record', 'searchbox');
                        await active.focus();
                        await expect(active).toBeFocused();
                        await expect(name).toHaveValue('Sasha Lee');
                        await info.attach('Selection and focus', {
                            body: JSON.stringify(
                                {
                                    revision,
                                    layout,
                                    palette,
                                    dir,
                                    brand,
                                    task,
                                    selected:
                                        (await selected.getAttribute('aria-label')) ??
                                        (await selected.innerText()),
                                    value: await name.inputValue(),
                                    focus: await active.evaluate((node) => {
                                        if (!(node instanceof HTMLInputElement))
                                            throw new Error('Expected an input');
                                        return (
                                            node.getAttribute('aria-label') ??
                                            node.labels?.[0]?.textContent?.trim()
                                        );
                                    }),
                                },
                                null,
                                2,
                            ),
                            contentType: 'application/json',
                        });
                        expect(
                            await workspace.evaluate((node) => node.scrollWidth - node.clientWidth),
                        ).toBeLessThanOrEqual(1);
                        const lines = await workspace
                            .getByText('USD', { exact: true })
                            .evaluateAll((units) =>
                                units.map((unit) => {
                                    const range = unit.ownerDocument.createRange();
                                    range.selectNodeContents(unit);
                                    return range.getClientRects().length;
                                }),
                            );
                        expect(lines, 'Keep each currency abbreviation on one line').toEqual([
                            1, 1, 1, 1,
                        ]);
                        // Locator screenshots scroll tall elements to the viewport origin. Keep the
                        // surrounding site header in normal flow for the capture so it cannot cover
                        // the brand. All focus and geometry checks above use the original sticky shell.
                        if (layout !== 'desktop') {
                            await page.addStyleTag({
                                content: 'iex-root > .site-header { position: static; }',
                            });
                        }
                        await capture(workspace, id, info);
                        if (layout === 'desktop' && brand === 'iEX UI' && dir === 'ltr') {
                            await capture(filters, id + '-toolbar', info);
                            await capture(form, id + '-form', info);
                        }
                    });
                }
            }
        }
    }
}
