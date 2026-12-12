import type { UiTokenInputRejection } from './token-input.types';

/**
 * Result of one atomic paste, accounting for already confirmed tokens.
 */
interface TokenBatch extends UiTokenInputRejection {
    readonly accepted: readonly string[];
}

/**
 * Builds one set of known tokens per paste. Compare case-sensitively and preserve the source
 * values.
 *
 * @param current Existing tokens in input order.
 * @param incoming Split draft and clipboard fragments.
 * @param maximum Token limit. Invalid bounds disable the limit.
 * @param allowDuplicates Whether to retain identical values.
 * @returns Accepted strings and two groups of rejected values.
 */
export function collectTokens(
    current: readonly string[],
    incoming: readonly string[],
    maximum: number,
    allowDuplicates: boolean,
): TokenBatch {
    const limit = Number.isFinite(maximum) ? Math.max(0, Math.trunc(maximum)) : Infinity;
    const known = allowDuplicates ? null : new Set(current);
    const accepted: string[] = [];
    const duplicates: string[] = [];
    const overflow: string[] = [];
    for (const raw of incoming) {
        const token = raw.trim();
        if (!token) continue;
        if (known?.has(token)) {
            duplicates.push(token);
        } else if (current.length + accepted.length >= limit) {
            overflow.push(token);
        } else {
            known?.add(token);
            accepted.push(token);
        }
    }
    return { accepted, duplicates, overflow };
}

/**
 * Splits pasted text on line breaks and literal separator characters, including Unicode code points
 * represented by surrogate pairs. Special characters have no regular expression meaning.
 *
 * @param text Text after replacing the current selection.
 * @param separators Set of separator characters.
 * @returns Fragments with whitespace preserved for later normalization.
 */
export function splitTokens(text: string, separators: string): string[] {
    const parts: string[] = [];
    const delimiters = new Set(['\r', '\n', ...separators]);
    let start = 0;
    let offset = 0;
    for (const char of text) {
        if (delimiters.has(char)) {
            parts.push(text.slice(start, offset));
            start = offset + char.length;
        }
        offset += char.length;
    }
    parts.push(text.slice(start));
    return parts;
}
