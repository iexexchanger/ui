import type {
    UiSdkAsyncOption,
    UiSdkAsyncOptionsContext,
    UiSdkAsyncOptionsPage,
} from '@ui/integrations/ui-sdk/async-options';

/**
 * Ranges covered by the sorted catalog pages. The index identifies the page for a prefix before
 * the browser requests its names from the site's static assets.
 */
const CITY_PAGES = [
    { first: 'amsterdam', last: 'auckland', asset: 'demo-data/cities/1.json' },
    { first: 'berlin', last: 'brisbane', asset: 'demo-data/cities/2.json' },
    { first: 'brussels', last: 'cairo', asset: 'demo-data/cities/3.json' },
    { first: 'cape town', last: 'copenhagen', asset: 'demo-data/cities/4.json' },
] as const;

/**
 * Loads one matching catalog page and filters its entries by prefix.
 *
 * @param query English name prefix, or an empty string to search the entire catalog.
 * @param context Zero-based page index among matching ranges and an abort signal.
 * @returns Labels on this page and whether another range matches.
 * @throws On an HTTP error or unexpected JSON so the caller can offer a retry.
 */
export async function loadCityOptions(
    query: string,
    { page, signal }: UiSdkAsyncOptionsContext,
): Promise<UiSdkAsyncOptionsPage<UiSdkAsyncOption>> {
    const prefix = query.trim().toLowerCase();
    const candidates = CITY_PAGES.filter(
        ({ first, last }) => last >= prefix && (first <= prefix || first.startsWith(prefix)),
    );
    const selected = candidates[page];
    if (!selected) return { items: [], hasMore: false };

    const response = await fetch(selected.asset, { signal });
    if (!response.ok) throw new Error(`City catalogue returned HTTP ${response.status}`);
    const names: unknown = await response.json();
    if (
        !Array.isArray(names) ||
        !names.every((name: unknown): name is string => typeof name === 'string')
    ) {
        throw new Error('City catalogue contains invalid names');
    }
    const items = names
        .filter((label) => label.toLowerCase().startsWith(prefix))
        .map((label) => ({ value: label.toLowerCase(), label }));
    return { items, hasMore: page + 1 < candidates.length };
}
