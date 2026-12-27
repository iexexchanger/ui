import {
    afterRenderEffect,
    computed,
    linkedSignal,
    signal,
    untracked,
    type ElementRef,
    type Signal,
    type WritableSignal,
} from '@angular/core';

const virtualDelimiter = '-virtual-';

/**
 * Resolves one arrow press in a list of enabled options. The caller supplies the logical order,
 * which may include virtual rows outside the viewport. Enter a list with no current highlight
 * from the first row when moving forward or the last row when moving backward.
 *
 * @param current Zero-based position in the enabled list, or -1 for an absent highlight.
 * @param count Number of enabled options after filtering.
 * @param step Forward (1) or backward (-1) navigation.
 * @param loop Whether to wrap past either edge.
 * @returns The adjacent position, or undefined for an empty list or a blocked boundary.
 */
export function adjacentOptionIndex(
    current: number,
    count: number,
    step: 1 | -1,
    loop: boolean,
): number | undefined {
    if (count === 0) {
        return undefined;
    }
    if (current < 0 || current >= count) {
        return step === 1 ? 0 : count - 1;
    }
    const next = current + step;
    if (next >= 0 && next < count) {
        return next;
    }
    return loop ? (next + count) % count : undefined;
}

/**
 * Refines the previous substring matches while a normalized query grows. Replacing the
 * immutable index or editing an earlier character starts a fresh scan in source order.
 * Arbitrary filters can return new matches for a longer query and must bypass this helper.
 *
 * @param index Searchable entries with fields normalized independently of the query.
 * @param query Current search text after applying the same normalization as the fields.
 * @param matches A pure substring test over a single indexed entry.
 * @returns A read-only view retaining only the most recent subset.
 */
export function refineListSearch<T>(
    index: Signal<readonly T[]>,
    query: Signal<string>,
    matches: (entry: T, query: string) => boolean,
): Signal<readonly T[]> {
    return linkedSignal<{ index: readonly T[]; query: string }, readonly T[]>({
        source: () => ({ index: index(), query: query() }),
        computation: (current, previous) => {
            if (!current.query) return current.index;
            const candidates =
                previous?.source.index === current.index &&
                current.query.startsWith(previous.source.query)
                    ? previous.value
                    : current.index;
            return candidates.filter((entry) => matches(entry, current.query));
        },
    }).asReadonly();
}

/**
 * Shared list data. A string stands for an option whose label equals its value. Extra fields
 * remain on the original object.
 */
export type UiVirtualListOption = string | {
    readonly value: string;
    readonly label: string;
    readonly group?: string;
    readonly keywords?: readonly string[];
    readonly disabled?: boolean;
};

/**
 * A logical row can exist outside the rendered window without owning an element. Its API matches
 * projected options so navigation and filtering operate on the same entries.
 */
export class UiVirtualListEntry {
    private encodedId: string | undefined;
    readonly groupId: string | null;

    /**
     * Keeps the key in its original representation until navigation or rendering asks for an ID.
     * @param option Immutable source entry with a stable key.
     * @param listId Identifier of the owning listbox.
     */
    constructor(
        private readonly option: UiVirtualListOption,
        private readonly listId: string,
    ) {
        this.groupId = typeof option === 'string' ? null : (option.group ?? null);
    }

    /**
     * Uses a compact path for common slugs and UUIDs. The leading "k" is outside the hexadecimal
     * alphabet, keeping those IDs disjoint from the fallback for arbitrary UTF-16 code units.
     * A key containing the list delimiter uses the fallback so a longer explicit list ID
     * cannot produce the same HTML identifier. Repeated ID reads reuse the cached string.
     */
    get id(): string {
        if (this.encodedId !== undefined) {
            return this.encodedId;
        }
        const value = this.value();
        const prefix = this.listId + virtualDelimiter;
        if (/^[a-zA-Z0-9_-]+$/.test(value) && !value.includes(virtualDelimiter)) {
            this.encodedId = prefix + 'k' + value;
        } else {
            const units: string[] = [];
            for (let index = 0; index < value.length; index++) {
                units.push(value.charCodeAt(index).toString(16));
            }
            this.encodedId = prefix + units.join('-');
        }
        return this.encodedId;
    }

