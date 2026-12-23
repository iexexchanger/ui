import {
    ChangeDetectionStrategy,
    Component,
    Injector,
    afterNextRender,
    computed,
    inject,
    input,
    output,
} from '@angular/core';
import { serializeColumns, type TableColumn } from './data-table.columns';
import type { UiDataTableColumnState, UiDataTableLabels } from './data-table.types';

/**
 * Supports native Tab navigation to hide, resize, reorder, or repin columns. Reordering stays
 * within the current pinned group.
 * @internal UiDataTableComponent owns the state and public API.
 */
@Component({
    selector: 'ui-data-table-settings',
    styleUrls: ['./data-table-controls.scss', './data-table-settings.component.scss'],
    template: `
        <details #details (keydown.escape)="closeSettings($event, details, trigger)">
            <summary #trigger data-slot="data-table-columns" [title]="labels().columns">
                <svg aria-hidden="true" viewBox="0 0 24 24">
                    <rect x="3" y="5" width="18" height="14" rx="2" />
                    <path d="M9 5v14m6-14v14" />
                </svg>
                <span class="truncate">{{ labels().columns }}</span>
                <svg aria-hidden="true" viewBox="0 0 24 24" class="arrow">
                    <path d="m6 9 6 6 6-6" />
                </svg>
            </summary>
            <div class="columns" data-slot="data-table-settings">
                @for (column of columns(); track column.id; let index = $index) {
                    <div class="option">
                        <label class="visibility">
                            <input
                                type="checkbox"
                                class="table-check"
                                [attr.data-visibility]="column.id"
                                [checked]="!column.hidden"
                                [disabled]="
                                    column.definition.hideable === false ||
                                    (lastVisible() && !column.hidden)
                                "
                                (change)="update(index, { hidden: !column.hidden })"
                            />
                            <span class="truncate">{{ column.definition.header }}</span>
                        </label>
                        <div class="order" (keydown)="undoMove($event, index, before, after)">
                            <button
                                type="button"
                                [attr.aria-label]="labels().before + ' ' + column.definition.header"
                                #before
                                [attr.data-move-before]="column.id"
                                [disabled]="!canMove(index, -1)"
                                (click)="move(index, -1, before, after)"
                            >
                                <svg aria-hidden="true" viewBox="0 0 24 24">
                                    <path d="M12 20V4m-6 6 6-6 6 6" />
                                </svg>
                            </button>
                            <button
                                type="button"
                                [attr.aria-label]="labels().after + ' ' + column.definition.header"
                                #after
                                [attr.data-move-after]="column.id"
                                [disabled]="!canMove(index, 1)"
                                (click)="move(index, 1, before, after)"
                            >
                                <svg aria-hidden="true" viewBox="0 0 24 24">
                                    <path d="M12 4v16m-6-6 6 6 6-6" />
                                </svg>
                            </button>
                        </div>
                        <label class="resize">
                            <input
                                #width
                                type="range"
                                [disabled]="column.minWidth === column.maxWidth"
                                [style.--filled]="widthPercent(column)"
                                [attr.data-resize]="column.id"
                                [attr.aria-label]="labels().width + ' ' + column.definition.header"
                                [min]="column.minWidth"
                                [max]="column.maxWidth"
                                [value]="column.width"
                                (input)="update(index, { width: width.valueAsNumber })"
                            />
                            <span>{{ column.width }} px</span>
                        </label>
                        <span class="table-choice">
                            <select
                                #pin
                                [attr.data-pin]="column.id"
                                [attr.aria-label]="labels().pin + ' ' + column.definition.header"
                                [value]="column.pin ?? ''"
                                (change)="pinColumn(index, pin.value)"
                            >
                                <option value="">{{ labels().unpinned }}</option>
                                <option value="start">{{ labels().start }}</option>
                                <option value="end">{{ labels().end }}</option>
                            </select>
                        </span>
                    </div>
                }
            </div>
        </details>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDataTableSettingsComponent<T> {
    readonly columns = input.required<readonly TableColumn<T>[]>();
    readonly labels = input.required<UiDataTableLabels>();
    readonly changed = output<readonly UiDataTableColumnState[]>();
    private readonly injector = inject(Injector);
    private lastMove: {
        readonly order: readonly string[];
        readonly index: number;
        readonly step: number;
    } | null = null;
    protected readonly lastVisible = computed(
        () => this.columns().filter((column) => !column.hidden).length === 1,
    );

    /**
     * Closes the expanded panel and returns focus to its summary. Respects events already handled
     * by nested controls. When collapsed, leaves Escape available to an enclosing dialog or other
     * parent.
     *
     * @param event Keyboard event within settings.
     * @param panel Native disclosure with the current open state.
     * @param trigger Summary that remains available after dismissal.
     */
    protected closeSettings(event: Event, panel: HTMLDetailsElement, trigger: HTMLElement): void {
        if (!panel.open || event.defaultPrevented) {
            return;
        }
        event.preventDefault();
        event.stopPropagation();
        panel.open = false;
        trigger.focus();
    }

    /**
     * Computes the filled portion of the slider without measuring the DOM.
     * @param column Normalized limits and selected column width.
     * @returns A CSS percentage or zero for fixed-width columns.
     */
    protected widthPercent(column: TableColumn<T>): string {
        const range = column.maxWidth - column.minWidth;
        return range ? ((column.width - column.minWidth) / range) * 100 + '%' : '0%';
    }

    /**
     * Emits one serializable snapshot while preserving unchanged properties.
     * @param index Position in settings, including hidden columns.
     * @param patch Changed settings only.
     */
    protected update(index: number, patch: Partial<Omit<UiDataTableColumnState, 'id'>>): void {
        const next = serializeColumns(this.columns());
        next[index] = { ...next[index], ...patch };
        this.changed.emit(next);
    }

    /**
     * Maps the native select value to a supported logical edge.
     */
    protected pinColumn(index: number, value: string): void {
        this.update(index, { pin: value === 'start' || value === 'end' ? value : null });
    }

    /**
     * Restricts moves to the same group so an arrow key cannot inadvertently unpin a neighboring
     * column.
     */
    protected canMove(index: number, step: number): boolean {
        return this.columns()[index + step]?.pin === this.columns()[index].pin;
    }

    /**
     * Moves a column one position within the same pinned group. Keep focus on an enabled move
     * control when the active button reaches an edge or loses focus during DOM reordering.
     */
    protected move(
        index: number,
        step: number,
        before: HTMLButtonElement,
        after: HTMLButtonElement,
    ): void {
        if (!this.canMove(index, step)) return;
        const next = serializeColumns(this.columns());
        const [moved] = next.splice(index, 1);
        next.splice(index + step, 0, moved);
        this.lastMove = { order: next.map((column) => column.id), index: index + step, step };
        const owner = before.ownerDocument;
        const active = owner.activeElement;
        this.changed.emit(next);
        if (active !== before && active !== after) return;
        afterNextRender(
            () => {
                if (owner.activeElement !== owner.body && owner.activeElement !== active) return;
                const preferred = active === before ? before : after;
                const fallback = preferred === before ? after : before;
                const target = preferred.disabled ? fallback : preferred;
                target.focus();
            },
            { injector: this.injector },
        );
    }

    /**
     * Ctrl/Cmd+Z on the moved column reverses the last local move. Validate current order and
     * group membership before applying the inverse so parent changes survive the undo.
     */
    protected undoMove(
        event: KeyboardEvent,
        index: number,
        before: HTMLButtonElement,
        after: HTMLButtonElement,
    ): void {
        const move = this.lastMove;
        if (
            !move ||
            move.index !== index ||
            event.defaultPrevented ||
            event.altKey ||
            event.shiftKey ||
            event.isComposing ||
            event.keyCode === 229 ||
            event.ctrlKey === event.metaKey ||
            event.key.toLowerCase() !== 'z'
        )
            return;
        const columns = this.columns();
        if (
            columns.length !== move.order.length ||
            columns.some((column, position) => column.id !== move.order[position]) ||
            !this.canMove(index, -move.step)
        )
            return;
        event.preventDefault();
        this.move(index, -move.step, before, after);
        this.lastMove = null;
    }
}
