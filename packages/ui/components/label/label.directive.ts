import { computed, Directive, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Leaves room for a nested control by letting long words wrap in the remaining space.
 * The default gap is 8 px and the text is 14 px. A disabled preceding `peer` dims the
 * label and changes its cursor. A `group` with `data-disabled="true"` also suppresses pointer
 * interaction. These styles leave responsibility for disabling the field with the form.
 */
const LABEL_BASE_CLASS = cn(
    'flex items-center gap-2 text-sm leading-none font-medium wrap-anywhere select-none',
    'group-data-[disabled=true]:pointer-events-none group-data-[disabled=true]:opacity-50',
    'peer-disabled:cursor-not-allowed peer-disabled:opacity-50',
    'peer-data-[disabled=true]:cursor-not-allowed peer-data-[disabled=true]:opacity-50',
);

/**
 * Styles a native label while preserving its form association. Set `for` or `htmlFor` to the actual
 * field ID. The browser handles focus and checkbox activation without extra click handlers or DOM
 * queries. When the label wraps an input, long words can break next to it, even in a narrow
 * column. Inside `UiField`, use `uiFieldLabel`.
 *
 * ```html
 * <label uiLabel for="email">Email address</label>
 * <input id="email" type="email" />
 * ```
 */
@Directive({
    selector: 'label[uiLabel]',
    host: {
        'data-slot': 'label',
        '[class]': 'hostClasses()',
    },
})
export class UiLabelDirective {
    /**
     * Custom utilities override the default styles. Set `for`, `id`, `aria-*`, and event handlers
     * directly on the native label.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Merges classes only when the input changes. CSS handles sibling and container states without
     * per-label observers, timers, or form subscriptions.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(LABEL_BASE_CLASS, this.className());
    });
}
