import { expect, test, type Locator } from '@playwright/test';

type ControlBox = Pick<DOMRectReadOnly, 'x' | 'y' | 'width' | 'height'>;

/**
 * Measure two visible controls in DOM order within the same browser task. A web font can
 * reflow the preview above them between two independent Playwright layout requests.
 * The coordinates describe one frame even if the entire row subsequently moves.
 */
async function measureRow(before: Locator, after: Locator): Promise<ControlBox[]> {
    await expect(before).toBeVisible();
    await expect(after).toBeVisible();
    const boxes = await before.or(after).evaluateAll((elements): ControlBox[] =>
        elements.map((element): ControlBox => {
            const { x, y, width, height } = element.getBoundingClientRect();
            return { x, y, width, height };
        }),
    );
    expect(boxes).toHaveLength(2);
    return boxes;
}

/**
 * Supporting layers should have no background or shadow of their own. Check standalone and
 * embedded examples without constraining the styles of the components on display.
 */
test('Preview and Code use the page background in both themes', async ({ page }) => {
    for (const family of ['typography', 'button']) {
        await page.goto('/components/' + family);
        const frame = page.getByRole('region', { name: 'Interactive preview' });
        const preview = frame.getByRole('button', { name: 'Preview', exact: true });
        const toggle = page.getByRole('button', { name: 'Toggle theme', exact: true });
        for (const dark of [false, true]) {
            if ((await toggle.getAttribute('aria-pressed')) !== String(dark)) {
                await toggle.click();
            }
            await expect(toggle).toHaveAttribute('aria-pressed', String(dark));
            await preview.click();
            const sample = frame.locator('.component-live-preview, .doc-full-examples');
            await expect(sample).toBeVisible();
            for (const layer of [frame, frame.locator('#component-demo'), sample]) {
                await expect(layer).toHaveCSS('background-image', 'none');
                await expect(layer).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
                await expect(layer).toHaveCSS('box-shadow', 'none');
            }
            await frame.getByRole('button', { name: 'View Code' }).click();
            const source = frame.locator('.component-code-full .code-block');
            await expect(source).toBeVisible();
            await expect(source).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
            await expect(source).toHaveCSS('box-shadow', 'none');
        }
    }
});

/**
 * Code replaces the visible demo without destroying its state. Direction, size, and entered form
 * values must survive the switch.
 */
test('Preview and Code share one area without resetting the form', async ({ page }) => {
    await page.goto('/components/time-input');
    const frame = page.getByRole('region', { name: 'Interactive preview' });
    const start = frame.getByLabel('Start time');
    await start.fill('10:15');
    await frame.getByRole('button', { name: 'Compact preview' }).click();
    await frame.getByRole('button', { name: 'Right-to-left preview' }).click();
    await frame.getByRole('button', { name: 'View Code' }).press('Enter');
    await expect(frame.getByLabel('Preview template')).toBeVisible();
    await expect(start).toBeHidden();
    const preview = frame.getByRole('button', { name: 'Preview', exact: true });
    await expect(preview).toHaveAttribute('aria-pressed', 'false');
    await preview.press('Space');
    await expect(preview).toHaveAttribute('aria-pressed', 'true');
    await expect(start).toBeVisible();
    await expect(start).toHaveValue('10:15');
    await expect(frame.getByRole('button', { name: 'Compact preview' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
    await expect(frame.getByRole('button', { name: 'Right-to-left preview' })).toHaveAttribute(
        'aria-pressed',
        'true',
    );
});

/**
 * Following an example link from code restores the live view. On narrow screens the table of
 * contents must support keyboard navigation and preserve URL parameters.
 */
test('the mobile table of contents returns from source code to the live example', async ({
    page,
}) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/components/time-input?from=guide');
    const start = page.getByLabel('Start time');
    await start.fill('13:30');
    await page.getByRole('button', { name: 'View Code' }).click();
    const trigger = page.getByRole('button', { name: 'On this page' });
    await trigger.press('Enter');
    const contents = page.getByRole('navigation', { name: 'Component page sections' });
    const examples = contents.getByRole('link', { name: 'Examples' });
    await examples.press('Escape');
    await expect(trigger).toBeFocused();
    await expect(contents).toBeHidden();
    await trigger.press('Enter');
    await examples.press('Enter');
    await expect(page).toHaveURL(/time-input\?from=guide#examples$/);
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(start).toBeInViewport({ ratio: 1 });
    await expect(start).toHaveValue('13:30');
});

/**
 * Offer a one-off command alongside each package manager's local binary.
 * Each command must work from the project that owns the component sources.
 */
test('component commands use the installed CLI for every package manager', async ({ page }) => {
    await page.goto('/components/button');
    const setup = page.locator('#installation');
    await expect(setup.locator('pre')).toHaveText('npx @iexexchanger/ui-cli@latest add button');
    for (const [manager, prefix] of [
        ['npm', 'npx'],
        ['pnpm', 'pnpm dlx'],
        ['yarn', 'yarn dlx'],
        ['bun', 'bunx --bun'],
    ]) {
        await setup.getByRole('button', { name: manager, exact: true }).click();
        await expect(setup.locator('pre')).toHaveText(
            prefix + ' @iexexchanger/ui-cli@latest add button',
        );
    }
    await setup.getByRole('button', { name: 'Local CLI', exact: true }).click();
    for (const [manager, prefix] of [
        ['pnpm', 'pnpm exec iex-ui'],
        ['npm', 'npm exec -- iex-ui'],
        ['yarn', 'yarn iex-ui'],
        ['bun', 'bun run iex-ui'],
    ]) {
        await setup.getByRole('button', { name: manager, exact: true }).click();
        await expect(setup.locator('pre')).toHaveText(prefix + ' add button');
    }
    await setup.getByRole('button', { name: 'Manual' }).click();
    await expect(setup).toContainText('bun run iex-ui add button --dry-run');
    await setup.getByRole('link', { name: 'Setup guide' }).click();
    const local = page.locator('#install-cli');
    for (const [manager, command] of [
        ['pnpm', 'pnpm add -D'],
        ['npm', 'npm install --save-dev'],
        ['yarn', 'yarn add -D'],
        ['bun', 'bun add --dev'],
    ]) {
        await local.getByRole('tab', { name: manager, exact: true }).click();
        const code = local.getByRole('tabpanel', { name: manager, exact: true }).locator('pre');
        await expect(code).toContainText(command + ' @iexexchanger/ui-cli');
        await expect(code).not.toContainText('@iexexchanger/ui-cli@');
    }
    await expect(page.locator('.docs-article')).not.toContainText('.tgz');
    await expect(page.locator('#initialize pre')).toContainText("from '@ui/components/button'");
    await expect(page.locator('.docs-article')).not.toContainText('git clone');
});

/**
 * Both rows of controls remain usable on a phone. The copy button sits beside the wrapping command
 * and must not cover it after a package manager change.
 */
test('the install command and example controls fit a phone screen', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 720 });
    await page.goto('/components/responsive-overlay');
    const path = page.getByRole('navigation', { name: 'Breadcrumb' });
    await expect(path.getByRole('link', { name: 'Overlays' })).toHaveAttribute('href', '/overlays');
    const preview = page.getByRole('region', { name: 'Interactive preview' });
    const installation = page.locator('#installation');
    await installation.getByRole('button', { name: 'Local CLI', exact: true }).click();
    await installation.getByRole('button', { name: 'npm', exact: true }).click();
    const command = installation.locator('pre');
    await expect(command).toHaveText('npm exec -- iex-ui add responsive-overlay');
    const copy = installation.getByRole('button', { name: 'Copy code' });
    const [action, code] = await measureRow(copy, command);
    expect(code.x + code.width).toBeLessThanOrEqual(action.x);
    expect(action.y + action.height / 2).toBeGreaterThan(code.y);
    expect(action.y + action.height / 2).toBeLessThan(code.y + code.height);
    const buttons = preview.getByRole('button');
    const [first, last] = await measureRow(
        buttons.first(),
        preview.getByRole('button', { name: 'Right-to-left preview' }),
    );
    expect(Math.abs(first.y + first.height / 2 - last.y - last.height / 2)).toBeLessThan(1);
    await installation.getByRole('button', { name: 'Manual' }).click();
    await expect(installation.getByLabel('Component entry point')).toBeVisible();
    await expect(page.locator('html')).toHaveJSProperty('scrollWidth', 320);
});

