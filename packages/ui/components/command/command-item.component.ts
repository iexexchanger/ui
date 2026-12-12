import {
    type AfterViewInit,
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    ElementRef,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    output,
    signal,
} from '@angular/core';
import type { OnDestroy } from '@angular/core';

import { cn, observeContentChanges, UiIdGenerator } from '../../utils';
import { UiCommandComponent } from './command.component';
import { UiCommandGroupComponent } from './command-group.component';

/**
 * Registers a command with its current value, availability, and group. Changing the parent group ID
 * updates filtering without recreating the item.
 */
@Component({
    selector: 'ui-command-item',
    template: `<ng-content />`,
    host: {
        'data-slot': 'command-item',
        'role': 'option',
        '[id]': 'itemId()',
        '[attr.aria-posinset]': 'optionPosition()',
        '[attr.aria-setsize]': 'optionSetSize()',
        '[attr.aria-disabled]': 'disabled() ? "true" : null',
        '[attr.aria-selected]': 'command.isItemHighlighted(itemId()) ? "true" : "false"',
        '[attr.data-disabled]': 'disabled() ? "true" : null',
        '[attr.data-selected]': 'command.isItemHighlighted(itemId()) ? "true" : null',
        '[style.display]': 'command.isItemVisible(itemId()) ? null : "none"',
        '[class]': 'hostClass()',
        '(pointerenter)': 'onPointerEnter()',
        '(click)': 'onClick()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandItemComponent implements AfterViewInit, OnDestroy {

    /**
     * Root command list component.
     */
    protected readonly command = inject(UiCommandComponent);

    /**
     * Parent group.
     */
    private readonly parentGroup = inject(UiCommandGroupComponent, {
        optional: true,
    });

    /**
     * Host DOM element.
     */
    private readonly hostElement = inject(ElementRef<HTMLElement>).nativeElement;

    /** Cancels deferred registration if the item disappears during the same pass. */
    private readonly destroyRef = inject(DestroyRef);
    /** Tracks DOM text only when no explicit `value` is provided. */
    private readonly contentValue = signal<string | null>(null);

    /**
     * Internal item ID.
     */
    protected readonly fallbackId = inject(UiIdGenerator).getId('ui-command-item-');

    /**
     * Stable identity for a virtual row. Projected items use their component's local ID.
     */
    readonly optionId = input<string | null>(null);
    /**
     * One-based position in the complete filtered result.
     */
    readonly optionPosition = input<number | null>(null);
    /**
     * Total row count, including rows outside the rendered window.
     */
    readonly optionSetSize = input<number | null>(null);
    protected readonly itemId = computed(() => this.optionId() ?? this.fallbackId);

    /**
     * Explicit item value.
     */
    readonly value = input<string | null>(null);

    /**
     * Additional search keywords.
     */
    readonly keywords = input<readonly string[]>([]);

    /**
     * Whether the item is disabled.
     */
    readonly disabled = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Emits the resolved item value on selection.
     */
    readonly selected = output<string>();

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved item classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'relative flex cursor-default items-center gap-2 rounded-sm px-2 py-1.5 text-sm outline-hidden select-none',
            '[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0',
            'data-[selected=true]:bg-accent data-[selected=true]:text-accent-foreground',
            'data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50',
            this.className(),
        );
    });

    public constructor() {
        afterRenderEffect((onCleanup) => {
            if (this.value()?.trim()) {
                return;
            }
            const synchronize = (): void => {
                this.contentValue.set((this.hostElement.textContent ?? '').trim().replace(/\s+/g, ' '));
            };
            synchronize();
            const stop = observeContentChanges(this.hostElement, synchronize);
            if (stop) {
                onCleanup(stop);
            }
        });
    }

    /**
     * Registers the rendered element after the current Angular pass. Accessor functions keep its
     * inputs and group reactive.
     */
    public ngAfterViewInit(): void {
        // Register all children after this Angular pass. Otherwise each new item's bindings would
        // recompute the filter after every insertion, even with a Map-backed registry.
        queueMicrotask(() => {
            if (this.destroyRef.destroyed) {
                return;
            }

            this.command.registerItem({
                id: this.itemId(),
                element: this.hostElement,
                value: () => this.getResolvedValue(),
                keywords: () => [...this.keywords()],
                disabled: () => this.disabled(),
                groupId: () => this.parentGroup?.getGroupId() ?? null,
                select: () => this.selectSelf(),
            });
        });
    }

    /**
     * Unregisters the row immediately on removal, including when it leaves the virtual list's
     * buffer.
     */
    public ngOnDestroy(): void {
        this.command.unregisterItem(this.itemId());
    }

    /**
     * Highlights a standard row on pointer entry. Virtual scrolling also fires pointerenter when a
     * new row replaces the one beneath a stationary cursor.
     */
    protected onPointerEnter(): void {
        if (this.disabled() || this.command.virtualScroll()) {
            return;
        }

        this.command.setHighlightedItem(this.itemId());
    }

    /**
     * Selects the clicked item.
     */
    protected onClick(): void {
        this.selectSelf();
    }

    /**
     * Selects this item.
     */
    public selectSelf(): void {
        if (this.disabled() || !this.command.isItemVisible(this.itemId())) {
            return;
        }

        this.selected.emit(this.getResolvedValue());
    }

    /**
     * Returns the explicit input value or falls back to the element's `textContent`.
     */
    private getResolvedValue(): string {
        const explicitValue = this.value();

        if (typeof explicitValue === 'string' && explicitValue.trim().length > 0) {
            return explicitValue.trim();
        }

        return this.contentValue() ?? (this.hostElement.textContent ?? '').trim().replace(/\s+/g, ' ');
    }
}
