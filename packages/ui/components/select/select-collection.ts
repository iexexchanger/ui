import { computed } from '@angular/core';
import type { Signal } from '@angular/core';
import { UiListIndex } from '../../utils/virtual-list';
import type { UiSelectOption, UiSelectVirtualOption } from './select.types';

/**
 * Internal representation of a registered option.
 */
export interface UiSelectRegisteredItem {
    /**
     * Unique option ID.
     */
    readonly id: string;

    /**
     * Position in DOM order.
     */
    readonly order: number;

    /**
     * Returns the element for navigation in actual DOM order after an `@for` reorder.
     */
    readonly getElement?: () => HTMLElement;

    /**
     * Option value.
     */
    readonly value: string;

    /**
     * Option label.
     */
    readonly label: string;

    /**
     * Reads the option's reactive disabled state. Changes to plain metadata require registering the
     * entry again.
     */
    readonly isDisabled: () => boolean;

    /**
     * Moves focus to the option.
     */
    readonly focus: () => void;

    /**
     * Scrolls the option into view without moving DOM focus.
     */
    readonly scrollIntoView: () => void;
}

/**
 * Reads options and requests virtual windows independently of the component lifecycle, form state,
 * and live DOM.
 */
interface SelectCollectionSource {
    readonly contentId: string;
    readonly virtualScroll: Signal<boolean>;
    readonly items: Signal<readonly UiSelectRegisteredItem[]>;
    readonly itemLabels: Signal<readonly UiSelectOption[]>;
    readonly searchQuery: Signal<string>;
    readonly requestVirtualNavigation: (id: string, focus: boolean) => void;
}

/**
 * Builds filtered, accessible, and keyboard views lazily. Virtual selection and navigation share an
 * index. Recycling CDK rows updates only mounted entries, keeping the index for the full dataset
 * intact.
 */
export class SelectCollection {
    /**
     * References the original signals without duplicating list state.
     * @param source Signals and callbacks for a single Select instance.
     */
    constructor(private readonly source: SelectCollectionSource) {}

    /**
     * Derives a stable ID from the string value regardless of row order. Encoding every UTF-16 code
     * unit prevents collisions and supports any JavaScript string.
     *
     * @param value Option value from data or a selection request.
     * @returns ID scoped to the current list.
     */
    private virtualId(value: string): string {
        const encoded: string[] = [];
        for (let index = 0; index < value.length; index++) {
            encoded.push(value.charCodeAt(index).toString(16));
        }
        return `${this.source.contentId}-virtual-${encoded.join('-')}`;
    }

    /**
     * Reject duplicate values before rendering because the form could not distinguish them.
     */
    private readonly virtualOptions = computed<readonly UiSelectVirtualOption[]>(() => {
        if (!this.source.virtualScroll()) {
            return [];
        }
        const values = new Set<string>();
        return this.source.itemLabels().map((option) => {
            if (values.has(option.value)) {
                throw new Error(
                    `Select virtualScroll: duplicate value "${option.value}" in items.`,
                );
            }
            values.add(option.value);
            return { ...option, id: this.virtualId(option.value) };
        });
    });

    /**
     * Navigation sees every option, even when only the viewport is rendered. The DOM registry
     * tracks mounted buttons only.
     */
    readonly logicalItems = computed<readonly UiSelectRegisteredItem[]>(() => {
        if (!this.source.virtualScroll()) {
            return this.source.items();
        }
        return this.virtualOptions().map((option, order) => ({
            id: option.id,
            order,
            value: option.value,
            label: option.label,
            isDisabled: () => option.disabled === true,
            focus: () => this.source.requestVirtualNavigation(option.id, true),
            scrollIntoView: () => this.source.requestVirtualNavigation(option.id, false),
        }));
    });
    readonly mountedById = computed<ReadonlyMap<string, UiSelectRegisteredItem>>(
        () => new Map(this.source.items().map((item) => [item.id, item])),
    );
    /**
     * Uses the same logical filtered results as keyboard navigation and the empty state. The
     * `order` index links rows to source metadata without searching all labels or registering
     * offscreen items.
     */
    readonly filteredVirtualOptions = computed<readonly UiSelectVirtualOption[]>(() => {
        if (!this.source.virtualScroll()) return [];
        const options = this.virtualOptions();
        const visible: UiSelectVirtualOption[] = [];
        for (const item of this.visibleItems()) {
            const option = options[item.order];
            if (option) visible.push(option);
        }
        return visible;
    });

