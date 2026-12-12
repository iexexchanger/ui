import { Directive, computed } from '@angular/core';
import { UiInputDirective } from '../input/input.directive';
import { nativeSelectVariants } from './native-select.variants';

/**
 * Styles a native `select` to match Input fields. Keep `option`, `optgroup`, `multiple`, and `size`
 * in the template. Angular Forms supports object values through `ngValue` and `compareWith`. For a
 * single string in Signal Forms, bind `value` on the option and `formField` on the select.
 */
@Directive({
    selector: 'select[uiNativeSelect]',
    host: { 'data-slot': 'native-select' },
})
export class UiNativeSelectDirective extends UiInputDirective {
    /**
     * Keeps visual density (`uiSize`) separate from the native visible row count (`size`).
     */
    protected override readonly hostClasses = computed<string>(() =>
        nativeSelectVariants({ size: this.uiSize(), className: this.className() }),
    );
}