/**
 * Navigating to an adjacent article updates the title, links, and active contents entry without
 * reloading the app or losing URL fragments.
 */
test('guide navigation and the table of contents follow the selected article', async ({ page }) => {
    await page.goto('/docs/introduction');
    const pager = page.getByRole('navigation', { name: 'Previous and next guides' });
    await pager.getByRole('link', { name: 'Next: Installation' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Installation');
    const outline = page.getByRole('navigation', { name: 'On This Page' });
    const styles = outline.getByRole('link', { name: 'Styles' });
    await styles.click();
    await expect(styles).toHaveAttribute('aria-current', 'location');
    await pager.getByRole('link', { name: 'Previous: Introduction' }).click();
    await expect(page).toHaveURL(/docs\/introduction$/);
    await expect(outline.getByRole('link', { name: 'How iEX UI works' })).toHaveAttribute(
        'aria-current',
        'location',
    );
});

/**
 * Even on narrow screens, language selection and copy stay beside the view switch to leave more
 * room for reading the source.
 */
test('the source view places all controls and the copy button on one row', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 740 });
    await page.goto('/components/time-input');
    const frame = page.getByRole('region', { name: 'Interactive preview' });
    await frame.getByRole('button', { name: 'View Code' }).click();
    await frame.getByRole('button', { name: 'TypeScript' }).click();
    await expect(frame.getByLabel('Complete example source')).toBeVisible();
    const names = ['Preview', 'Collapse Code', 'Template', 'TypeScript', 'Copy code'];
    let previousEdge = 0;
    let baseline = 0;
    for (const name of names) {
        const rect = await frame.getByRole('button', { name, exact: true }).boundingBox();
        if (!rect) throw new Error('Button unavailable: ' + name);
        baseline ||= rect.y + rect.height / 2;
        expect(Math.abs(rect.y + rect.height / 2 - baseline)).toBeLessThan(1);
        expect(rect.x).toBeGreaterThanOrEqual(previousEdge);
        previousEdge = rect.x + rect.width;
    }
    expect(previousEdge).toBeLessThanOrEqual(320);
});

/**
 * Inline TypeScript examples inherit indentation from the decorator. In the copied snippet, the
 * root tags must align and child markup must keep its relative indentation.
 */
test('the example template drops extra indentation from the component file', async ({ page }) => {
    await page.goto('/components/time-input');
    const frame = page.getByRole('region', { name: 'Interactive preview' });
    await frame.getByRole('button', { name: 'View Code' }).click();
    const code = frame.getByLabel('Preview template').locator('code');
    await expect(code).toContainText('</form>');
    const lines = (await code.innerText()).split('\n');
    expect(lines[0]).toMatch(/^<form\b/);
    expect(lines[1]).toMatch(/^    <label\b/);
    expect(lines.at(-1)).toBe('</form>');
});
