import type {
    UiCascadeSelectChild,
    UiCascadeSelectItem,
    UiCascadeSelectSelection,
    UiCascadeSelectValue,
} from './cascade-select.types';

/**
 * Finds the first pair whose child has the given value. Strict comparison keeps numbers distinct
 * from strings with the same digits.
 * @param items Snapshot of the available options at both levels.
 * @param value Current form value or an empty selection.
 * @returns The selected pair, or `null` until a matching option loads.
 */
export function findSelection(
    items: readonly UiCascadeSelectItem[],
    value: UiCascadeSelectValue | null,
): UiCascadeSelectSelection | null {
    if (value === null) {
        return null;
    }
    for (const parent of items) {
        const child = parent.children.find((item) => item.value === value);
        if (child) {
            return { parent, child };
        }
    }
    return null;
}

/**
 * Indexes labels and short codes for a single data snapshot without altering display strings.
 * Empty queries skip indexing. Replacing `items` replaces the index and releases the old strings.
 */
export class CascadeSelectSearch {
    private readonly terms = new Map<string, string>();

    /**
     * Caches normalized values once for both levels.
     * @param items Options to search across successive queries.
     */
    constructor(private readonly items: readonly UiCascadeSelectItem[]) {
        for (const item of items) {
            this.addTerm(item.label);
            for (const child of item.children) {
                this.addTerm(child.label);
                if (child.code) {
                    this.addTerm(child.code);
                }
            }
        }
    }

    /**
     * Filters groups by their own name, a child's name, or its code. Preserves source order and
     * item references.
     * @param query Nonempty lowercase search string.
     */
    parents(query: string): readonly UiCascadeSelectItem[] {
        return this.items.filter((item) =>
            this.matches(item.label, query) || item.children.some((child) => this.matchesChild(child, query)),
        );
    }

    /**
     * Restricts the search to children of the open group.
     * @param parent Parent from the same data snapshot.
     * @param query Nonempty lowercase search string.
     */
    children(parent: UiCascadeSelectItem, query: string): readonly UiCascadeSelectChild[] {
        return parent.children.filter((child) => this.matchesChild(child, query));
    }

    /**
     * Reuses normalized values for identical labels and codes.
     */
    private addTerm(value: string): void {
        if (!this.terms.has(value)) {
            this.terms.set(value, value.toLowerCase());
        }
    }

    /**
     * Compares fields separately to avoid matches that span field boundaries.
     */
    private matchesChild(child: UiCascadeSelectChild, query: string): boolean {
        return this.matches(child.label, query) || this.matches(child.code, query);
    }

    /**
     * Looks up substrings by the original key, skipping missing or empty codes.
     */
    private matches(value: string | null | undefined, query: string): boolean {
        return value ? this.terms.get(value)?.includes(query) === true : false;
    }
}
