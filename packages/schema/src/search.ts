/**
 * Fields needed for search. The gallery can supply labels and keywords without loading source
 * files, dependency tables, or the registry.
 */
export interface CatalogSearchEntry {
    readonly name: string;
    readonly title: string;
    readonly description: string;
    readonly aliases?: readonly string[];
    readonly selectors?: readonly string[];
}

/**
 * Normalizes date-picker, date_picker, and Date Picker while preserving meaningful punctuation in
 * Angular selectors.
 */
function normalizeTerm(term: string): string {
    return term.normalize('NFKC').toLowerCase().replace(/[\s_-]+/gu, '').replaceAll('ё', 'е');
}

/**
 * Indexes directive names alongside full selectors. Match uiButton to button[uiButton] before a
 * prefix match on ui-button-group. Keep conditions like [type=color] only in the full selector.
 * @param item One item's search fields.
 * @returns Distinct keys for names, selectors, and attributes.
 */
function searchNames(item: CatalogSearchEntry): string[] {
    const names = new Set([normalizeTerm(item.name), normalizeTerm(item.title)]);
    for (const selector of item.selectors ?? []) {
        names.add(normalizeTerm(selector));
        for (const [attribute] of selector.matchAll(/\[[\w-]+\]/gu)) {
            names.add(normalizeTerm(attribute));
            names.add(normalizeTerm(attribute.slice(1, -1)));
        }
    }
    return [...names];
}

/**
 * Allows one substitution, insertion, or deletion on long keys only. Avoid fuzzy matches on short
 * abbreviations that would surface unrelated families.
 */
function closeMatch(first: string, second: string): boolean {
    if (first.length < 5 || Math.abs(first.length - second.length) > 1) {
        return false;
    }
    let start = 0;
    while (start < first.length && first[start] === second[start]) {
        start++;
    }
    const skipFirst = first.length >= second.length ? 1 : 0;
    const skipSecond = second.length >= first.length ? 1 : 0;
    return first.slice(start + skipFirst) === second.slice(start + skipSecond);
}

/**
 * Indexes a catalog snapshot once. Rank exact names and selectors ahead of aliases and prefixes.
 * Preserve the original order for ties.
 * @param entries Immutable metadata snapshot.
 * @returns Search function for the CLI and gallery that leaves the input array intact.
 */
export function createCatalogSearch<T extends CatalogSearchEntry>(
    entries: readonly T[],
): (query: string) => T[] {
    const index = entries.map((item) => ({
        item,
        names: searchNames(item),
        aliases: (item.aliases ?? []).map(normalizeTerm),
        description: normalizeTerm(item.description),
    }));

    /**
     * Rank before paginating and return the full items without internal scores.
     */
    return (query: string): T[] => {
        const term = normalizeTerm(query);
        if (!term) {
            return [...entries];
        }
        const matches: { item: T; rank: number }[] = [];
        for (const { item, names, aliases, description } of index) {
            let rank: number;
            if (names.includes(term)) {
                rank = 0;
            } else if (aliases.includes(term)) {
                rank = 1;
            } else if (names.some((name) => name.startsWith(term))) {
                rank = 2;
            } else if (names.some((name) => name.includes(term)) || aliases.some((alias) => alias.includes(term))) {
                rank = 3;
            } else if (description.includes(term)) {
                rank = 4;
            } else if (names.some((name) => closeMatch(term, name)) || aliases.some((alias) => closeMatch(term, alias))) {
                rank = 5;
            } else {
                continue;
            }
            matches.push({ item, rank });
        }
        return matches.sort((left, right) => left.rank - right.rank).map((match) => match.item);
    };
}
