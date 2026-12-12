# Code Block

Display source code with line numbers, highlights, diffs, copying, wrapping, and controlled expansion. Code Block never executes source or accepts highlighted HTML. The base package has no tokenizer dependency.

```ts
import { UiCodeBlockComponent } from './ui/code-block';
```

```html
<ui-code-block
    [code]="source"
    filename="example.ts"
    language="typescript"
    lineNumbers
    [highlightedLines]="[2]"
    [addedLines]="[3]"
    [removedLines]="[4]"
    collapsible
    [collapsedLines]="12"
    [(expanded)]="expanded"
    (copied)="onCopied($event)"
/>
```

`code` is required. `language` defaults to `text` and `showCopy` to `true`. The defaults for `lineNumbers`, `wrap`, `collapsible`, and `expanded` are all `false`. Line markers follow the displayed numbering from `startLine` (default `1`). When diff markers overlap, `removedLines` takes precedence. Whitespace, CRLF endings, and a final empty line are preserved. Copying includes hidden lines and omits decorative numbers and diff markers.

The scroll area defaults to `maxHeight="28rem"`. Set `[maxHeight]="null"` to remove the limit or use `wrap` to wrap long lines. Name the keyboard-accessible region with `ariaLabel` and override the localized button labels with `expandLabel` and `collapseLabel`. The toggle appears only when collapsing would hide lines. The shared `Clipboard` handles copying, and `copied` emits `{ value, copied }`.

## Syntax highlighting

`highlighter` accepts a synchronous `UiCodeBlockHighlighter` function. The adapter receives the complete source and language and returns a sequence of `{ text, kind }` tokens. Valid kinds are `plain`, `comment`, `keyword`, `string`, `number`, `operator`, `function`, `property`, and `tag`. All fragments render as text nodes. If the adapter throws, returns an invalid kind, or changes the source, the block displays the original plain text. Load the language asynchronously and adapt library-specific token formats before supplying the function.

```ts
import type { UiCodeBlockHighlighter } from './ui/code-block';

/** Returns safe text tokens without generating HTML. */
const highlighter: UiCodeBlockHighlighter = (code, language) => {
    return tokenizeForLanguage(code, language);
};
```

## Streaming code

With highlighting, numbering, line markers, and collapsing off, plain `code` renders as one text node. Appending text creates no per-line models or extra DOM nodes. `wrap`, `maxHeight`, keyboard-accessible scrolling, and copying still work. Enabling line features switches to per-line rendering while preserving the exact text and trailing blank lines.

For grammars that can resume highlighting, supply the optional `incrementalHighlighter`. The original `highlighter` still receives the entire source. The incremental adapter takes precedence when both are set.

```ts
import type { UiCodeBlockIncrementalHighlighter } from './ui/code-block';

/**
 * Immutable grammar state passed between completed lines.
 */
interface GrammarState {
    readonly insideComment: boolean;
}

/**
 * Resumes tokenization from a snapshot and returns a new one.
 * The tokens returned by tokenizeFragment must preserve the entire source text.
 */
const incrementalHighlighter: UiCodeBlockIncrementalHighlighter<GrammarState> = (
    code,
    language,
    state,
) => tokenizeFragment(code, language, state);
```

```html
<ui-code-block
    [code]="streamedCode"
    language="typescript"
    [incrementalHighlighter]="incrementalHighlighter"
    lineNumbers
/>
```

The adapter receives `(code, language, state)` and returns `{ tokens, state? }`. The first call in a sequence has `state=undefined`. The block caches completed lines, tokens, and state. Appends send only newly completed lines and the unfinished tail. The tail starts from the last completed snapshot. Its new state is discarded until a line break arrives, so the same tail may be submitted again. Return deterministic results and leave the supplied state unchanged. Copy the snapshot for mutable grammars.

Editing the completed prefix, shortening the source, or changing the language or adapter resets the sequence. CRLF counts as one line break even when CR and LF arrive separately. An exception, sparse token array, or missing text in any fragment switches the **entire** block to plain text and clears the cache. The next edit can restart highlighting. Keep the adapter synchronous and consistent across SSR and the browser. The application handles language loading and other asynchronous work.

## Composition

`UiCodeBlockHeaderDirective`, `UiCodeBlockActionsDirective`, and `UiCodeBlockFooterDirective` place custom native elements in the block. `uiCodeBlockHeader` replaces the default `filename` and `language` labels. `uiCodeBlockActions` adds actions beside the built-in copy button. Set `[showCopy]="false"` to hide that button. Copied code excludes the footer.

```html
<ui-code-block [code]="source" [showCopy]="false">
    <strong uiCodeBlockHeader>Project configuration</strong>
    <div uiCodeBlockActions>
        <a [href]="downloadUrl" download>Download file</a>
    </div>
    <p uiCodeBlockFooter>Check the settings before use.</p>
</ui-code-block>
```

The block uses semantic theme tokens. Code stays left to right in RTL interfaces, while the header and actions inherit the application’s direction. Set `--ui-code-block-gutter-width` to adjust the line number column. Custom `class` values apply to the root. Style parts through `data-slot`, `data-line`, `data-highlighted`, and `data-diff` without editing the template.

Syntax colors use `primary` and `foreground` to keep small text readable against highlighted, added, and removed lines.

Collapsed blocks mount only visible lines. Incremental highlighting and plain numbered code reuse completed lines when appending. Each unchanged line has its own OnPush boundary to avoid rechecking token bindings. Changing markers or expansion never reruns the tokenizer. Copy passes the original `code` directly, without rebuilding it from lines or tokens. The component creates no listeners, DOM observers, or timers. `Clipboard` manages the copy lifecycle.
