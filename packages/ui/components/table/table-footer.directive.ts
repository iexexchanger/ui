import { computed, Directive, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Styles the native table footer without extra elements or role changes. Callers supply its
 * attributes and rows.
 */
@Directive({
    selector: 'tfoot[uiTableFooter]',
    host: {
        'data-slot': 'table-footer',
        '[class]': 'hostClasses()',
    },
})
export class UiTableFooterDirective {
    /**
     * Custom classes override the default utilities. Use standard CSS utilities to control column
     * width and text wrapping.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Applies classes directly to the native table element.
     */
    protected readonly hostClasses = computed<string>(() =>
        cn(
            'bg-muted/50 font-medium [&>tr>td]:border-t [&>tr>th]:border-t [&>tr:last-child>td]:border-b-0 [&>tr:last-child>th]:border-b-0',
            this.className(),
        ),
    );
}