    /**
     * Recovers the source key from a highlighted ID, including an ID from the previous order.
     * The index checks the candidate against the real row ID before returning it.
     *
     * @param id Identifier in the same listbox as this entry.
     * @returns The candidate value, or undefined for a different listbox.
     */
    lookupKey(id: string): string | undefined {
        const prefix = this.listId + virtualDelimiter;
        if (!id.startsWith(prefix)) return undefined;
        const encoded = id.slice(prefix.length);
        if (encoded.startsWith('k')) return encoded.slice(1);
        if (!encoded) return '';
        let value = '';
        for (const unit of encoded.split('-')) {
            value += String.fromCharCode(Number.parseInt(unit, 16));
        }
        return value;
    }

    /**
     * Returns the stable form or command value.
     */
    value(): string {
        return typeof this.option === 'string' ? this.option : this.option.value;
    }

    /**
     * Returns the visible label without group decoration.
     */
    label(): string {
        return typeof this.option === 'string' ? this.option : this.option.label;
    }

    /**
     * Copy the array before passing it to a custom Command filter.
     */
    keywords(): string[] {
        return typeof this.option === 'string' ? [] : [...(this.option.keywords ?? [])];
    }

    /**
     * Disabled state applies equally to pointer and keyboard input.
     */
    disabled(): boolean {
        return typeof this.option !== 'string' && this.option.disabled === true;
    }
}

/**
 * Indexes one filtered list in source order. Projected children already own their DOM IDs.
 * Virtual rows use the original string keys so indexing never encodes offscreen identifiers.
 * Each list contains either virtual rows or projected children.
 *
 * @typeParam T Logical row type for this list.
 */
export class UiListIndex<T extends { readonly id: string }> {
    private readonly positions = new Map<string, number>();

    /**
     * Retains the input array for direct lookup without allocating an intermediate tuple per row.
     *
     * @param rows Immutable rows in their current navigation or display order.
     */
    constructor(private readonly rows: readonly T[]) {
        rows.forEach((row, index) => {
            const key = row instanceof UiVirtualListEntry ? row.value() : row.id;
            this.positions.set(key, index);
        });
    }

    /**
     * Resolves a mounted or highlighted ID, rejecting foreign and noncanonical encodings.
     * Only the matching virtual entry needs an encoded ID.
     *
     * @returns Zero-based position, or undefined when this ID is outside the current list.
     */
    position(id: string): number | undefined {
        const first = this.rows[0];
        const key = first instanceof UiVirtualListEntry ? first.lookupKey(id) : id;
        if (key === undefined) return undefined;
        const index = this.positions.get(key);
        return index !== undefined && this.rows[index].id === id ? index : undefined;
    }

    /**
     * Checks whether an active descendant can remain highlighted after filtering.
     */
    has(id: string): boolean {
        return this.position(id) !== undefined;
    }

    /**
     * Retrieves the logical item even when it has no mounted element.
     */
    get(id: string): T | undefined {
        const index = this.position(id);
        return index === undefined ? undefined : this.rows[index];
    }
}

/**
 * Checks value uniqueness before any rows are rendered or indexed.
 * @param options All entries before filtering.
 * @param listId Listbox ID used to associate rows with the list.
 * @throws If duplicate values would make selection ambiguous.
 */
export function createVirtualEntries(
    options: readonly UiVirtualListOption[],
    listId: string,
): readonly UiVirtualListEntry[] {
    const seen = new Set<string>();
    return options.map((option) => {
        const value = typeof option === 'string' ? option : option.value;
        if (seen.has(value)) {
            throw new Error('virtualScroll: duplicate value "' + value + '" in items.');
        }
        seen.add(value);
        return new UiVirtualListEntry(option, listId);
    });
}

/**
 * Signals keyboard navigation to the virtual window. After manual scrolling, pressing Home or End
 * again reveals the active row even if the highlight has not changed. The list owns that
 * highlight.
 */
export class UiVirtualNavigation {
    private readonly revision = signal(0);

    /**
     * Reads the existing highlight without copying selection state.
     * @param highlighted Root highlight signal after filtering.
     */
    constructor(private readonly highlighted: WritableSignal<string | null>) {}

