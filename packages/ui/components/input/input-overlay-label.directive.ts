import { Directive, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Displays a placeholder-like label inside an empty input. The label disappears on focus or
 * when the field has a value.
 *
 * Relies on `:placeholder-shown` and requires `placeholder=" "` on the input. Intended for
 * `input` elements only. A `select` does not support this behavior.
 *
 * A composite field can supply `--ui-input-content-padding-end` to reserve space for inline
 * buttons. A standalone input uses its own padding.
 */
@Directive({
    selector: 'label[uiInputOverlayLabel]',
    host: {
        'data-slot': 'input-overlay-label',
        '[class]': 'hostClasses()',
    },
})
export class UiInputOverlayLabelDirective {
    /**
     * Static classes supplied in the caller's template.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Final CSS classes for the label.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            'pointer-events-none absolute start-[var(--ui-input-padding-x,0.75rem)] end-[var(--ui-input-content-padding-end,var(--ui-input-padding-x,0.75rem))] top-1/2 z-[1] -translate-y-1/2 truncate text-base text-muted-foreground transition-[opacity,translate] duration-150 motion-reduce:transition-none md:text-[length:var(--ui-input-font-size,0.875rem)]',
            'peer-focus:opacity-0 peer-focus:-translate-y-1',
            'peer-[:not(:placeholder-shown)]:opacity-0 peer-[:not(:placeholder-shown)]:-translate-y-1',
            this.className(),
        );
    });
}
