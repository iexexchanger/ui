import { UiVirtualListWindow } from '../../utils/virtual-list';
import { UiComboboxItemComponent } from './combobox-item.component';
import { ChangeDetectionStrategy, Component, ElementRef, afterNextRender, computed, input, inject, viewChild } from '@angular/core';
import type { OnDestroy } from '@angular/core';

import { cn } from '../../utils';
import { UI_COMBOBOX_CONTEXT } from './combobox.tokens';

/**
 * Scrollable list of projected or virtual options. Virtual rows report positions within the full
 * filtered results.
 */
@Component({
    selector: 'ui-combobox-list',
    imports: [UiComboboxItemComponent],
    template: `
        <ng-content />
        @if (virtual()) {
            <div class="virtual-track" [style.height.px]="viewport.extent()">
                <span #rowProbe class="virtual-probe" aria-hidden="true"></span>
                @for (row of viewport.rows(); track row.entry.id) {
                    <div
                        class="virtual-row"
                        [style.top.px]="row.index * viewport.pitch()"
                        [style.height.px]="viewport.pitch()"
                    >
                        <ui-combobox-item
                            [optionId]="row.entry.id"
                            [optionPosition]="row.index + 1"
                            [optionSetSize]="entries().length"
                            [value]="row.entry.value()"
                            [disabled]="row.entry.disabled()"
                            [label]="row.entry.label()"
                        >
                            <span class="block min-w-0 truncate">
                                @if (row.entry.groupId) {
                                    <span class="text-muted-foreground">{{ row.entry.groupId }} · </span>
                                }
                                {{ row.entry.label() }}
                            </span>
                        </ui-combobox-item>
                    </div>
                }
            </div>
        }
    `,
    styles: [
        `
            :host {
                display: flex;
                flex-direction: column;
                gap: var(--ui-list-gap, 0.125rem);
            }
            .virtual-track {
                position: relative;
                flex: none;
                overflow-anchor: none;
            }
            .virtual-probe {
                position: absolute;
                width: 1px;
                height: calc(var(--ui-option-height, 2.25rem) + var(--ui-list-gap, 0.125rem));
                visibility: hidden;
                pointer-events: none;
            }
            .virtual-row {
                position: absolute;
                inset-inline: 0;
                overflow: clip;
            }
        `,
    ],
    host: {
        'data-slot': 'combobox-list',
        role: 'listbox',
        '[attr.tabindex]': 'virtual() ? "-1" : null',
        '[attr.aria-activedescendant]': 'virtual() ? combobox.getActiveDescendantId?.() : null',
        '[id]': 'combobox.getContentId()',
        '[attr.aria-label]': 'combobox.getPlaceholder()',
        '[attr.aria-multiselectable]': 'combobox.isMultiple() ? "true" : null',
        '[class]': 'hostClass()',
        '[style.max-height]': 'resolvedMaxHeight()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiComboboxListComponent implements OnDestroy {
    protected readonly combobox = inject(UI_COMBOBOX_CONTEXT);
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly rowProbe = viewChild<ElementRef<HTMLElement>>('rowProbe');
    protected readonly virtual = computed(() => this.combobox.virtualScroll?.() ?? false);
    protected readonly entries = computed(() => this.combobox.getVirtualItems?.() ?? []);
    /**
     * Size the window to the actual container. Use the standard row height until the first client
     * measurement.
     */
    protected readonly viewport = new UiVirtualListWindow(
        this.element,
        this.rowProbe,
        this.entries,
        () => this.combobox.getHighlightedItemId?.() ?? null,
        38,
    );

    /**
     * Registers the list after client rendering, once `aria-controls` can reference the portal.
     */
    constructor() {
        afterNextRender(() => this.combobox.registerList?.(this.element));
    }

    /**
     * Clears the list reference when portal content changes.
     */
    ngOnDestroy(): void {
        this.combobox.unregisterList?.(this.element);
    }

    /**
     * Maximum list height.
     */
    readonly maxHeight = input<string | null>(null);

    /**
     * Looser density allows a taller list. Flex sizing still shrinks the list at the viewport edge
     * to keep search visible. An explicit `maxHeight` takes precedence.
     */
    protected readonly resolvedMaxHeight = computed(() => {
        const density = this.combobox.getDensity?.() ?? 'default';
        const height = density === 'compact' ? 252 : density === 'comfortable' ? 384 : 320;
        return this.maxHeight() ?? `min(${height}px, var(--available-height, ${height}px))`;
    });

    /**
     * Classes provided by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the option list.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'min-h-0 overflow-x-hidden overflow-y-auto overscroll-contain p-[var(--ui-list-padding,0.375rem)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden',
            this.className(),
        );
    });
}
