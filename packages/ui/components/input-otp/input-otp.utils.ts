/**
 * Matches digits only.
 */
export const REGEXP_ONLY_DIGITS = /^[0-9]$/;

/**
 * Matches digits and Latin letters.
 */
export const REGEXP_ONLY_DIGITS_AND_CHARS = /^[a-zA-Z0-9]$/;

/**
 * Normalizes the maximum length of a one-time code.
 *
 * @param value New value.
 * @param fallback Default value.
 * @returns Normalized value.
 */
export function normalizeOtpMaxLength(value: number, fallback = 6): number {
    return normalizePositiveInteger(value, fallback);
}

/**
 * Converts the pattern into a regular expression for individual characters.
 *
 * @param pattern A string or regular expression.
 * @returns The normalized regular expression, or `null`.
 */
export function createOtpCharacterPattern(
    pattern: string | RegExp | readonly RegExp[] | null | undefined,
): RegExp | null {
    // Signal Forms supplies an array of full-value validators, such as `/^\d{6}$/`. Applying
    // that pattern to one digit would reject every character. Empty metadata preserves the
    // default digits-only behavior. With a nonempty array, the form validates the complete
    // code.
    if (Array.isArray(pattern)) {
        return pattern.length === 0 ? REGEXP_ONLY_DIGITS : null;
    }
    if (!pattern) {
        return null;
    }

    if (typeof pattern === 'string') {
        try {
            return new RegExp(`^(?:${pattern})$`);
        } catch {
            return null;
        }
    }

    if (!(pattern instanceof RegExp)) {
        return null;
    }
    const flags = pattern.flags.replaceAll('g', '').replaceAll('y', '');

    try {
        return new RegExp(`^(?:${pattern.source})$`, flags);
    } catch {
        return null;
    }
}

/**
 * Extracts the valid characters from a one-time code.
 *
 * @param value Original string.
 * @param pattern Pattern for individual characters.
 * @returns An array of characters.
 */
export function extractOtpCharacters(value: string, pattern: RegExp | null): string[] {
    const characters = Array.from(value ?? '');

    if (!pattern) {
        return characters;
    }

    return characters.filter((character) => pattern.test(character));
}

/**
 * Normalizes the entire one-time code.
 *
 * @param value Original string.
 * @param maxLength Maximum length.
 * @param pattern Pattern for individual characters.
 * @returns Normalized code string.
 */
export function normalizeOtpValue(
    value: string | null | undefined,
    maxLength: number,
    pattern: RegExp | null,
): string {
    const chars = extractOtpCharacters(value ?? '', pattern);

    return chars.slice(0, maxLength).join('');
}
import { normalizePositiveInteger } from '../../utils/number';

export { clampNumber as clamp } from '../../utils/number';
