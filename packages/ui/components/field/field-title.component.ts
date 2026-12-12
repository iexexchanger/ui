import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Names a setting without nesting another label. Suitable for cards inside a shared label and
 * groups using `aria-labelledby`. Any associated control can reference the title ID.
 */
@Component({
    selector: 'ui-field-title',
    template: `<ng-content />`,
    host: {
        'data-slot': 'field-label',
        'data-field-title': '',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFieldTitleComponent {

    /**
     * Additional title classes that override the defaults.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Matches label geometry without adding label semantics. `data-field-title` distinguishes this
     * heading from a native label. A width limit lets long text wrap inside FieldContent so
     * `fit-content` cannot stretch the card.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex w-fit min-w-0 max-w-full items-center gap-2 text-sm font-medium group-data-[disabled=true]/field:opacity-50',
            this.className(),
        );
    });
}
