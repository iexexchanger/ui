import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

const foundation = readFileSync('packages/ui/styles/foundation.css', 'utf8');

for (const theme of ['light', 'dark']) {
    test(`status text meets WCAG AA in the ${theme} theme`, async ({ page }) => {
        await page.setContent(`
            <style>${foundation}</style>
            <html class="${theme === 'dark' ? 'dark' : ''}">
                <body>
                    ${['success', 'info', 'warning', 'error']
                        .map(
                            (status) => `
                        <span data-status="${status}"
                            style="color: var(--${status}-foreground); background: var(--${status}-background)">
                            Статус уведомления
                        </span>
                    `,
                        )
                        .join('')}
                </body>
            </html>
        `);
        const contrasts = await page.locator('[data-status]').evaluateAll((elements) => {
            const canvas = document.createElement('canvas');
            canvas.width = 1;
            canvas.height = 1;
            const context = canvas.getContext('2d', { willReadFrequently: true });
            if (!context) {
                throw new Error('Canvas is unavailable for the color check.');
            }

            /**
             * Converts a computed CSS color to relative sRGB luminance. Canvas performs the same
             * OKLCH conversion and gamut mapping used to render text on an sRGB display.
             *
             * @param color Computed text color or opaque surface color.
             * @returns Relative luminance according to WCAG.
             */
            function luminance(color: string): number {
                if (!context) {
                    throw new Error('Canvas context unavailable.');
                }
                context.clearRect(0, 0, 1, 1);
                context.fillStyle = color;
                context.fillRect(0, 0, 1, 1);
                const channels = context.getImageData(0, 0, 1, 1).data;
                return [0.2126, 0.7152, 0.0722].reduce((value, weight, index) => {
                    const channel = (channels[index] ?? 0) / 255;
                    const linear =
                        channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
                    return value + linear * weight;
                }, 0);
            }

            return elements.map((element) => {
                const style = getComputedStyle(element);
                const foreground = luminance(style.color);
                const background = luminance(style.backgroundColor);
                return {
                    status: element.getAttribute('data-status'),
                    contrast:
                        (Math.max(foreground, background) + 0.05) /
                        (Math.min(foreground, background) + 0.05),
                };
            });
        });

        for (const { status, contrast } of contrasts) {
            expect(contrast, `${theme}/${status}: ${contrast.toFixed(3)}`).toBeGreaterThanOrEqual(
                4.5,
            );
        }
    });
}
