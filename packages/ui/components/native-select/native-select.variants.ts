import { cn } from '../../utils';
import { inputVariants, type UiInputVariantsOptions } from '../input/input.variants';

/**
 * Leaves arrow rendering and multiline list height to the browser. `multiple` and `size` can change
 * after creation without a DOM observer.
 *
 * @param options Density and classes from the shared field scale.
 * @returns Utility classes for the native select.
 */
export function nativeSelectVariants(options: UiInputVariantsOptions = {}): string {
    return inputVariants({
        ...options,
        className: cn(
            'cursor-pointer appearance-auto text-foreground',
            "[&[multiple]]:h-auto [&[size]:not([size='1']):not([size='0'])]:h-auto",
            '[&_option]:bg-popover [&_option]:text-popover-foreground',
            options.className,
        ),
    });
}
