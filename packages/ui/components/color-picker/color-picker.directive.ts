import { Directive, computed } from '@angular/core';
import { UiInputDirective } from '../input/input.directive';
import { colorPickerVariants } from './color-picker.variants';

/**
 * Styles the native color control with field tokens. Use `#rrggbb` and associate a `datalist`
 * through `list` for a portable palette. The `input` event reports changes and `change` confirms
 * the selection in the system dialog.
 */
@Directive({
    selector: 'input[uiColorPicker][type=color]',
    host: { 'data-slot': 'color-picker' },
})
export class UiColorPickerDirective extends UiInputDirective {
    /**
     * Sizes the swatch to the current field height without measuring the DOM.
     */
    protected override readonly hostClasses = computed<string>(() =>
        colorPickerVariants({ size: this.uiSize(), className: this.className() }),
    );
}
