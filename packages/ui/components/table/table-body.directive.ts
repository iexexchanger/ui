import { computed, Directive, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Styles the native table body without wrappers or role changes. Callers retain control of
 * attributes and projected rows.
 */
@Directive({
    selector: 'tbody[uiTableBody]',
    host: {
        'data-slot': 'table-body',
        '[class]': 'hostClasses()',
    },
})
export class UiTableBodyDirective {
    /**
     * Custom classes override the default utilities. Use standard CSS utilities to control column
     * width and text wrapping.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Applies classes directly to the native table element.
     */
    protected readonly hostClasses = computed<string>(() =>
        cn('[&>tr:last-child>td]:border-b-0 [&>tr:last-child>th]:border-b-0', this.className()),
    );
}
