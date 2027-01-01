import { isUiReplay } from '../../utils/activation';
import { revealListItem } from '../../utils/scroll-list-item';
import {
    createVirtualEntries,
    refineListSearch,
    UiListIndex,
    UiVirtualListEntry,
    UiVirtualNavigation,
} from '../../utils/virtual-list';
import { UiProjectedListOrder } from '../../utils/virtual-order';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    input,
    inject,
    linkedSignal,
    model,
    output,
    untracked,
} from '@angular/core';

import { cn, UiItemRegistry, UiIdGenerator } from '../../utils';
import type { UiCommandFilterFn, UiCommandOption } from './command.types';

/**
 * Normalizes text for searching and comparison.
 *
 * @param value Original string.
 * @returns Normalized string.
 */
function normalizeCommandText(value: string | null | undefined): string {
    return (value ?? '').trim().toLowerCase();
}

/**
 * Registered command item.
 */
interface UiRegisteredCommandItem {
    /**
     * Internal item ID.
     */
    readonly id: string;

    /**
     * Item's DOM element.
     */
    readonly element: HTMLElement;

    /**
     * Current item value.
     */
    readonly value: () => string;

    /**
     * Search keywords for the item.
     */
    readonly keywords: () => string[];

    /**
     * Whether the item is disabled.
     */
    readonly disabled: () => boolean;

    /**
     * Current group ID. An accessor tracks input changes, while a static value supports existing
     * manual registrations.
     */
    readonly groupId: string | null | (() => string | null);

    /**
     * Selects the item.
     */
    readonly select: () => void;
}

/**
 * Shared navigation entry. A logical row in a virtual list may have no DOM element until it scrolls
 * into view.
 */
type UiLogicalCommandItem = UiRegisteredCommandItem | UiVirtualListEntry;

/**
 * Captures the field and query at keydown. A parent can replace the search model before
 * Angular renders, even if the field never loses focus.
 */
interface PendingCommandEnter {
    readonly field: HTMLInputElement;
    readonly query: string;
}

/**
 * Supports command search and keyboard selection with or without a dialog. Filters by value and
 * keywords, highlights the first enabled item, and tracks group ID changes without recreating
 * items. With `virtualScroll`, navigation covers every filtered result regardless of viewport size.
 */
