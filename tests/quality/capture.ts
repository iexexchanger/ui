import { expect, type Locator, type TestInfo } from '@playwright/test';

/**
 * Saves a reviewable image on every run. In comparison mode Playwright also produces actual,
 * expected and diff images for a failed assertion. Never update local baselines implicitly.
 */
export async function capture(target: Locator, name: string, info: TestInfo): Promise<void> {
    const options = { animations: 'disabled', caret: 'hide', scale: 'css' } as const;
    await info.attach(name, {
        body: await target.screenshot(options),
        contentType: 'image/png',
    });
    if (process.env['QUALITY_COMPARE'] === '1') {
        await expect(target).toHaveScreenshot(name + '.png', { ...options, maxDiffPixels: 0 });
    }
}
