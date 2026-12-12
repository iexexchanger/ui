import { cn } from '../../utils';
import type { UiInputSize } from '../input/input.types';
import { inputSizeVariants } from '../input/input.variants';
import type { UiSliderOrientation } from './slider.types';

/**
 * Appearance options for a native slider. Size controls the thickness of the interactive area. Use
 * className to set its length.
 */
export interface UiSliderVariantsOptions {
    readonly orientation?: UiSliderOrientation;
    readonly size?: UiInputSize;
    readonly className?: string | null;
}

/**
 * Preserves the native track, keyboard controls, system high-contrast colors, and hit area. CSS
 * switches the axis without rotating the input or recalculating coordinates.
 * @param options Axis, field density, and consumer overrides.
 * @returns Classes for the `input[type=range]` itself.
 */
export function sliderVariants(options: UiSliderVariantsOptions = {}): string {
    return cn(
        inputSizeVariants(options.size),
        'block min-w-0 cursor-pointer rounded-md accent-primary outline-none',
        'focus-visible:ring-3 focus-visible:ring-ring/50',
        'disabled:cursor-not-allowed disabled:opacity-50',
        'aria-invalid:accent-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20',
        options.orientation === 'vertical'
            ? 'h-40 w-[var(--ui-input-control-height)] [writing-mode:vertical-lr] [direction:rtl]'
            : 'h-[var(--ui-input-control-height)] w-full',
        options.className,
    );
}
