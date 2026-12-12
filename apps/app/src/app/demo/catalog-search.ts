import { createCatalogSearch } from '@iexexchanger/iex-ui-schema';
import { CATALOG, CATALOG_GROUPS, type ComponentCatalogEntry } from './catalog';

/** Section titles also serve as search aliases. */
const search = createCatalogSearch(
    CATALOG.map((entry) => ({
        ...entry,
        aliases: [
            ...entry.aliases,
            CATALOG_GROUPS.find((group) => group.path === entry.section)?.title ?? '',
        ],
    })),
);

/**
 * Orders nonempty groups by their first match in the shared index. An exact name or selector
 * takes priority over a mention in an earlier section's description.
 *
 * @param query Query from the command palette or catalog.
 * @returns Default navigation for an empty query, otherwise the matching groups.
 */
export function searchCatalogGroups(query: string): typeof CATALOG_GROUPS {
    if (!query.trim()) {
        return CATALOG_GROUPS;
    }

    const sections = new Map<string, ComponentCatalogEntry[]>();
    for (const entry of search(query)) {
        const components = sections.get(entry.section);
        if (components) {
            components.push(entry);
        } else {
            sections.set(entry.section, [entry]);
        }
    }

    const result: typeof CATALOG_GROUPS = [];
    for (const [path, components] of sections) {
        const group = CATALOG_GROUPS.find((item) => item.path === path);
        if (group) {
            result.push({ ...group, components });
        }
    }
    return result;
}
