import { cn } from '../../utils';
import { inputVariants, type UiInputVariantsOptions } from '../input/input.variants';

/**
 * Sizes the square swatch to match neighboring controls while retaining the native color dialog. A
 * border distinguishes the swatch from the theme background.
 * @param options Field density and overrides, including swatch width.
 * @returns Classes for the native `input[type=color]`.
 */
export function colorPickerVariants(options: UiInputVariantsOptions = {}): string {
    return inputVariants({
        ...options,
        className: cn(
            'w-[var(--ui-input-height,var(--ui-input-control-height,2.5rem))] cursor-pointer p-1',
            '[&::-webkit-color-swatch-wrapper]:p-0 [&::-webkit-color-swatch]:rounded-sm',
            '[&::-moz-color-swatch]:rounded-sm',
            options.className,
        ),
    });
}
