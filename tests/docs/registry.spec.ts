import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { APIRequestContext, APIResponse } from '@playwright/test';

/**
 * Registry clients read JSON directly, including when the request has search parameters.
 * Reject redirects and HTML fallbacks before inspecting the response body.
 *
 * @param request HTTP client for the documentation origin.
 * @param path Public catalog URL relative to that origin.
 * @returns The static JSON response.
 */
async function registryResponse(request: APIRequestContext, path: string): Promise<APIResponse> {
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(200);
    expect(response.headers()['content-type'], path).toMatch(/^application\/json\b/i);
    return response;
}

test('serves one compact index for discovery and registry searches', async ({ request }) => {
    const index = await (await registryResponse(request, '/registry.json')).text();
    for (const path of ['/r/registry.json', '/r/registry.json?query=button&limit=5&offset=0']) {
        expect(await (await registryResponse(request, path)).text(), path).toBe(index);
    }
    expect(index).not.toMatch(/"content"\s*:/);
    const catalog: unknown = JSON.parse(index);
    expect(catalog).toMatchObject({
        name: 'iex-ui',
        items: expect.arrayContaining([
            expect.objectContaining({ name: 'button', type: 'registry:ui' }),
            expect.objectContaining({ name: 'button-demo', type: 'registry:component' }),
            expect.objectContaining({ name: 'search-toolbar', type: 'registry:block' }),
        ]),
    });
});

test('serves Angular sources, their upstream license and namespaced dependencies', async ({
    request,
}) => {
    const item: unknown = await (await registryResponse(request, '/r/button.json')).json();
    expect(item).toMatchObject({
        name: 'button',
        registryDependencies: expect.arrayContaining(['@iex-ui/utils']),
        meta: { framework: 'angular', contentHash: expect.stringMatching(/^[a-f0-9]{64}$/) },
        files: expect.arrayContaining([
            expect.objectContaining({
                target: 'src/ui/components/button/button.component.ts',
                content: expect.stringContaining('class UiButtonComponent'),
            }),
            expect.objectContaining({
                target: 'src/ui/components/button/LICENSE.upstream.md',
                content: expect.stringContaining('MIT License'),
            }),
        ]),
    });
    for (const name of ['utils', 'button-demo', 'search-toolbar']) {
        const entry = await registryResponse(request, '/r/' + name + '.json');
        expect(await entry.json()).toMatchObject({ name, files: expect.any(Array) });
    }
});

test('links third-party notices to the license files served with the site', async ({ request }) => {
    const notices = await request.get('/THIRD_PARTY_NOTICES.md');
    expect(notices.status()).toBe(200);
    const text = await notices.text();
    const original = readFileSync('THIRD_PARTY_NOTICES.md', 'utf8');
    expect(text).toBe(original.replaceAll('](apps/app/public/', '](/'));
    const links = Array.from(text.matchAll(/\]\((\/[^)]+)\)/gu));
    expect(links).toHaveLength(3);
    for (const [, path = ''] of links) {
        expect(path).toMatch(/^\/[A-Z0-9-]+-LICENSE\.txt$|^\/fonts\/OFL\.txt$/u);
        expect((await request.get(path)).status(), path).toBe(200);
    }
});

test('returns 404 for missing items and unpublished workspace files', async ({ request }) => {
    for (const path of ['/r/not-an-item.json', '/registry/registry.json', '/package.json']) {
        expect((await request.get(path, { maxRedirects: 0 })).status(), path).toBe(404);
    }
});
