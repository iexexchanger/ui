import { expect, test } from '@playwright/test';
import type { Locator } from '@playwright/test';
import { assertFixtureBuild } from './fixture';

/**
 * Measures each category against its actual background on a plain or diff line.
 */
interface CodeTokenContrast {
    readonly token: string;
    readonly line: number;
    readonly contrast: number;
}

/**
 * Reads rendered token colors over composited backgrounds. Canvas converts OKLCH to sRGB and
 * layers ancestor, container, and line backgrounds, including highlights and diffs, before the
 * WCAG calculation.
 *
 * @param block A Code Block with every category’s lines mounted.
 * @returns Each text token’s contrast ratio at full precision.
 */
async function codeTokenContrasts(block: Locator): Promise<readonly CodeTokenContrast[]> {
    return block.evaluate((root) => {
        const canvas = document.createElement('canvas');
        canvas.width = 2;
        canvas.height = 1;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        if (!context) {
            throw new Error('Canvas is unavailable for the code color check.');
        }

        /**
         * Computes relative luminance for one composited sRGB pixel.
         *
         * @param channels Adjacent RGBA pixels for the background and text.
         * @param offset Index of the first channel of the requested pixel.
         * @returns Relative luminance according to WCAG.
         */
        function luminance(channels: Uint8ClampedArray, offset: number): number {
            return [0.2126, 0.7152, 0.0722].reduce((value, weight, index) => {
                const channel = (channels[offset + index] ?? 0) / 255;
                const linear =
                    channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
                return value + linear * weight;
            }, 0);
        }

        return Array.from(root.querySelectorAll<HTMLElement>('[data-token]')).map((element) => {
            const token = element.getAttribute('data-token');
            const line = element
                .closest('[data-slot="code-block-line"]')
                ?.getAttribute('data-line');
            if (!token || !line) {
                throw new Error('A token lost its category or its association with a code line.');
            }
            context.clearRect(0, 0, 2, 1);
            context.fillStyle = getComputedStyle(root).getPropertyValue('--background');
            context.fillRect(0, 0, 2, 1);
            const ancestors: Element[] = [];
            let current: Element | null = element;
            while (current) {
                ancestors.unshift(current);
                current = current.parentElement;
            }
            for (const ancestor of ancestors) {
                context.fillStyle = getComputedStyle(ancestor).backgroundColor;
                context.fillRect(0, 0, 2, 1);
            }
            context.fillStyle = getComputedStyle(element).color;
            context.fillRect(1, 0, 1, 1);
            const channels = context.getImageData(0, 0, 2, 1).data;
            const background = luminance(channels, 0);
            const foreground = luminance(channels, 4);
            return {
                token,
                line: Number(line),
                contrast:
                    (Math.max(foreground, background) + 0.05) /
                    (Math.min(foreground, background) + 0.05),
            };
        });
    });
}

for (const theme of ['light', 'dark']) {
    test(`Code Block meets WCAG AA for all text categories on four backgrounds in ${theme}`, async ({
        page,
    }) => {
        await page.goto('/code-block');
        await assertFixtureBuild(page);
        await expect(page.locator('#code-block-fixture')).toHaveAttribute('data-hydrated', 'ready');
        await page.evaluate(
            (dark) => document.documentElement.classList.toggle('dark', dark),
            theme === 'dark',
        );
        const block = page.getByTestId('code-block-contrast');
        await expect(block.locator('[data-token]')).toHaveCount(36);
        await expect(block.locator('[data-line="1"]')).not.toHaveAttribute('data-diff');
        await expect(block.locator('[data-line="2"]')).toHaveAttribute('data-highlighted', '');
        await expect(block.locator('[data-line="3"]')).toHaveAttribute('data-diff', 'added');
        await expect(block.locator('[data-line="4"]')).toHaveAttribute('data-diff', 'removed');
        const contrasts = await codeTokenContrasts(block);
        for (const line of [1, 2, 3, 4]) {
            expect(
                contrasts.filter((entry) => entry.line === line).map((entry) => entry.token),
            ).toEqual([
                'plain',
                'comment',
                'keyword',
                'string',
                'number',
                'operator',
                'function',
                'property',
                'tag',
            ]);
        }
        for (const { token, line, contrast } of contrasts) {
            expect(
                contrast,
                `${theme}/line-${line}/${token}: ${contrast.toFixed(3)}`,
            ).toBeGreaterThanOrEqual(4.5);
        }
    });
}

for (const width of [390, 1280]) {
    test(`Code Block preserves text, expansion, and RTL layout at ${width}px`, async ({ page }) => {
        await page.setViewportSize({ width, height: 900 });
        await page.goto('/code-block');
        await assertFixtureBuild(page);
        await expect(page.locator('#code-block-fixture')).toHaveAttribute('data-hydrated', 'ready');
        const block = page.locator('ui-code-block').first();
        const content = page.getByRole('region', { name: 'Проверяемый исходник', exact: true });
        await expect(block.locator('[data-slot="code-block-line"]')).toHaveCount(2);
        await expect(content).toContainText('<img src=x onerror=alert(1)>');
        await expect(block.locator('img')).toHaveCount(0);
        await page.getByRole('button', { name: 'Раскрыть исходник', exact: true }).click();
        await expect(block.locator('[data-slot="code-block-line"]')).toHaveCount(4);
        await expect(content).toHaveText(
            [
                'const markup = "<img src=x onerror=alert(1)>";',
                'const ready = true;',
                'const removed = false;',
                'console.log(markup, ready);',
            ].join('\n'),
        );
        await expect(block.locator('[data-line="2"]')).toHaveAttribute('data-diff', 'added');
        await expect(block.locator('[data-line="3"]')).toHaveAttribute('data-diff', 'removed');
        await page.getByRole('button', { name: 'Перенос строк', exact: true }).click();
        await page.getByRole('button', { name: 'Направление RTL', exact: true }).click();
        await page.getByRole('button', { name: 'Тёмная тема', exact: true }).click();
        await expect(block).toHaveAttribute('data-wrap', '');
        const geometry = await block.evaluate((element) => {
            const bounds = element.getBoundingClientRect();
            return {
                left: bounds.left,
                right: bounds.right,
                viewport: document.documentElement.clientWidth,
                codeDirection: getComputedStyle(element.querySelector('code') ?? element).direction,
            };
        });
        expect(geometry.left).toBeGreaterThanOrEqual(0);
        expect(geometry.right).toBeLessThanOrEqual(geometry.viewport);
        expect(geometry.codeDirection).toBe('ltr');
        await page.getByRole('button', { name: 'Свернуть исходник', exact: true }).click();
        await expect(block.locator('[data-slot="code-block-line"]')).toHaveCount(2);
    });
}
