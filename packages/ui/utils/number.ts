/**
 * Clamps a number to the given range.
 * @param value Number to constrain.
 * @param min Lower bound.
 * @param max Upper bound.
 * @returns A value within the bounds.
 */
export function clampNumber(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}

/**
 * Normalizes a positive integer.
 * @param value Number to normalize.
 * @param fallback Replacement for invalid input.
 * @returns The value rounded down if finite and at least one, otherwise the supplied fallback.
 */
export function normalizePositiveInteger(value: number, fallback: number): number {
    if (!Number.isFinite(value)) {
        return fallback;
    }

    const normalized = Math.floor(value);

    return normalized > 0 ? normalized : fallback;
}
