import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const foundation = readFileSync('packages/ui/styles/foundation.css', 'utf8');
const design = readFileSync('packages/ui/styles/design.css', 'utf8');

test('a task defines a local size scale and a nested account restores the defaults', async ({
    page,
}) => {
    await page.setContent(`
        <style>
            ${foundation}
            button { height:var(--control-height) }
            input { height:var(--input-control-height) }
        </style>
        <button>Outside</button>
        <section data-ui-task="operator">
            <button>Operator</button>
            <section data-ui-task="account"><button>Account</button></section>
            <div data-ui-control-row><button>Aligned</button><input aria-label="Search" /></div>
            <section data-ui-task="touch"><button>Touch</button></section>
            <section data-ui-task="touch" data-ui-density="compact"><button>Override</button></section>
        </section>
    `);
    await expect(page.getByRole('button', { name: 'Operator' })).toHaveCSS('height', '28px');
    await expect(page.getByRole('button', { name: 'Outside' })).toHaveCSS('height', '32px');
    await expect(page.getByRole('button', { name: 'Account' })).toHaveCSS('height', '32px');
    await expect(page.getByRole('button', { name: 'Aligned' })).toHaveCSS('height', '36px');
    await expect(page.getByRole('textbox')).toHaveCSS('height', '36px');
    await expect(page.getByRole('button', { name: 'Touch' })).toHaveCSS('height', '44px');
    await expect(page.getByRole('button', { name: 'Override' })).toHaveCSS('height', '28px');
});

test('icon hit areas remain independent of artwork size and cannot overlap their neighbor', async ({
    page,
}) => {
    await page.setContent(`
        <style>${foundation}</style>
        <div style="display:flex;gap:4px">
            <button data-ui-hit-area aria-label="First"><span style="display:block;width:12px"></span></button>
            <button data-ui-hit-area style="--ui-hit-area:12px" aria-label="Second"></button>
        </div>
    `);
    const first = page.getByRole('button', { name: 'First' });
    const second = page.getByRole('button', { name: 'Second' });
    await expect(first).toHaveCSS('min-width', '44px');
    await expect(first).toHaveCSS('min-height', '44px');
    await expect(first.locator('span')).toHaveCSS('width', '12px');
    await expect(second).toHaveCSS('min-width', '24px');
    const edges = await page.locator('button').evaluateAll((buttons) =>
        buttons.map((button) => {
            const { left, right } = button.getBoundingClientRect();
            return { left, right };
        }),
    );
    expect(edges[1].left - edges[0].right).toBeGreaterThanOrEqual(4);
});

test('forced colors distinguish focus, invalid, pressed, selected and data markers', async ({
    page,
}) => {
    await page.emulateMedia({ forcedColors: 'active' });
    await page.setContent(`
        <style>${foundation}</style>
        <button data-slot="button" aria-pressed="true">Activity</button>
        <input data-slot="input" aria-label="Ref" aria-invalid="true" />
        <div data-slot="option" role="option" tabindex="0" aria-selected="true">Pinned</div>
        <table><tbody><tr data-slot="table-row" data-selected><td>Selected</td></tr></tbody></table>
        <div data-slot="resizable-handle"><span></span></div>
        <svg><circle data-slot="chart-marker" r="5" cx="10" cy="10" /></svg>
    `);
    const action = page.getByRole('button');
    await action.focus();
    await page.keyboard.press('ArrowRight');
    await expect(action).toBeFocused();
    await expect(action).toHaveCSS('outline-style', 'solid');
    await expect(action).toHaveCSS('text-decoration-line', 'underline');
    await expect(page.getByRole('textbox')).toHaveCSS('border-top-style', 'dashed');
    await expect(page.getByRole('row')).toHaveCSS('outline-style', 'dotted');
    await expect(page.locator('[data-slot="resizable-handle"] span')).toHaveCSS(
        'outline-style',
        'solid',
    );
    await expect(page.locator('circle')).not.toHaveCSS('stroke', 'none');
    const option = page.getByRole('option');
    await expect(option).toHaveCSS('outline-style', 'dotted');
    await option.focus();
    await expect(option).toHaveCSS('outline-style', 'solid');
    await expect(option).toHaveCSS('text-decoration-line', 'underline');
});

