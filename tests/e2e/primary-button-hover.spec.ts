import { readFileSync } from 'node:fs';
import { expect, test, type Locator, type Page } from '@playwright/test';
import postcss from 'postcss';
import { assertFixtureBuild } from './fixture';

const showcaseStyles = postcss
    .parse(readFileSync('apps/app/src/styles.css', 'utf8'))
    .nodes.filter((node) => node.type === 'rule' && node.selector.includes('.iex-demo'))
    .map((node) => node.toString())
    .join('\n');

/**
 * Opens an Angular button with production CSS and the selected palette. Verification uses the base
 * styles, so showcase overrides load separately.
 *
 * @param page Isolated browser page for the test.
 * @param palette Palette from the installed library or the showcase.
 * @param theme Light or dark appearance.
 * @returns A native button styled by the public UiButton directive.
 */
async function openButton(
    page: Page,
    palette: 'foundation' | 'showcase',
    theme: 'light' | 'dark',
): Promise<Locator> {
    await page.goto('/contracts');
    await assertFixtureBuild(page);
    if (palette === 'showcase') {
        await page.addStyleTag({ content: showcaseStyles });
    }
    await page.locator('html').evaluate(
        (root, classes): void => {
            root.setAttribute('class', classes);
        },
        [palette === 'showcase' ? 'iex-demo' : '', theme === 'dark' ? 'dark' : '']
            .filter(Boolean)
            .join(' '),
    );

    const button = page.getByRole('button', { name: 'Кнопка comfortable', exact: true });
    await expect(button).toBeVisible();
    return button;
}

/**
 * Converts the element’s rendered color to sRGB, including alpha from color-mix. Canvas handles
 * OKLCH independently of CSS serialization.
 *
 * @param button The native button under test.
 * @param property The background or text color property to measure.
 * @returns RGBA channels in the range 0–255.
 */
async function readColor(
    button: Locator,
    property: 'backgroundColor' | 'color',
): Promise<number[]> {
    return button.evaluate((element, styleProperty): number[] => {
        const context = document.createElement('canvas').getContext('2d');
        if (!context) {
            throw new Error('Canvas is unavailable for the button color check.');
        }
        context.fillStyle = getComputedStyle(element)[styleProperty];
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data];
    }, property);
}

/**
 * Measures the legacy fallback independently of the new CSS properties. WebKit rounds RGB
 * differently with alpha, so each engine renders both samples on the same canvas for an exact
 * comparison.
 *
 * @param page Browser page with Canvas support.
 * @returns RGBA values for the original 80/20 mix of local green and transparency.
 */
async function readLegacyHoverReference(page: Page): Promise<number[]> {
    return page.evaluate((): number[] => {
        const sample = document.createElement('span');
        sample.style.backgroundColor = 'color-mix(in oklab, #166534 80%, transparent)';
        document.body.append(sample);
        const context = document.createElement('canvas').getContext('2d');
        if (!context) {
            throw new Error('Canvas is unavailable for the legacy hover check.');
        }
        context.fillStyle = getComputedStyle(sample).backgroundColor;
        context.fillRect(0, 0, 1, 1);
        sample.remove();
        return [...context.getImageData(0, 0, 1, 1).data];
    });
}

/**
 * Moves the pointer over the button and waits for the CSS transition through the Web Animations
 * API. A synthetic mouseover cannot activate :hover or reproduce the regression.
 *
 * @param button The button after local tokens take effect.
 */
async function hoverButton(button: Locator): Promise<void> {
    await button.hover();
    await expect
        .poll(() => button.evaluate((element): boolean => element.matches(':hover')))
        .toBe(true);
    await button.evaluate(async (element): Promise<void> => {
        await Promise.all(element.getAnimations().map((animation) => animation.finished));
    });
}

for (const palette of ['foundation', 'showcase'] as const) {
    for (const theme of ['light', 'dark'] as const) {
        for (const scope of ['button', 'ancestor'] as const) {
            /**
             * Hover must preserve local brand and text colors in both scopes. Inheriting a
             * premixed value previously restored the root theme color.
             */
            test(`${palette}/${theme}/${scope}: hover preserves local primary tokens`, async ({
                page,
            }) => {
                const button = await openButton(page, palette, theme);
                const target = scope === 'button' ? button : button.locator('..');
                await target.evaluate((element): void => {
                    if (!(element instanceof HTMLElement)) {
                        throw new Error('The local palette requires an HTMLElement.');
                    }
                    element.style.setProperty('--primary-button-bg-color', '#166534');
                    element.style.setProperty('--primary-button-text-color', '#ffffff');
                });
                await expect
                    .poll(() => readColor(button, 'backgroundColor'))
                    .toEqual([22, 101, 52, 255]);
                expect(await readColor(button, 'color')).toEqual([255, 255, 255, 255]);
                await hoverButton(button);
                const [red = 0, green = 0, blue = 0] = await readColor(button, 'backgroundColor');
                expect(green, 'The local green hue should persist on hover').toBeGreaterThan(
                    red * 2,
                );
                expect(
                    green,
                    'Hover should not revert to the teal or neutral root color',
                ).toBeGreaterThan(blue * 1.4);
                expect(await readColor(button, 'color')).toEqual([255, 255, 255, 255]);
            });
        }

        /**
         * An explicit hover color takes precedence. Themes without the new properties keep the
         * original 80/20 mix of local primary and transparency.
         */
        test(`${palette}/${theme}: explicit hover colors work alongside the legacy theme fallback`, async ({
            page,
        }) => {
            const button = await openButton(page, palette, theme);
            await button.evaluate((element): void => {
                if (!(element instanceof HTMLElement)) {
                    throw new Error('The local palette requires an HTMLElement.');
                }
                element.style.setProperty('--primary-button-bg-color', '#166534');
                element.style.setProperty('--primary-button-hover-bg-color', '#7c2d12');
            });
            await hoverButton(button);
            expect(await readColor(button, 'backgroundColor')).toEqual([124, 45, 18, 255]);
            await page.mouse.move(0, 0);
            await button.evaluate((element): void => {
                if (!(element instanceof HTMLElement)) {
                    throw new Error('The local palette requires an HTMLElement.');
                }
                element.style.setProperty('--primary-button-hover-bg-color', 'initial');
                element.style.setProperty('--primary-button-hover-bg-weight', 'initial');
                element.style.setProperty('--primary-button-hover-mix-color', 'initial');
            });
            await hoverButton(button);
            const legacyColor = await readColor(button, 'backgroundColor');
            expect(legacyColor).toEqual(await readLegacyHoverReference(page));
            expect(legacyColor[3]).toBe(204);
        });
    }
}
