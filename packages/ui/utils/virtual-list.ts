import {
    afterRenderEffect,
    computed,
    signal,
    untracked,
    type ElementRef,
    type Signal,
    type WritableSignal,
} from '@angular/core';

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
    readonly id: string;
    readonly groupId: string | null;

    /**
     * Encodes every code unit of the value into a unique HTML ID. The ID survives reordering and
     * query changes.
     * @param option Immutable source entry.
     * @param listId ID of this panel.
     */
    constructor(private readonly option: UiVirtualListOption, listId: string) {
        const value = this.value();
        const units: string[] = [];
        for (let index = 0; index < value.length; index++) {
            units.push(value.charCodeAt(index).toString(16));
        }
        this.id = listId + '-virtual-' + units.join('-');
        this.groupId = typeof option === 'string' ? null : option.group ?? null;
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
 * Checks value uniqueness and assigns IDs once per data change.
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
 * filter, highlight, and form value.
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
        const positions = computed(() => new Map(entries().map((entry, index) => [entry.id, index])));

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
            const index = active === null ? undefined : indices.get(active);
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