    /**
     * Normalizes each distinct label once per data change. Queries and viewport changes preserve
     * the cache. Projected items reuse it through `itemMatchesSearch`.
     */
    private readonly normalizedItemLabels = computed<ReadonlyMap<string, string>>(() => {
        const labels = new Map<string, string>();
        for (const item of this.logicalItems()) {
            if (!labels.has(item.label)) {
                labels.set(item.label, this.normalizeSearchText(item.label));
            }
        }
        return labels;
    });

    /**
     * Normalizes the query once for every option in the current snapshot.
     */
    private readonly normalizedSearchQuery = computed(() =>
        this.normalizeSearchText(this.source.searchQuery()),
    );
    readonly labelsByValue = computed<ReadonlyMap<string, string>>(() => {
        const labels = new Map<string, string>();
        if (!this.source.virtualScroll()) {
            for (const item of this.source.items()) {
                labels.set(item.value, item.label);
            }
        }
        for (const item of this.source.itemLabels()) {
            labels.set(item.value, item.label);
        }
        return labels;
    });

    /**
     * Recomputes lists and indexes only when the query, registrations, or disabled state changes.
     */
    readonly visibleItems = computed<readonly UiSelectRegisteredItem[]>(() =>
        this.logicalItems().filter((item) => this.itemMatchesSearch(item.label)),
    );
    readonly enabledItems = computed<readonly UiSelectRegisteredItem[]>(() =>
        this.visibleItems().filter((item) => !item.isDisabled()),
    );
    /**
     * Reuse one index for ID lookups and virtual keyboard positions. Projected rows can move
     * independently of their registration order, so only virtual rows use these positions.
     */
    readonly enabledById = computed(() => new UiListIndex(this.enabledItems()));

    /**
     * Checks virtual selections against the enabled row index to avoid a full scan on Enter.
     * Projected options accept external values before registration and honor explicit disabling
     * afterward.
     *
     * @param value Value supplied by the selection handler.
     * @returns Whether the form model may receive this request.
     */
    canSelectValue(value: string): boolean {
        if (this.source.virtualScroll()) {
            return this.enabledById().has(this.virtualId(value));
        }
        const item = this.logicalItems().find((entry) => entry.value === value);
        return !item?.isDisabled();
    }

    /**
     * Checks whether an option matches the current query.
     *
     * @param label Option label.
     */
    public itemMatchesSearch(label: string): boolean {
        const query = this.normalizedSearchQuery();

        if (!query) {
            return true;
        }

        return this.getNormalizedItemLabel(label).includes(query);
    }

    /**
     * Reuses normalized labels from registered metadata and preserves the fallback for arbitrary
     * external text.
     * @param label Original display label or text from an external registration.
     * @returns Normalized text for `includes` and typeahead.
     */
    getNormalizedItemLabel(label: string): string {
        return this.normalizedItemLabels().get(label) ?? this.normalizeSearchText(label);
    }

    /**
     * Matches text as displayed under normal HTML whitespace rules. Formatting whitespace and
     * newlines do not affect search or typeahead. The original label and form value remain
     * unchanged.
     *
     * @param value Label or search sequence to compare.
     * @returns Lowercase text with outer whitespace trimmed and internal whitespace collapsed.
     */
    private normalizeSearchText(value: string): string {
        return value.trim().replace(/\s+/g, ' ').toLocaleLowerCase();
    }
}
