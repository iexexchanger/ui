import {
    ChangeDetectionStrategy,
    Component,
} from '@angular/core';

/**
 * Preserves the standard iEX UI composition of `ui-form-control` around an input, textarea, or
 * custom control without imposing layout.
 */
@Component({
    selector: 'ui-form-control',
    template: `<ng-content />`,
    host: {
        'class': 'block w-full',
        'data-slot': 'form-control',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiFormControlComponent {}
