/**
 * Normalizes text for search.
 *
 * @param value Original text.
 * @returns Normalized search string.
 */
export function normalizeComboboxText(value: string | null | undefined): string {
    return (value ?? '').trim().toLowerCase();
}

export { clampNumber as clamp } from '../../utils/number';
