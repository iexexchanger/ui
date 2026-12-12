import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Displays plain-text help linked to the control through `id` and `aria-describedby`. Logical
 * alignment supports RTL and long descriptions.
 */
@Component({
    selector: 'ui-field-description',
    template: `<ng-content />`,
    host: {
        'data-slot': 'field-description',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFieldDescriptionComponent {

    /**
     * Additional description styles, including custom spacing.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Aligns the description with the legend and adjacent control. Links remain distinguishable in
     * both themes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'block text-start text-sm leading-normal font-normal text-muted-foreground',
            'group-data-[orientation=horizontal]/field:text-balance [[data-variant=legend]+&]:-mt-1.5',
            'last:mt-0 nth-last-2:-mt-1',
            '[&>a]:underline [&>a]:underline-offset-4 [&>a:hover]:text-primary',
            this.className(),
        );
    });
}
