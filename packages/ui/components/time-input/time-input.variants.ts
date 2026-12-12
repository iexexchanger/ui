import { cn } from '../../utils';
import { inputVariants, type UiInputVariantsOptions } from '../input/input.variants';

/**
 * Aligns time digits in a field grid while keeping the native picker button and hour, minute, and
 * second segments accessible.
 * @param options Field density and custom classes.
 * @returns Utility classes for the native time input.
 */
export function timeInputVariants(options: UiInputVariantsOptions = {}): string {
    return inputVariants({
        ...options,
        className: cn(
            'tabular-nums text-foreground',
            '[&::-webkit-date-and-time-value]:text-start [&::-webkit-datetime-edit]:min-w-0',
            options.className,
        ),
    });
}