    /**
     * Changes the target or requests that the current row be brought back into view.
     */
    move(id: string | null): void {
        if (id !== null && this.highlighted() === id) {
            this.revision.update((value) => value + 1);
        } else {
            this.highlighted.set(id);
        }
    }

    /**
     * Tracks both movement and repeated commands for the same row.
     */
    target(): string | null {
        this.revision();
        return this.highlighted();
    }
}

/**
 * A rendered row and its position in the full filtered list.
 */
interface VirtualRow {
    readonly entry: UiVirtualListEntry;
    readonly index: number;
}

/**
 * Renders fixed-pitch rows directly inside a listbox. A CSS probe accounts for rem units, zoom,
 * and density. The server and initial client render use identical bounds. The list retains its
 * filter, highlight, and form value. A value index locates the active row without encoding
 * offscreen options.
 */
export class UiVirtualListWindow {
    readonly pitch: Signal<number>;
    readonly rows: Signal<readonly VirtualRow[]>;
    readonly extent: Signal<number>;

    /**
     * Tracks scrolling and resizing for one view in the browser once the probe exists. The view
     * owns all subscriptions.
     * @param list Scrollable listbox host.
     * @param probe CSS reference for row height including the gap.
     * @param entries Filtered rows in source order.
     * @param highlighted Active logical row, even outside the window.
     * @param fallbackPitch Initial row pitch in pixels before measurement.
     */
    constructor(
        list: HTMLElement,
        probe: () => ElementRef<HTMLElement> | undefined,
        entries: () => readonly UiVirtualListEntry[],
        highlighted: () => string | null,
        fallbackPitch: number,
    ) {
        const overscan = 4;
        const height = signal(320);
        const offset = signal(0);
        const pitch = signal(fallbackPitch);
        this.pitch = pitch.asReadonly();
        this.extent = computed(() => entries().length * pitch());
        this.rows = computed(() => {
            const options = entries();
            const start = Math.max(0, Math.floor(offset() / pitch()) - overscan);
            const end = Math.ceil((offset() + height()) / pitch()) + overscan;
            return options.slice(start, end).map((entry, index) => ({ entry, index: start + index }));
        });
        const positions = computed(() => new UiListIndex(entries()));

        afterRenderEffect((cleanup) => {
            const sample = probe()?.nativeElement;
            const view = list.ownerDocument.defaultView;
            if (!sample || !view) return;

            /**
             * Client height includes padding. Retain fractional row spacing and ignore transforms
             * from portal animations.
             */
            const measure = (): void => {
                const style = view.getComputedStyle(list);
                const padding = (Number.parseFloat(style.paddingTop) || 0) +
                    (Number.parseFloat(style.paddingBottom) || 0);
                const cssHeight = view.getComputedStyle(sample).height;
                // Detached elements can still report lengths in rem or calc() expressions.
                const measured = cssHeight.endsWith('px') ? Number.parseFloat(cssHeight) : 0;
                if (Number.isFinite(measured) && measured > 0) pitch.set(measured);
                if (list.clientHeight > padding) height.set(list.clientHeight - padding);
            };
            /**
             * Manual scrolling shifts the window without moving the logical highlight.
             */
            const scroll = (): void => offset.set(Math.max(0, list.scrollTop));
            const observer = view.ResizeObserver ? new view.ResizeObserver(measure) : null;
            observer?.observe(sample);
            observer?.observe(list);
            list.addEventListener('scroll', scroll, { passive: true });
            cleanup(() => {
                observer?.disconnect();
                list.removeEventListener('scroll', scroll);
            });
            measure();
            scroll();
        });

        afterRenderEffect(() => {
            if (!probe()) return;
            const step = pitch();
            const viewport = height();
            const limit = Math.max(0, this.extent() - viewport);
            const active = highlighted();
            const indices = positions();
            const index = active === null ? undefined : indices.position(active);
            // An offset change alone must never undo wheel or touch scrolling.
            const before = untracked(offset);
            let next = Math.min(before, limit);
            if (index !== undefined) {
                const top = index * step;
                const bottom = top + step;
                if (top < next) next = top;
                else if (bottom > next + viewport) next = bottom - viewport;
            } else {
                next = 0;
            }
            if (before !== next || list.scrollTop !== next) {
                list.scrollTop = next;
                offset.set(Math.max(0, list.scrollTop));
            }
        });
    }
}
