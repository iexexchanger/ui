import { Directive, computed, input } from '@angular/core';
import { UiInputDirective } from '../input/input.directive';
import type { UiSliderOrientation } from './slider.types';
import { sliderVariants } from './slider.variants';

/**
 * Styles a native single-value slider while preserving min, max, step, and list. Set `type="range"`
 * in the template so Angular selects its numeric form adapter. The input retains native input,
 * change, and blur events, including `updateOn="blur"`. Use a label for the name and
 * `aria-valuetext` for units.
 */
@Directive({
    selector: 'input[uiSlider][type=range]',
    host: {
        'data-slot': 'slider',
        '[attr.aria-orientation]': 'orientation()',
        '[attr.data-orientation]': 'orientation()',
    },
})
export class UiSliderDirective extends UiInputDirective {
    /**
     * Updates the axis and accessible description without replacing the focused input.
     */
    readonly orientation = input<UiSliderOrientation>('horizontal');

    /**
     * Applies the shared field sizes while preserving the native track.
     */
    protected override readonly hostClasses = computed<string>(() =>
        sliderVariants({
            orientation: this.orientation(),
            size: this.uiSize(),
            className: this.className(),
        }),
    );
}
