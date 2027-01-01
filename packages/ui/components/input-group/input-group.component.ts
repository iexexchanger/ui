import { ChangeDetectionStrategy, Component, booleanAttribute, computed, input } from '@angular/core';

import { cn } from '../../utils';
import { inputSizeVariants } from '../input/input.variants';
import type { UiInputSize } from '../input/input.types';

/**
 * Groups a field and its add-ons inside a shared border with common focus and error states.
 *
 * CSS derives state from the native DOM without form subscriptions, tree traversal, or observers.
 * Place the field first in the template. The add-on's `align` input affects only visual order.
 * Inline add-ons stay beside a native input while space permits. The group grows by one row
 * when a label or button would leave no room to type. Keep native attributes and Angular Forms
 * directives on the input or textarea itself.
 */
@Component({
    selector: 'ui-input-group, [uiInputGroup]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'input-group',
        '[attr.data-size]': 'size()',
        role: 'group',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiInputGroupComponent {
    /**
     * Custom width, corner radius, and layout utilities. `cn` merges them with the base classes so
     * explicit settings win.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Sizes the border, field, add-ons, and inline actions together. Defaults to 40 px. Compact
     * `xs` and `sm` sizes use 28 and 32 px.
     */
    readonly size = input<UiInputSize>('default');

    /**
     * Controls the group border highlight when the field receives focus.
     *
     * By default, the border changes color and a focus ring appears. Set to `false` for composite
     * fields that supply their own focus treatment. Native focus, typing, and error indicators
     * remain unchanged.
     */
    readonly focusRing = input(true, { transform: booleanAttribute });

    /**
     * Uses the input's own height to size each row. Only inline groups with a native input
     * wrap automatically. Textareas, explicit block layouts and custom controls keep their
     * independent sizing rules.
     *
     * Disabling an auxiliary button leaves the field at full opacity. A disabled field dims the
     * group once at the outer border. Focusing an add-on action leaves the field border unchanged.
     * The group tracks `data-input-group-control` independently so `uiFormControl` can update
     * `data-slot`. Custom editors use the same marker for focus, validation, and disabled states.
     *
     * Padding follows the nearest group direction even for a field with `dir="ltr"`. A 32 px inline
     * button raises the minimum height to 40 px, preserving the same 4 px above and below as a 24
     * px button in a 32 px row. The group uses `--input-background` for its surface and `--input`
     * for the border. A transparent inner field keeps one even background across the field and
     * add-ons.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            'group/input-group relative flex h-[var(--ui-input-group-height,var(--ui-input-row-height,var(--ui-input-control-height,2.5rem)))] w-full min-w-0 max-w-full items-center rounded-[var(--field-container-radius,var(--radius-lg))] border border-input bg-input-background outline-none',
            'py-[var(--ui-input-group-padding-y,0px)] transition-colors motion-reduce:transition-none',
            'has-[>[data-align^=inline]_[data-input-group-button]:is([data-size=sm],[data-size=icon-sm])]:min-h-10',
            'has-[>[data-align^=inline]_[data-input-group-button]:is([data-size=xs],[data-size=icon-xs])]:min-h-8',
            'has-[[data-input-group-control]:disabled]:opacity-50',
            this.focusRing() && 'has-[[data-input-group-control]:focus]:border-ring has-[[data-input-group-control]:focus]:ring-3 has-[[data-input-group-control]:focus]:ring-ring/50',
            'has-[[data-input-group-control][aria-invalid=true]]:border-destructive has-[[data-input-group-control][aria-invalid=true]]:ring-3 has-[[data-input-group-control][aria-invalid=true]]:ring-destructive/20 dark:has-[[data-input-group-control][aria-invalid=true]]:ring-destructive/40',
            'in-data-[slot=combobox-content]:focus-within:border-inherit in-data-[slot=combobox-content]:focus-within:ring-0',
            'has-[>input[data-input-group-control]]:[--ui-input-row-height:auto]',
            'has-[>input[data-input-group-control]]:not-has-[>[data-align^=block]]:flex-wrap',
            'has-[>[data-align=block-start]]:h-auto has-[>[data-align=block-start]]:flex-col',
            'has-[>[data-align=block-end]]:h-auto has-[>[data-align=block-end]]:flex-col has-[>textarea]:h-auto',
            'has-[>[data-align=block-start]]:[&>input]:pb-3 has-[>[data-align=block-end]]:[&>input]:pt-3',
            '[&:dir(ltr)]:has-[>[data-align=inline-start]]:[&>input]:pl-1.5 [&:dir(ltr)]:has-[>[data-align=inline-end]]:[&>input]:pr-1.5',
            '[&:dir(rtl)]:has-[>[data-align=inline-start]]:[&>input]:pr-1.5 [&:dir(rtl)]:has-[>[data-align=inline-end]]:[&>input]:pl-1.5',
            inputSizeVariants(this.size()),
            this.className(),
        );
    });
}
