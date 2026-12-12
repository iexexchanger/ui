import { booleanAttribute, computed, Directive, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Styles a native row without a wrapper or role change. Keep the row highlighted while a nested
 * control is open. Selection remains independent and caller-controlled.
 */
@Directive({
    selector: 'tr[uiTableRow]',
    host: {
        'data-slot': 'table-row',
        '[attr.data-selected]': 'selected() ? "" : null',
        '[class]': 'hostClasses()',
    },
})
export class UiTableRowDirective {
    /**
     * Custom classes override the default utilities. Use standard CSS utilities to control column
     * width and text wrapping.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Caller-controlled highlighting adds no selection behavior. The row keeps native table
     * semantics without `tabindex` or `aria-selected`.
     */
    readonly selected = input(false, { transform: booleanAttribute });

    /**
     * Applies classes directly to the native table element.
     */
    protected readonly hostClasses = computed<string>(() =>
        cn(
            'border-border transition-colors motion-reduce:transition-none hover:bg-muted/50 has-aria-expanded:bg-muted/50 data-[selected]:bg-muted',
            this.className(),
        ),
    );
}
