import { Directive, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Keeps a native multiline field inside the Input Group border.
 *
 * Supporting browsers use `field-sizing: content` to grow with the text. Other browsers use `rows`
 * and a 64 px minimum height. Callers can add CDK autosizing or limit height with custom classes.
 * A separate `data-input-group-control` preserves group focus and disabled styles alongside form
 * directives.
 */
@Directive({
    selector: 'textarea[uiInputGroupTextarea]',
    host: {
        'data-slot': 'input-group-control',
        'data-input-group-control': '',
        '[class]': 'hostClasses()',
    },
})
export class UiInputGroupTextareaDirective {
    /**
     * Applies custom height, font, scrolling, and resize behavior directly to the textarea without
     * a wrapper.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Gives the multiline control its own scroll area while the group owns the border and focus
     * ring. Preserves native validation.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            'flex field-sizing-content min-h-16 w-full min-w-0 flex-1 resize-none rounded-none border-0 bg-transparent px-[var(--ui-input-padding-x,0.75rem)] py-[max(var(--ui-input-padding-y,0.5rem),0.5rem)] text-base shadow-none outline-none ring-0 md:text-[length:var(--ui-input-font-size,0.875rem)]',
            'placeholder:text-muted-foreground focus-visible:ring-0 disabled:cursor-not-allowed disabled:opacity-100 disabled:bg-transparent aria-invalid:ring-0 dark:bg-transparent dark:disabled:bg-transparent',
            this.className(),
        );
    });
}
