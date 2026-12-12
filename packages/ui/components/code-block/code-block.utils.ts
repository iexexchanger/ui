import type { UiCodeBlockHighlighter, UiCodeBlockToken } from './code-block.types';

/**
 * A source line retains its text tokens and trailing line break so styling can change without
 * altering `textContent` or the copied code.
 */
export interface UiCodeBlockSourceLine {
    readonly tokens: readonly UiCodeBlockToken[];
}

/**
 * Restrict categories to prevent external adapter classes from reaching the markup.
 */
const TOKEN_KINDS: ReadonlySet<string> = new Set([
    'plain',
    'comment',
    'keyword',
    'string',
    'number',
    'operator',
    'function',
    'property',
    'tag',
]);

/**
 * Validates a local snapshot of unknown token fields. Plain data properties avoid invoking external
 * getters again.
 *
 * @param value Snapshot of one token's fields.
 * @returns Whether the token contains text and an allowed semantic category.
 */
function isCodeBlockToken(value: unknown): value is UiCodeBlockToken {
    return (
        typeof value === 'object' &&
        value !== null &&
        'text' in value &&
        typeof value.text === 'string' &&
        'kind' in value &&
        typeof value.kind === 'string' &&
        TOKEN_KINDS.has(value.kind)
    );
}

/**
 * Verifies exact source preservation and falls back to plain text. Unsupported languages must never
 * hide the code.
 *
 * @param code Complete source with original line endings.
 * @param language Language identifier for the external adapter.
 * @param highlighter Optional synchronous tokenizer.
 * @returns Text tokens that reproduce the source exactly.
 */
export function tokenizeCodeBlock(
    code: string,
    language: string,
    highlighter: UiCodeBlockHighlighter | null,
): readonly UiCodeBlockToken[] {
    const fallback: readonly UiCodeBlockToken[] = [{ text: code, kind: 'plain' }];
    if (!highlighter) {
        return fallback;
    }
    try {
        return validateCodeBlockTokens(code, highlighter(code, language)) ?? fallback;
    } catch {
        return fallback;
    }
}

/**
 * Copies external tokens into a dense array and checks them against the entire source. Rejects
 * sparse arrays, unknown categories, or changed text as a whole.
 *
 * @param code Exact fragment text.
 * @param result Unknown adapter output.
 * @returns A snapshot treated as immutable, or `null` for invalid output.
 */
export function validateCodeBlockTokens(
    code: string,
    result: unknown,
): readonly UiCodeBlockToken[] | null {
    try {
        if (!Array.isArray(result)) {
            return null;
        }
        const candidates: readonly unknown[] = result;
        const tokens: UiCodeBlockToken[] = [];
        for (const candidate of candidates) {
            if (
                typeof candidate !== 'object' ||
                candidate === null ||
                !('text' in candidate) ||
                !('kind' in candidate)
            ) {
                return null;
            }
            // Read adapter getters exactly once. A second read after validation could return
            // different text.
            const snapshot = { text: candidate.text, kind: candidate.kind };
            if (!isCodeBlockToken(snapshot)) {
                return null;
            }
            tokens.push(snapshot);
        }
        if (tokens.map((token) => token.text).join('') !== code) {
            return null;
        }
        return tokens;
    } catch {
        return null;
    }
}

/**
 * Splits tokens at original line boundaries in linear time. Even a CRLF pair split across two
 * tokens counts as one break.
 *
 * @param code Source matching the token sequence.
 * @param tokens Validated text tokens.
 * @returns All lines, including an empty line after a trailing line break.
 */
export function splitCodeBlockLines(
    code: string,
    tokens: readonly UiCodeBlockToken[],
): readonly UiCodeBlockSourceLine[] {
    const lineEnds = Array.from(
        code.matchAll(/\r\n|\r|\n/g),
        (match) => match.index + match[0].length,
    );
    lineEnds.push(code.length);
    const lines: UiCodeBlockSourceLine[] = [];
    let tokenIndex = 0;
    let tokenOffset = 0;
    let sourceOffset = 0;

    for (const end of lineEnds) {
        const fragments: UiCodeBlockToken[] = [];
        while (sourceOffset < end) {
            const token = tokens[tokenIndex];
            if (!token) {
                break;
            }
            const length = Math.min(token.text.length - tokenOffset, end - sourceOffset);
            if (length > 0) {
                fragments.push({
                    text: token.text.slice(tokenOffset, tokenOffset + length),
                    kind: token.kind,
                });
                tokenOffset += length;
                sourceOffset += length;
            }
            if (tokenOffset === token.text.length) {
                tokenIndex++;
                tokenOffset = 0;
            }
        }
        lines.push({ tokens: fragments });
    }
    return lines;
}

/**
 * Normalizes a line count or starting number to a positive integer.
 *
 * @param value Application setting.
 * @param fallback Value for `NaN`, infinity, zero, and negative numbers.
 * @returns A safe integer that prevents zero-sized pages.
 */
export function positiveCodeBlockInteger(value: number, fallback: number): number {
    const integer = Math.floor(value);
    return Number.isSafeInteger(integer) && integer >= 1 ? integer : fallback;
}
