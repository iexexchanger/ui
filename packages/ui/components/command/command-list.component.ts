import { UiVirtualListWindow } from '../../utils/virtual-list';
import { UiCommandItemComponent } from './command-item.component';
import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    viewChild,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { UiCommandComponent } from './command.component';

/**
 * Scrollable command list. Exposes listbox semantics while options exist. The empty component
 * announces a search with no matches.
 */
@Component({
    selector: 'ui-command-list',
    imports: [UiCommandItemComponent],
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
                        <ui-command-item
                            [optionId]="row.entry.id"
                            [optionPosition]="row.index + 1"
                            [optionSetSize]="entries().length"
                            [value]="row.entry.value()"
                            [disabled]="row.entry.disabled()"
                            (pointermove)="onVirtualMove($event, row.entry.id)"
                            (selected)="command.selectVirtualItem(row.entry.id)"
                        >
                            <span class="block min-w-0 truncate">
                                @if (row.entry.groupId) {
                                    <span class="text-muted-foreground">{{ row.entry.groupId }} · </span>
                                }
                                {{ row.entry.label() }}
                            </span>
                        </ui-command-item>
                    </div>
                }
            </div>
        }
    `,
    styles: [`
        :host {
            display: block;
        }
        .virtual-track {
            position: relative;
            flex: none;
            overflow-anchor: none;
        }
        .virtual-probe {
            position: absolute;
            width: 1px;
            height: 2rem;
            visibility: hidden;
            pointer-events: none;
        }
        .virtual-row {
            position: absolute;
            inset-inline: 0;
            overflow: clip;
        }
        .virtual-row > ui-command-item {
            height: 100%;
        }
    `],
    host: {
        'data-slot': 'command-list',
        '[attr.role]': 'command.hasVisibleItems() ? "listbox" : null',
        '[id]': 'command.getListId()',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandListComponent {
    protected readonly command = inject(UiCommandComponent);
    private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    private readonly rowProbe = viewChild<ElementRef<HTMLElement>>('rowProbe');
    protected readonly virtual = computed(() => this.command.virtualScroll());
    protected readonly entries = computed(() => this.command.getVirtualItems());
    /**
     * Uses the actual container for the viewport. Before the first browser measurement, the initial
     * stride matches a standard row's height.
     */
    protected readonly viewport = new UiVirtualListWindow(
        this.element,
        this.rowProbe,
        this.entries,
        () => this.command.getHighlightedItemId(),
        32,
    );

    /**
     * Moves the highlight only on mouse or pen movement. Touch scrolling must neither select a row
     * nor snap back to the old highlight.
     */
    protected onVirtualMove(event: PointerEvent, id: string): void {
        if (event.pointerType !== 'touch') this.command.setHighlightedItem(id);
    }

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved list classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'max-h-[300px] overflow-x-hidden overflow-y-auto',
            this.className(),
        );
    });
}
