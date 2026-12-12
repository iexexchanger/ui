import { cn } from '../../utils';
import type { UiInputSize } from '../input/input.types';
import { inputSizeVariants } from '../input/input.variants';

/**
 * Keeps the standard Input height until tokens wrap. The container grows with its content so tokens
 * cannot push the editor outside a narrow field.
 *
 * @param size Density of the field and its buttons.
 * @param className Custom wrapper classes.
 * @returns Group classes for shared focus and semantic states.
 */
export function tokenInputVariants(size: UiInputSize = 'default', className = ''): string {
    return cn(
        inputSizeVariants(size),
        'flex min-h-[var(--ui-input-control-height)] min-w-0 w-full flex-wrap items-center gap-1 p-1',
        'rounded-[var(--input-border-radius,var(--field-container-radius,var(--radius-lg)))] border border-input bg-input-background text-foreground',
        'focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
        'data-disabled:cursor-not-allowed data-disabled:opacity-50',
        'data-invalid:border-destructive data-invalid:ring-3 data-invalid:ring-destructive/20',
        className,
    );
}
