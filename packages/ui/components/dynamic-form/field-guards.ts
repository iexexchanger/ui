import type { UiDynamicValue } from './dynamic-form.types';

/**
 * Accept only plain records at the JSON boundary. Prototype names are reserved to avoid
 * accidental access to inherited values in host dictionaries and model objects.
 */
export function record(value: unknown): value is Record<string, unknown> {
    return (
        typeof value === 'object' &&
        value !== null &&
        !Array.isArray(value) &&
        (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null)
    );
}

/**
 * Dots and numeric indices belong to the renderer. Reserve them for nested form paths.
 */
export function identifier(value: unknown): value is string {
    return (
        typeof value === 'string' &&
        /^[A-Za-z][A-Za-z0-9_-]{0,79}$/u.test(value) &&
        !Object.hasOwn(Object.prototype, value) &&
        value !== 'prototype'
    );
}

/**
 * Verify external Angular Forms writes before traversing a potentially cyclic tree.
 * Limit total entries as well as depth so a malformed payload cannot allocate a huge view.
 */
export function isUiDynamicValue(value: unknown): value is UiDynamicValue {
    let remaining = 2000;
    /**
     * Accept plain nested records, arrays of records and text drafts only.
     */
    function group(item: unknown, depth: number): boolean {
        if (depth > 6 || !record(item)) return false;
        for (const [key, entry] of Object.entries(item)) {
            if (--remaining < 0 || !identifier(key)) return false;
            if (typeof entry === 'string') continue;
            if (Array.isArray(entry)) {
                if (entry.length > 100 || !entry.every((row) => group(row, depth + 1)))
                    return false;
            } else if (!group(entry, depth + 1)) return false;
        }
        return true;
    }
    return group(value, 0);
}
