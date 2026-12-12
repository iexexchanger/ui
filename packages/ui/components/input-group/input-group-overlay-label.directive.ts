import { Directive } from '@angular/core';

/**
 * Supports the original label overlaid on an Input Group field.
 *
 * For new layouts, prefer a standard `label` with `for` or a label in a `block-start` add-on. The
 * overlay needs a taller group and extra top padding on the field. Logical positioning supports
 * RTL.
 */
@Directive({
    selector: 'label[uiInputGroupOverlayLabel]',
    host: {
        class: 'pointer-events-none absolute start-4 end-16 top-2 z-10 truncate text-[0.72rem] font-medium leading-none text-muted-foreground transition-colors duration-150 motion-reduce:transition-none group-focus-within/input-group:text-foreground',
    },
})
export class UiInputGroupOverlayLabelDirective {}
