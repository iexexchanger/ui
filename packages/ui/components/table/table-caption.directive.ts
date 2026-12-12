import { computed, Directive, input } from '@angular/core';
import { cn } from '../../utils';

/**
 * Styles the native table caption without wrappers or role changes. Callers supply its attributes
 * and content.
 */
@Directive({
    selector: 'caption[uiTableCaption]',
    host: {
        'data-slot': 'table-caption',
        '[class]': 'hostClasses()',
    },
})
export class UiTableCaptionDirective {
    /**
     * Custom classes override the default utilities. Use standard CSS utilities to control column
     * width and text wrapping.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * Applies classes directly to the native table element.
     */
    protected readonly hostClasses = computed<string>(() =>
        cn('pt-4 text-sm text-muted-foreground', this.className()),
    );
}
