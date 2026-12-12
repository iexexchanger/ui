/**
 * Semantic token category. Theme tokens supply all styling. The adapter provides no HTML, CSS
 * classes, or arbitrary styles.
 */
export type UiCodeBlockTokenKind =
    | 'plain'
    | 'comment'
    | 'keyword'
    | 'string'
    | 'number'
    | 'operator'
    | 'function'
    | 'property'
    | 'tag';

/**
 * Text-only highlighting fragment. Concatenating each token's `text` must reproduce `code` exactly,
 * including whitespace and line endings.
 */
export interface UiCodeBlockToken {
    readonly text: string;
    readonly kind: UiCodeBlockTokenKind;
}

/**
 * Synchronous adapter for any external tokenizer.
 *
 * @param code Complete, unmodified source text.
 * @param language Language identifier supplied by the component owner.
 * @returns Source tokens. Errors or lost text trigger a plain text fallback.
 */
export type UiCodeBlockHighlighter = (
    code: string,
    language: string,
) => readonly UiCodeBlockToken[];

/**
 * Highlighted fragment with opaque, immutable grammar state. An unfinished line receives the same
 * snapshot on each pass. Commit its result only when a line break arrives.
 *
 * @typeParam TState Immutable tokenizer state carried between lines.
 */
export interface UiCodeBlockHighlightResult<TState = unknown> {
    readonly tokens: readonly UiCodeBlockToken[];
    readonly state?: TState;
}

/**
 * Optional grammar-independent adapter for incremental highlighting. Receives only newly completed
 * lines or the unfinished tail. A change to earlier text, the language, or the adapter starts a new
 * sequence.
 *
 * @typeParam TState Immutable grammar snapshot. Never mutate the supplied object.
 * @param code Source fragment with original spacing and line endings.
 * @param language Language identifier for this block.
 * @param state State after previous complete lines. `undefined` starts a sequence.
 * @returns Tokens for the entire fragment and the resulting grammar snapshot.
 */
export type UiCodeBlockIncrementalHighlighter<TState = unknown> = (
    code: string,
    language: string,
    state: Readonly<TState> | undefined,
) => UiCodeBlockHighlightResult<TState>;

/**
 * Line change marker. Added and removed text stays readable and copies unchanged. Numbering starts
 * at `startLine`.
 */
export type UiCodeBlockDiff = 'added' | 'removed';
