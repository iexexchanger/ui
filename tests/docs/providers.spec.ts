import { expect, test } from '@playwright/test';
import { PROFILE_EXAMPLES, PROVIDERS } from '../../apps/app/src/app/provider-reference.generated';

/**
 * Check all public providers before hydration as well as the guide exported for offline readers.
 * Inactive profiles must remain readable in the Markdown copy of the page.
 */
test('publishes the full provider guide without client JavaScript', async ({ request }) => {
    const [page, guide, map, index] = await Promise.all(
        ['/docs/providers', '/docs/providers.md', '/sitemap.xml', '/llms.txt'].map((path) =>
            request.get(path),
        ),
    );
    for (const response of [page, guide, map, index]) expect(response.status()).toBe(200);
    const html = await page.text();
    const markdown = await guide.text();
    expect(html).toMatch(/<h1[^>]*>Providers &amp; Configuration<\/h1>/);
    expect(html).toContain('https://ui.iexexchanger.com/docs/providers');
    expect(await map.text()).toContain('/docs/providers</loc>');
    expect(await index.text()).toContain('/docs/providers.md');
    for (const provider of PROVIDERS) {
        expect(html).toContain('id="' + provider.name + '"');
        expect(markdown).toContain('### ' + provider.name);
        expect(markdown).toContain(provider.code);
        for (const option of provider.options) {
            expect(markdown).toContain(option.name + ' ' + option.type + ' ');
            expect(markdown).toContain(option.fallback);
        }
    }
    for (const profile of PROFILE_EXAMPLES) expect(markdown).toContain(profile.code);
});
