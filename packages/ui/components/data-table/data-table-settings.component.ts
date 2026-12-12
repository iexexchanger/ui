import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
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
                        <div class="order">
                            <button
                                type="button"
                                [attr.aria-label]="labels().before + ' ' + column.definition.header"
                                [attr.data-move-before]="column.id"
                                [disabled]="!canMove(index, -1)"
                                (click)="move(index, -1)"
                            >
                                <svg aria-hidden="true" viewBox="0 0 24 24">
                                    <path d="M12 20V4m-6 6 6-6 6 6" />
                                </svg>
                            </button>
                            <button
                                type="button"
                                [attr.aria-label]="labels().after + ' ' + column.definition.header"
                                [attr.data-move-after]="column.id"
                                [disabled]="!canMove(index, 1)"
                                (click)="move(index, 1)"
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
     * Moves a column while preserving its settings and Angular row identity.
     */
    protected move(index: number, step: number): void {
        if (this.canMove(index, step)) {
            const next = serializeColumns(this.columns());
            const [moved] = next.splice(index, 1);
            next.splice(index + step, 0, moved);
            this.changed.emit(next);
        }
    }
}
