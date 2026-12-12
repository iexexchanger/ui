import { expect, type Page } from '@playwright/test';

/** Prevents development fixtures from being reported as production measurements. */
export async function assertFixtureBuild(page: Page): Promise<void> {
    await expect(page.locator('verification-root')).toHaveAttribute(
        'data-verification-build',
        process.env['E2E_FIXTURE_BUILD'] ?? 'development',
    );
}
