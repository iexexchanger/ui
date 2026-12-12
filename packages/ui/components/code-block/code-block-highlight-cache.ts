import type { UiCodeBlockIncrementalHighlighter, UiCodeBlockToken } from './code-block.types';
import { splitCodeBlockLines, validateCodeBlockTokens } from './code-block.utils';
import type { UiCodeBlockSourceLine } from './code-block.utils';

/**
 * A validated fragment owns its tokens and an opaque grammar snapshot. The library neither
 * interprets that state nor exposes it in markup.
 */
interface HighlightedFragment<TState> {
    readonly tokens: readonly UiCodeBlockToken[];
    readonly state: TState | undefined;
}

/**
 * Highlights appended source while retaining complete lines and grammar state. Reprocesses the
 * unfinished tail without committing its state until a line break arrives. A changed prefix,
 * language, or adapter starts a new sequence. Any fragment error clears the component's cache and
 * displays the full source as plain text. Published line snapshots stay immutable.
 *
 * @typeParam TState Immutable grammar state owned by the external adapter.
 */
export class UiCodeBlockHighlightCache<TState> {
    private highlighter: UiCodeBlockIncrementalHighlighter<TState> | null = null;
    private language = '';
    private completeText = '';
    private completeLines: readonly UiCodeBlockSourceLine[] = [];
    private completeState: TState | undefined;
    private lastCode: string | null = null;
    private lastLines: readonly UiCodeBlockSourceLine[] = [];

    /**
     * Returns the full view, tokenizing only the continuation of known lines.
     *
     * @param code Entire source with original line endings.
     * @param language Language for this sequence.
     * @param highlighter Synchronous fragment adapter with immutable state.
     * @returns Lines that reproduce the source exactly. Every token is `plain` if the adapter
     *     fails.
     */
    resolve(
        code: string,
        language: string,
        highlighter: UiCodeBlockIncrementalHighlighter<TState>,
    ): readonly UiCodeBlockSourceLine[] {
        if (
            this.highlighter !== highlighter ||
            this.language !== language ||
            !code.startsWith(this.completeText)
        ) {
            this.reset();
            this.highlighter = highlighter;
            this.language = language;
        }
        if (code === this.lastCode) return this.lastLines;

        const suffix = code.slice(this.completeText.length);
        const end = completedCodeBlockEnd(suffix);
        let completeLines = this.completeLines;
        let state = this.completeState;
        let completeText = this.completeText;
        if (end > 0) {
            const fragment = suffix.slice(0, end);
            const highlighted = this.highlight(fragment, language, state, highlighter);
            if (!highlighted) return this.fallback(code);
            // A final empty line belongs to the current tail, outside the completed prefix.
            const lines = splitCodeBlockLines(fragment, highlighted.tokens).slice(0, -1);
            completeLines = [...completeLines, ...lines];
            state = highlighted.state;
            completeText += fragment;
        }

        const tail = suffix.slice(end);
        let tailLines: readonly UiCodeBlockSourceLine[] = [{ tokens: [] }];
        if (tail.length > 0) {
            const highlighted = this.highlight(tail, language, state, highlighter);
            if (!highlighted) return this.fallback(code);
            tailLines = splitCodeBlockLines(tail, highlighted.tokens);
        }

        // Commit the new state only after validating every fragment in this snapshot.
        this.completeLines = completeLines;
        this.completeText = completeText;
        this.completeState = state;
        this.lastCode = code;
        this.lastLines = [...completeLines, ...tailLines];
        return this.lastLines;
    }

    /**
     * Releases line and grammar references when a new sequence starts.
     */
    private reset(): void {
        this.highlighter = null;
        this.language = '';
        this.completeText = '';
        this.completeLines = [];
        this.completeState = undefined;
        this.lastCode = null;
        this.lastLines = [];
    }

    /**
     * Discards partial highlighting and preserves the entire source as plain text.
     *
     * @param code Full source from the failed pass.
     * @returns Plain text lines, including any final empty line.
     */
    private fallback(code: string): readonly UiCodeBlockSourceLine[] {
        this.reset();
        return splitCodeBlockLines(code, [{ text: code, kind: 'plain' }]);
    }

    /**
     * Validates one adapter result before updating the shared cache.
     *
     * @param code Complete fragment to check for exact text preservation.
     * @param language Adapter language.
     * @param state Snapshot after the preceding complete lines.
     * @param highlighter Adapter that owns the state.
     * @returns A dense token array and state, or `null` on failure.
     */
    private highlight(
        code: string,
        language: string,
        state: TState | undefined,
        highlighter: UiCodeBlockIncrementalHighlighter<TState>,
    ): HighlightedFragment<TState> | null {
        try {
            const result = highlighter(code, language, state);
            if (typeof result !== 'object' || result === null) return null;
            const tokens = validateCodeBlockTokens(code, result.tokens);
            return tokens ? { tokens, state: result.state } : null;
        } catch {
            return null;
        }
    }
}

/**
 * Finds the end of the complete lines. Defer a trailing CR until the next character so CRLF counts
 * as one line break even across fragments.
 *
 * @param code Continuation of the validated prefix.
 * @returns Offset immediately after the last complete line break.
 */
function completedCodeBlockEnd(code: string): number {
    let end = 0;
    for (const match of code.matchAll(/\r\n|\n|\r(?!$)/g)) {
        end = match.index + match[0].length;
    }
    return end;
}
