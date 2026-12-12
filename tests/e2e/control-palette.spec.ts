import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import postcss from 'postcss';

/**
 * Describes a semantic text and surface pair used by UI primitives. Covers the default state and
 * the subtle destructive hover background.
 */
interface PaletteSwatch {
    readonly name: string;
    readonly foreground: string;
    readonly background: string;
}

/**
 * Stores browser-measured contrast after CSS colors are converted to sRGB.
 */
interface ContrastResult {
    readonly name: string;
    readonly ratio: number;
}

const foundationStyles = readFileSync('packages/ui/styles/foundation.css', 'utf8');
const showcaseStyles = postcss
    .parse(readFileSync('apps/app/src/styles.css', 'utf8'))
    .nodes.filter((node) => node.type === 'rule' && node.selector.includes('.iex-demo'))
    .map((node) => node.toString())
    .join('\n');

/**
 * Reads computed CSS colors. Canvas handles OKLCH, gamut mapping, and the translucent background
 * over the page surface without a custom color parser.
 *
 * @param page An isolated Playwright page with the requested palette.
 * @returns WCAG contrast ratios for each pair. Normal text requires at least 4.5:1.
 */
async function measureContrasts(page: Page): Promise<ContrastResult[]> {
    return page.locator('[data-swatch]').evaluateAll((elements): ContrastResult[] => {
        const canvas = document.createElement('canvas');
        canvas.width = 1;
        canvas.height = 1;
        const context = canvas.getContext('2d', { willReadFrequently: true });

        if (!context) {
            throw new Error('Canvas is unavailable for the palette check.');
        }

        /**
         * Converts a Canvas pixel to relative luminance using the WCAG 2 formula.
         *
         * @param channels Channels of an opaque sRGB pixel.
         * @returns Relative luminance from zero to one.
         */
        function luminance(channels: Uint8ClampedArray): number {
            return [0.2126, 0.7152, 0.0722].reduce((result, weight, index) => {
                const channel = (channels[index] ?? 0) / 255;
                const linear =
                    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;

                return result + linear * weight;
            }, 0);
        }

        return elements.map((element): ContrastResult => {
            const style = getComputedStyle(element);
            const surface = getComputedStyle(document.body).backgroundColor;

            context.clearRect(0, 0, 1, 1);
            context.fillStyle = surface;
            context.fillRect(0, 0, 1, 1);
            context.fillStyle = style.backgroundColor;
            context.fillRect(0, 0, 1, 1);
            const background = luminance(context.getImageData(0, 0, 1, 1).data);

            context.fillStyle = style.color;
            context.fillRect(0, 0, 1, 1);
            const foreground = luminance(context.getImageData(0, 0, 1, 1).data);

            return {
                name: element.getAttribute('data-swatch') ?? 'unknown color pair',
                ratio:
                    (Math.max(foreground, background) + 0.05) /
                    (Math.min(foreground, background) + 0.05),
            };
        });
    });
}

for (const palette of ['foundation', 'showcase'] as const) {
    for (const theme of ['light', 'dark'] as const) {
        /**
         * Check the installed palette and showcase overrides separately so a fix in one cannot
         * mask a regression in the other.
         */
        test(`${palette}/${theme}: text on semantic surfaces meets WCAG AA`, async ({
            page,
        }) => {
            const normalOpacity = theme === 'dark' ? 20 : 10;
            const hoverOpacity = theme === 'dark' ? 30 : 20;
            const swatches: readonly PaletteSwatch[] = [
                {
                    name: 'primary-solid',
                    foreground: 'var(--primary-button-text-color, var(--primary-foreground))',
                    background: 'var(--primary-button-bg-color, var(--primary))',
                },
                {
                    name: 'primary-hover',
                    foreground: 'var(--primary-button-text-color, var(--primary-foreground))',
                    background:
                        'var(--primary-button-hover-bg-color, color-mix(in oklab, var(--primary-button-bg-color, var(--primary)) var(--primary-button-hover-bg-weight, 80%), var(--primary-button-hover-mix-color, transparent)))',
                },
                {
                    name: 'muted',
                    foreground: 'var(--muted-foreground)',
                    background: 'var(--muted)',
                },
                {
                    name: 'accent-muted',
                    foreground: 'var(--muted-foreground)',
                    background: 'var(--accent)',
                },
                {
                    name: 'toolbar-muted',
                    foreground: 'var(--toolbar-muted-foreground)',
                    background: 'var(--toolbar-muted)',
                },
                {
                    name: 'destructive-soft',
                    foreground: 'var(--error-foreground, var(--destructive))',
                    background: `color-mix(in oklab, var(--destructive) ${normalOpacity}%, transparent)`,
                },
                {
                    name: 'destructive-soft-hover',
                    foreground: 'var(--error-foreground, var(--destructive))',
                    background: `color-mix(in oklab, var(--destructive) ${hoverOpacity}%, transparent)`,
                },
                {
                    name: 'destructive-solid',
                    foreground: 'var(--destructive-foreground)',
                    background: 'var(--destructive)',
                },
            ];
            const classes = [
                palette === 'showcase' ? 'iex-demo' : '',
                theme === 'dark' ? 'dark' : '',
            ]
                .filter(Boolean)
                .join(' ');

            await page.setContent(`
                <style>${foundationStyles}\n${palette === 'showcase' ? showcaseStyles : ''}</style>
                <style>body { background: var(--background); }</style>
                ${swatches
                    .map(
                        (swatch) => `<span data-swatch="${swatch.name}"
                    style="color: ${swatch.foreground}; background: ${swatch.background}">
                    Подпись элемента
                </span>`,
                    )
                    .join('')}
            `);
            await page.locator('html').evaluate((root, value): void => {
                root.setAttribute('class', value);
            }, classes);
            const contrasts = await measureContrasts(page);

            for (const { name, ratio } of contrasts) {
                expect(
                    ratio,
                    `${palette}/${theme}/${name}: ${ratio.toFixed(3)}`,
                ).toBeGreaterThanOrEqual(4.5);
            }
        });
    }
}