@Component({
    selector: 'ui-command',
    template: `<ng-content />`,
    styles: [`
        :host {
            display: flex;
        }
    `],
    exportAs: 'uiCommand',
    host: {
        'data-slot': 'command',
        '[class]': 'hostClass()',
        '(focusout)': 'pendingEnter = null',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandComponent {

    private readonly hostElement = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly destroyRef = inject(DestroyRef);
    private readonly listId = `${inject(UiIdGenerator).getId('ui-command-')}-list`;

    /**
     * Filters rows locally by default. Set to false when the parent supplies the results.
     * Enter then waits for projected rows from the current render. For remote searches,
     * clear or disable outdated rows while the next request is pending.
     */
    readonly shouldFilter = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Whether keyboard navigation wraps at the ends.
     */
    readonly loop = input(true, {
        transform: booleanAttribute,
    });

    /**
     * Custom filter callback.
     */
    readonly filter = input<UiCommandFilterFn | null>(null);

    /**
     * Current search text. Supports `[(search)]`.
     */
    readonly search = model<string>('');

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Registered items.
     */
    private readonly itemRegistry = new UiItemRegistry<UiRegisteredCommandItem>();

    /**
     * Complete dataset for `virtualScroll`. Standard lists use projected `ui-command-item`
     * components.
     */
    readonly items = input<readonly UiCommandOption[]>([]);

    /**
     * Mounts only the visible window of fixed-height rows from `items`.
     */
    readonly virtualScroll = input(false, { transform: booleanAttribute });

    /**
     * Emits the original value of the selected virtual command.
     */
    readonly selected = output<string>();

    /**
     * Resolved classes for the root.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex h-full w-full flex-col overflow-hidden rounded-md bg-popover text-popover-foreground',
            this.className(),
        );
    });

    /**
     * The logical collection is independent of mounted rows. Scrolling preserves row order and does
     * not rebuild the search index.
     */
    private readonly logicalItems = computed<readonly UiLogicalCommandItem[]>(() =>
        this.virtualScroll()
            ? createVirtualEntries(this.items(), this.listId)
            : this.itemRegistry.items(),
    );
    /**
     * Exclude the query from the index key. Precomputed text still supports phrases spanning values
     * and keywords without repeated normalization.
     */
    private readonly searchIndex = computed(() => this.logicalItems().map((item) => ({
        item,
        text: [
            item.value(),
            ...item.keywords(),
            ...(item instanceof UiVirtualListEntry ? [item.label(), item.groupId] : []),
        ].map(normalizeCommandText).filter(Boolean).join(' '),
    })));
    private readonly normalizedSearch = computed(() => normalizeCommandText(this.search()));
    private readonly defaultMatches = refineListSearch(
        this.searchIndex,
        this.normalizedSearch,
        ({ text }, query) => text.includes(query),
    );
    private readonly navigationOrder = new UiProjectedListOrder<UiRegisteredCommandItem>();

    /**
     * Custom filters receive original metadata and the normalized query, including an empty query.
     * By default an empty query shows all items.
     */
    private readonly visibleItems = computed<readonly UiLogicalCommandItem[]>(() => {
        const items = this.logicalItems();
        if (!this.shouldFilter()) return items;
        const search = this.normalizedSearch();
        const filter = this.filter();
        if (filter) {
            return items.filter((item) => filter(item.value(), search, item.keywords()) > 0);
        }
        if (!search) return items;
        return this.defaultMatches().map(({ item }) => item);
    });

    /**
     * Items available for keyboard navigation.
     */
    private readonly navigableItems = computed<readonly UiLogicalCommandItem[]>(() => {
        return this.visibleItems().filter((item) => !item.disabled());
    });

    /** Build the indexes once per filter change instead of once per rendered item. */
    private readonly visibleIds = computed(() => new UiListIndex(this.visibleItems()));
    private readonly visibleGroups = computed<ReadonlySet<string | null>>(
        () =>
            new Set(
                this.visibleItems().map((item) =>
                    typeof item.groupId === 'function' ? item.groupId() : item.groupId,
                ),
            ),
    );
    private readonly navigableById = computed(() => new UiListIndex(this.navigableItems()));

    /**
     * Mounted registrations and the full collection have different lifetimes. Virtual rows retain
     * their order and positions in the filtered result.
     */
    private readonly virtualItems = computed(() =>
        this.visibleItems().filter((item) => item instanceof UiVirtualListEntry),
    );
    private readonly projectedNavigable = computed(() =>
        this.navigableItems().filter((item) => 'element' in item),
    );

    /**
     * Keep a manual highlight while the item remains available after filtering or deletion. Resolve
     * the first item lazily from current DOM order because tracking can move nodes without changing
     * registration order. The snapshot adds no reactive dependencies and runs once for the list.
     */
    private readonly highlightedItemId = linkedSignal<
        UiListIndex<UiLogicalCommandItem>,
        string | null
    >({
        source: this.navigableById,
        computation: (items, previous) => {
            const previousId = previous?.value;
            return previousId != null && items.has(previousId)
                ? previousId
                : untracked(() => this.getNavigableItemsInDomOrder()[0]?.id ?? null);
        },
    });

    private readonly keyboardNavigation = new UiVirtualNavigation(this.highlightedItemId);

    /**
     * Tracks the query that produced the current projected rows, which can lag behind input.
     */
    private renderedSearch = '';
    /**
     * Losing focus cancels Enter even if a dialog immediately restores the same field.
     */
    protected pendingEnter: PendingCommandEnter | null = null;

    /**
     * Resolves pending keyboard selection after the parent has filtered projected rows. Scroll
     * only when the highlight changes. Virtual lists manage their own scrolling.
     */
    public constructor() {
        afterRenderEffect(() => {
            if (this.virtualScroll() || this.shouldFilter()) {
                this.pendingEnter = null;
                return;
            }
            this.renderedSearch = this.search();
            const pending = this.pendingEnter;
            if (pending) {
                // Registration runs in microtasks queued by each new row's ngAfterViewInit.
                queueMicrotask(() => this.commitPendingEnter(pending));
            }
        });
        afterRenderEffect(() => {
            if (this.virtualScroll()) return;
            const highlightedId = this.highlightedItemId();
            const element = highlightedId === null ? undefined : this.itemRegistry.get(highlightedId)?.element;
            if (element) {
                revealListItem(element, 'command-list');
            }
        });
    }

    /** Links the search input to the list it controls. */
    public getListId(): string {
        return this.listId;
    }

    /**
     * Virtual data can outlive the list container. Associate the input only with mounted results
     * available to the user.
     */
    public getAriaControls(): string | null {
        if (this.virtualScroll() && !this.itemRegistry.items().length) return null;
        return this.hasVisibleItems() ? this.listId : null;
    }

    /**
     * Returns the logical ID for viewport positioning. `getActiveDescendantId` also verifies that
     * the input's active row exists in the DOM.
     */
    public getHighlightedItemId(): string | null {
        return this.keyboardNavigation.target();
    }

    /**
     * Passes all matching rows to the container before windowing.
     */
    public getVirtualItems(): readonly UiVirtualListEntry[] {
        return this.virtualItems();
    }

    /**
     * Removes references to rows that leave the viewport during manual scrolling.
     */
    public getActiveDescendantId(): string | null {
        const id = this.highlightedItemId();
        return id && (!this.virtualScroll() || this.itemRegistry.get(id)) ? id : null;
    }

    /**
     * Executes only enabled commands in the current results. Resolves the value by ID even if the
     * row moved during an update.
     */
    public selectVirtualItem(id: string): void {
        const item = this.navigableById().get(id);
        if (item instanceof UiVirtualListEntry) this.selected.emit(item.value());
    }

    /**
     * Registers a command item.
     *
     * @param item Item data to register.
     */
    public registerItem(item: UiRegisteredCommandItem): void {
        this.itemRegistry.register(item);
    }

    /**
     * Removes a registered item.
     *
     * @param id Internal item ID.
     */
    public unregisterItem(id: string): void {
        this.itemRegistry.unregister(id);
        this.navigationOrder.reset();
    }

    /**
     * Returns the current search text.
     */
    public getSearchValue(): string {
        return this.search();
    }

    /**
     * Cancels pending selection on edits. A duplicate input after composition ends
     * still represents the same query.
     *
     * @param value New query.
     */
    public setSearchValue(value: string): void {
        if (value !== this.search()) {
            this.pendingEnter = null;
        }
        this.search.set(value);
    }

    /**
     * Whether any items are visible.
     */
    public hasVisibleItems(): boolean {
        return this.visibleItems().length > 0;
    }

    /**
     * Checks for visible items in a group.
     *
     * @param groupId Group ID.
     * @returns True if at least one item is visible.
     */
    public hasVisibleItemsInGroup(groupId: string): boolean {
        return this.visibleGroups().has(groupId);
    }

    /**
     * Checks item visibility.
     *
     * @param itemId Item ID.
     * @returns True if the item passes the filter.
     */
    public isItemVisible(itemId: string): boolean {
        return this.visibleIds().has(itemId);
    }

    /**
     * Checks the current highlight.
     *
     * @param itemId Item ID.
     * @returns True if this item is highlighted.
     */
    public isItemHighlighted(itemId: string): boolean {
        return this.highlightedItemId() === itemId;
    }

    /**
     * Highlights a command.
     *
     * @param itemId ID of the command to highlight.
     */
    public setHighlightedItem(itemId: string): void {
        if (this.highlightedItemId() === itemId || !this.navigableById().has(itemId)) {
            return;
        }

        this.highlightedItemId.set(itemId);
    }

    /**
     * Handles navigation keys in the input. Leaves editing shortcuts, system modifiers, and IME
     * composition to the browser. A replayed key predates the current results and must not
     * activate a command from a later search.
     *
     * @param event Keyboard event from the input.
     */
    public onInputKeydown(event: KeyboardEvent): void {
        if (isUiReplay(event)) return;
        if (this.virtualScroll() && !this.getAriaControls()) return;
        // Enter confirms IME composition before it can execute a command.
        if (event.defaultPrevented || event.isComposing || event.keyCode === 229
            || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) {
            return;
        }
        switch (event.key) {
            case 'ArrowDown':
                event.preventDefault();
                this.moveHighlightedItem(1);
                return;

            case 'ArrowUp':
                event.preventDefault();
                this.moveHighlightedItem(-1);
                return;

            case 'Home':
                event.preventDefault();
                this.highlightFirstItem();
                return;

            case 'End':
                event.preventDefault();
                this.highlightLastItem();
                return;

            case 'Enter':
                if (
                    !this.shouldFilter() &&
                    !this.virtualScroll() &&
                    this.renderedSearch !== this.search() &&
                    event.target instanceof HTMLInputElement
                ) {
                    event.preventDefault();
                    this.pendingEnter = { field: event.target, query: this.search() };
                    return;
                }
                if (!this.highlightedItemId()) {
                    return;
                }

                event.preventDefault();
                this.selectHighlightedItem();
                return;

            default:
                return;
        }
    }

    /**
     * Selects at most once for the committed query. An edit, blur or teardown in the same
     * frame must not apply the original keystroke to a different set of commands.
     */
    private commitPendingEnter(pending: PendingCommandEnter): void {
        if (this.destroyRef.destroyed || this.pendingEnter !== pending) {
            return;
        }
        this.pendingEnter = null;
        const { field, query } = pending;
        if (this.search() === query && field.value === query && field.matches(':focus:enabled')) {
            this.selectHighlightedItem();
        }
    }

    /**
     * Selects the highlighted item.
     */
    public selectHighlightedItem(): void {
        const highlightedId = this.highlightedItemId();

        if (!highlightedId) {
            return;
        }

        const item = this.navigableById().get(highlightedId);

        if (item instanceof UiVirtualListEntry) {
            this.selectVirtualItem(item.id);
        } else {
            item?.select();
        }
    }

    /**
     * Moves the highlight.
     *
     * @param step Signed number of positions to move.
     */
    private moveHighlightedItem(step: 1 | -1): void {
        const items = this.getNavigableItemsInDomOrder();

        if (items.length === 0) {
            this.keyboardNavigation.move(null);
            return;
        }

        const currentId = this.highlightedItemId();
        const currentIndex =
            this.virtualScroll() && currentId !== null
                ? (this.navigableById().position(currentId) ?? -1)
                : items.findIndex((item) => item.id === currentId);

        if (currentIndex === -1) {
            this.keyboardNavigation.move(items[0]?.id ?? null);
            return;
        }

        const nextIndex = currentIndex + step;

        if (this.loop()) {
            const loopedIndex = (nextIndex + items.length) % items.length;
            this.keyboardNavigation.move(items[loopedIndex]?.id ?? null);
            return;
        }

        const clampedIndex = Math.max(0, Math.min(items.length - 1, nextIndex));
        this.keyboardNavigation.move(items[clampedIndex]?.id ?? null);
    }

    /**
     * Highlights the first enabled item.
     */
    private highlightFirstItem(): void {
        this.keyboardNavigation.move(this.getNavigableItemsInDomOrder()[0]?.id ?? null);
    }

    /**
     * Highlights the last enabled item.
     */
    private highlightLastItem(): void {
        const items = this.getNavigableItemsInDomOrder();
        this.keyboardNavigation.move(items[items.length - 1]?.id ?? null);
    }

    /**
     * Refreshes list order when data or tracked nodes move. Only manual registrations outside the
     * list require pairwise comparison. Disconnected trees retain registration order.
     *
     * @returns Visible, enabled commands in current document order.
     */
    private getNavigableItemsInDomOrder(): readonly UiLogicalCommandItem[] {
        if (this.virtualScroll()) return this.navigableItems();
        const items = this.projectedNavigable();
        const list = this.hostElement.ownerDocument.getElementById(this.listId);
        return this.navigationOrder.read(items, list);
    }
}
