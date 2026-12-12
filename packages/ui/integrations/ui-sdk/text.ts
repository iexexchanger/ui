import { Pipe, type PipeTransform } from '@angular/core';
import { fuzzyScore, matchRanges, matchSegments } from '@ui-sdk/core/text-match';

/**
 * Match the list filter when highlighting results. Fuzzy matching allows gaps between letters.
 */
export type UiSdkMatchMode = 'contains' | 'startsWith' | 'fuzzy';

/**
 * A slice of the original label for Angular interpolation. Wrap matching segments in mark and
 * style them in the host.
 */
export interface UiSdkMatchSegment {
    readonly text: string;
    readonly match: boolean;
}

/**
 * Scores Command labels and keywords with fuzzy matching. Positive scores determine visibility.
 * Command controls the order.
 * @param value Search label or public item value.
 * @param query Search text. Leading and trailing spaces are ignored.
 * @param keywords Additional search terms that leave the label intact.
 * @returns A score from zero to one. An empty query keeps every item visible.
 * @remarks The SDK matches nonempty queries in the user's language. Keep the query empty until
 *   hydration to match server output.
 */
export function uiSdkCommandFilter(value: string, query: string, keywords: readonly string[]): number {
    const search = query.trim();
    if (!search) {
        return 1;
    }

    let score = fuzzyScore(value, search);
    if (score === 1) {
        return score;
    }
    for (const keyword of keywords) {
        score = Math.max(score, fuzzyScore(keyword, search));
        if (score === 1) {
            break;
        }
    }
    return score;
}

/**
 * Provides a fuzzy predicate for Combobox.filter. Preserves option order and the existing server
 * search mode.
 * @param label Visible option label.
 * @param query Current query.
 * @returns Whether to keep the option.
 * @remarks Start SSR with an empty query. The SDK uses the browser locale for nonempty queries
 *   without changing global settings.
 */
export function uiSdkComboboxFilter(label: string, query: string): boolean {
    const search = query.trim();
    return search.length === 0 || fuzzyScore(label, search) > 0;
}

/**
 * Splits a label into plain text and matches for the Angular template. This pure pipe runs only
 * when the label, query, or mode changes. Start SSR with an empty query because matching depends
 * on the browser locale.
 */
@Pipe({ name: 'uiSdkMatch', pure: true })
export class UiSdkMatchPipe implements PipeTransform {
    /**
     * Keeps the original characters and capitalization intact.
     * @param text Plain text to interpolate. Never bind it to innerHTML.
     * @param query Search text. An empty string clears highlighting.
     * @param mode The mode used by the list filter.
     * @returns Ordered segments that reconstruct the original text.
     */
    transform(text: string, query: string, mode: UiSdkMatchMode = 'fuzzy'): readonly UiSdkMatchSegment[] {
        const search = query.trim();
        if (!search) {
            return [{ text, match: false }];
        }
        return matchSegments(text, matchRanges(text, search, mode));
    }
}
