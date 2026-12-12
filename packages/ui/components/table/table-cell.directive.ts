import { computed, Directive, input } from '@angular/core';
import { cn } from '../../utils';
import type { UiTableAlign } from './table.types';
import { tableAlignmentClasses } from './table.variants';

/**
 * Styles a native data cell while preserving its role, attributes, and projected content. Adds no
 * wrapper.
 */
@Directive({
    selector: 'td[uiTableCell]',
    host: {
        'data-slot': 'table-cell',
        '[class]': 'hostClasses()',
    },
})
export class UiTableCellDirective {
    /**
     * Custom classes override the default utilities. Use standard CSS utilities to control column
     * width and text wrapping.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Logical `start` and `end` follow text direction. `numeric` pairs end alignment with
     * `tabular-nums`. Explicit classes take precedence.
     */
    readonly align = input<UiTableAlign>('start');

    /**
     * Applies classes directly to the native table element.
     */
    protected readonly hostClasses = computed<string>(() =>
        cn(
            'border-b border-border px-3 py-[var(--ui-table-cell-padding-y,0.5rem)] align-middle',
            tableAlignmentClasses(this.align()),
            this.className(),
        ),
    );
}