test('localized amounts use a stable digit column and scoped surfaces keep their own spacing', async ({
    page,
}) => {
    await page.setContent(`
        <style>${foundation}\n${design}</style>
        <section data-ui-task="account" data-ui-surface="panel">
            <div data-ui-task="operator" data-ui-surface="floating">
                <bdi data-ui-type="amount">−111,111.00</bdi>
                <bdi data-ui-type="amount">−888,888.00</bdi>
                <span data-ui-type="unit">EUR</span>
            </div>
            <span data-ui-status="pending">Pending</span>
            <span data-ui-status="blocked">Blocked</span>
            <span data-ui-status="complete">Complete</span>
            <span data-ui-status="failed">Failed</span>
        </section>
    `);
    const amounts = page.locator('bdi');
    await expect(amounts.first()).toHaveCSS('font-variant-numeric', 'tabular-nums');
    const widths = await amounts.evaluateAll((values) =>
        values.map((value) => value.getBoundingClientRect().width),
    );
    expect(widths[0]).toBeGreaterThan(40);
    expect(widths[0]).toEqual(widths[1]);
    const unit = page.getByText('EUR');
    const original = await unit.boundingBox();
    await amounts.first().evaluate((value) => {
        value.textContent = '37.15';
    });
    expect(await unit.boundingBox()).toEqual(original);
    await expect(page.locator('section')).toHaveCSS('padding-top', '20px');
    await expect(page.locator('section > div')).toHaveCSS('padding-top', '12px');
    await expect(page.locator('section > div')).toHaveCSS('border-top-style', 'solid');
    await expect(page.getByText('Pending')).toHaveCSS('border-top-style', 'dashed');
    await expect(page.getByText('Blocked')).toHaveCSS('border-top-style', 'dotted');
    await expect(page.getByText('Complete')).toHaveCSS('border-top-style', 'solid');
    await expect(page.getByText('Failed')).toHaveCSS('border-top-style', 'double');
});

test('motion roles respect both local preferences and the system setting', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setContent(`
        <style>${foundation}\n${design}</style>
        <div data-ui-transition="feedback">Feedback</div>
        <div data-ui-transition="view" style="--ui-motion-view-duration:80ms">View</div>
        <section data-ui-motion="reduced">
            <div data-ui-transition="disclosure">Expand</div>
            <div data-ui-transition="dismissal" style="--ui-motion-dismissal-duration:2s">Close</div>
        </section>
    `);
    await expect(page.getByText('Feedback')).toHaveCSS('transition-duration', '0.12s');
    await expect(page.getByText('Feedback')).toHaveCSS('transition-property', 'opacity');
    await expect(page.getByText('View')).toHaveCSS('transition-duration', '0.08s');
    await expect(page.getByText('Expand')).toHaveCSS('transition-duration', '0s');
    await expect(page.getByText('Close')).toHaveCSS('transition-duration', '0s');
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await expect(page.getByText('View')).toHaveCSS('transition-duration', '0s');
});

test('an interrupted disclosure reverses smoothly from its current opacity', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.setContent(`
        <style>${foundation}\n${design}</style>
        <div data-ui-transition="disclosure"
             style="--ui-motion-disclosure-duration:1s;--ui-motion-disclosure-easing:linear">
            Details
        </div>
    `);
    const result = await page.getByText('Details').evaluate((element) => {
        const initial = getComputedStyle(element).opacity;
        element.style.opacity = '0';
        const [transition] = element.getAnimations();
        transition.pause();
        transition.currentTime = 500;
        const midpoint = Number(getComputedStyle(element).opacity);
        element.style.opacity = initial;
        const reversed = Number(getComputedStyle(element).opacity);
        for (const animation of element.getAnimations()) animation.finish();
        return { midpoint, reversed, end: getComputedStyle(element).opacity };
    });
    expect(result.midpoint).toBeCloseTo(0.5, 1);
    expect(result.reversed).toBeCloseTo(result.midpoint, 1);
    expect(result.end).toBe('1');
});
