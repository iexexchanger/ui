import { computed, Directive, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Styles the native table header section without extra elements or role changes. Callers control
 * attributes and projected rows.
 */
@Directive({
    selector: 'thead[uiTableHeader]',
    host: {
        'data-slot': 'table-header',
        '[class]': 'hostClasses()',
    },
})
export class UiTableHeaderDirective {
    /**
     * Custom classes override the default utilities. Use standard CSS utilities to control column
     * width and text wrapping.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Applies classes directly to the native table element.
     */
    protected readonly hostClasses = computed<string>(() =>
        cn('[&>tr]:border-b', this.className()),
    );
}
