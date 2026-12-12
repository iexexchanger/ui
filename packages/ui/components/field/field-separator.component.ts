import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Separates form sections with a line and an optional centered label. The projection stays mounted
 * so dynamic text needs no MutationObserver. CSS hides empty labels to keep the line continuous.
 */
@Component({
    selector: 'ui-field-separator',
    template: `
        <span role="separator" aria-orientation="horizontal" class="absolute inset-x-0 top-1/2 h-px bg-border"></span>
        <span data-slot="field-separator-content"
            class="relative mx-auto block w-fit max-w-full bg-background px-2 text-center text-muted-foreground empty:hidden"><ng-content /></span>
    `,
    host: {
        'data-slot': 'field-separator',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFieldSeparatorComponent {
    /**
     * Additional classes for positioning the separator inside FieldGroup.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Maintains a 20 px line height and offsets neighboring group spacing. A minimum height allows
     * long labels to wrap.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'relative -my-2 block min-h-5 w-full text-sm group-data-[variant=outline]/field-group:-mb-2',
            this.className(),
        );
    });
}
