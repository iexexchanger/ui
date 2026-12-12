import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import type { UiFieldOrientation } from './field.types';

/**
 * Groups a label, control, description, and error for assistive technology. Vertical layout suits
 * narrow containers. Horizontal layout places the label beside the control. Responsive layout
 * follows the nearest FieldGroup, including in sidebars. The connected form owns the value and
 * validation.
 */
@Component({
    selector: 'ui-field',
    template: `<ng-content />`,
    host: {
        'data-slot': 'field',
        'role': 'group',
        '[attr.data-orientation]': 'orientation()',
        '[attr.data-invalid]': 'invalid() || dataInvalid() ? "true" : null',
        '[attr.data-disabled]': 'disabled() || dataDisabled() ? "true" : null',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFieldComponent {

    /**
     * Selects vertical, horizontal, or responsive layout. The 28 rem breakpoint uses FieldGroup
     * width independently of the browser viewport.
     */
    readonly orientation = input<UiFieldOrientation>('vertical');

    /**
     * Styles an invalid group. Also set `aria-invalid` on the control so assistive technology
     * announces the error on focus.
     */
    readonly invalid = input(false, { transform: booleanAttribute });

    /**
     * Styles unavailable labels. Disable actual controls through the form or a native fieldset.
     */
    readonly disabled = input(false, { transform: booleanAttribute });

    /**
     * Accepts Field's `data-invalid` convention. A bare attribute means true and `"false"` means
     * false.
     */
    readonly dataInvalid = input(false, { alias: 'data-invalid', transform: booleanAttribute });

    /**
     * Accepts `data-disabled` as a styling flag without changing the nested control's availability.
     */
    readonly dataDisabled = input(false, { alias: 'data-disabled', transform: booleanAttribute });

    /**
     * Additional classes that override the default layout.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Aligns labels, content, and small controls. Angular's nested input owns radio or checkbox
     * semantics, so layout uses the wrapper's `data-slot`.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'group/field flex w-full min-w-0 gap-2 data-[invalid=true]:text-destructive',
            this.orientation() === 'vertical' && 'flex-col *:w-full [&>.sr-only]:w-auto',
            this.orientation() === 'horizontal' && [
                'flex-row items-center has-[>[data-slot=field-content]]:items-start',
                '*:data-[slot=field-label]:flex-auto',
                'has-[>[data-slot=field-content]]:[&>[data-slot=checkbox]]:mt-px',
                'has-[>[data-slot=field-content]]:[&>[data-slot=radio-group-item]]:mt-px',
            ],
            this.orientation() === 'responsive' && [
                'flex-col *:w-full [&>.sr-only]:w-auto',
                '@md/field-group:flex-row @md/field-group:items-center @md/field-group:*:w-auto',
                '@md/field-group:has-[>[data-slot=field-content]]:items-start',
                '@md/field-group:*:data-[slot=field-label]:flex-auto',
                '@md/field-group:has-[>[data-slot=field-content]]:[&>[data-slot=checkbox]]:mt-px',
                '@md/field-group:has-[>[data-slot=field-content]]:[&>[data-slot=radio-group-item]]:mt-px',
            ],
            this.className(),
        );
    });
}
