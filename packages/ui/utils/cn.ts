import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

import type { ClassValue } from 'clsx';

/**
 * Combines strings, arrays, objects, and conditional class names with clsx, then resolves
 * conflicting Tailwind utilities with tailwind-merge. Pass caller overrides last. For example,
 * cn('px-2 text-sm', 'px-4') returns 'text-sm px-4'.
 * @param inputs Any class values supported by clsx.
 * @returns A single class string with Tailwind conflicts resolved.
 * @example
 * ```ts
 * cn(
 *     'inline-flex items-center',
 *     isActive && 'bg-primary text-white',
 *     isDisabled && 'pointer-events-none opacity-50',
 *     className,
 * );
 * ```
 */
export function cn(...inputs: ClassValue[]): string {
    return twMerge(clsx(inputs));
}
