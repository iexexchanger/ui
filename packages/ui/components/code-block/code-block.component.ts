import { uiLabel } from '../../utils/locale';
import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    contentChild,
    inject,
    input,
    model,
    output,
} from '@angular/core';
import { cn } from '../../utils/cn';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiClipboardComponent } from '../clipboard/clipboard.component';
import type { UiClipboardCopiedEvent } from '../clipboard/clipboard.types';
import {
    UiCodeBlockActionsDirective,
    UiCodeBlockHeaderDirective,
} from './code-block-parts.directive';
import type {
    UiCodeBlockDiff,
    UiCodeBlockHighlighter,
    UiCodeBlockIncrementalHighlighter,
} from './code-block.types';
import { UiCodeBlockLineViewComponent } from './code-block-line.component';
import type { UiCodeBlockRenderedLine } from './code-block-line.component';
import {
    positiveCodeBlockInteger,
    splitCodeBlockLines,
    tokenizeCodeBlock,
} from './code-block.utils';
import type { UiCodeBlockSourceLine } from './code-block.utils';
import { UiCodeBlockHighlightCache } from './code-block-highlight-cache';

/**
 * Splits numbered plain text through the same incremental pipeline without a grammar.
 */
const PLAIN_TEXT_HIGHLIGHTER: UiCodeBlockIncrementalHighlighter<never> = (code) => ({
    tokens: [{ text: code, kind: 'plain' }],
});

/**
 * Displays copyable source with optional syntax highlighting. Never executes code or inserts
 * adapter HTML. Calculations are pure, Clipboard handles browser actions, and the region ID remains
 * stable through SSR and hydration. Projected headers, actions, and footers preserve the caller's
 * semantics.
 *
 * @typeParam TState Immutable grammar snapshot for the incremental adapter.
 */
@Component({
    selector: 'ui-code-block',
    imports: [UiClipboardComponent, UiCodeBlockLineViewComponent],
    templateUrl: './code-block.component.html',
    styleUrl: './code-block.component.scss',
    exportAs: 'uiCodeBlock',
    host: {
        'data-slot': 'code-block',
        '[class]': 'hostClass()',
        '[attr.data-wrap]': 'wrap() ? "" : null',
        '[attr.data-line-numbers]': 'lineNumbers() ? "" : null',
        '[attr.data-plain]': 'plainTextMode() ? "" : null',
        '[attr.data-has-diff]': 'hasDiff() ? "" : null',
        '[attr.data-state]': 'isCollapsed() ? "collapsed" : "expanded"',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCodeBlockComponent<TState = unknown> {
    /**
     * Original text, including whitespace and line endings.
     */
    readonly code = input.required<string>();

    /**
     * Language identifier for the adapter and header. Plain text skips tokenization by default.
     */
    readonly language = input('text');

    /**
     * Filename in the default header. Set to `null` to hide it.
     */
    readonly filename = input<string | null>(null);

    /**
     * Shows a button that copies the full source, including hidden lines.
     */
    readonly showCopy = input(true, { transform: booleanAttribute });

    /**
     * Displays decorative line numbers without altering copied text.
     */
    readonly lineNumbers = input(false, { transform: booleanAttribute });

    /**
     * First line number. Invalid values fall back to one.
     */
    readonly startLine = input(1);

    /**
     * Highlighted line numbers relative to `startLine`.
     */
    readonly highlightedLines = input<readonly number[]>([]);

    /**
     * Added line numbers. `removedLines` takes precedence on overlap.
     */
    readonly addedLines = input<readonly number[]>([]);

    /**
     * Removed line numbers, marked separately from additions.
     */
    readonly removedLines = input<readonly number[]>([]);

    /**
     * Wraps long lines instead of scrolling horizontally.
     */
    readonly wrap = input(false, { transform: booleanAttribute });

    /**
     * Maximum code area height. Use `null` for no limit.
     */
    readonly maxHeight = input<string | null>('28rem');

    /**
     * Enables controlled expansion when the source exceeds `collapsedLines`.
     */
    readonly collapsible = input(false, { transform: booleanAttribute });

    /**
     * Number of lines visible when collapsed, with a minimum of one.
     */
    readonly collapsedLines = input(12);

    /**
     * Two-way expansion state preserved across source updates.
     */
    readonly expanded = model(false);

    /**
     * Optional synchronous adapter that returns text tokens only.
     */
    readonly highlighter = input<UiCodeBlockHighlighter | null>(null);

    /**
     * Preserves highlighting for completed lines as source is appended. Takes precedence over
     * `highlighter` when both adapters are set.
     */
    readonly incrementalHighlighter = input<UiCodeBlockIncrementalHighlighter<TState> | null>(null);

    /**
     * Accessible name for the scrollable code region.
     */
    readonly ariaLabel = input(
        $localize`:@@components.code-block.code-block.text.001:Исходный код`,
    );
    protected readonly localizedAriaLabel = uiLabel(this.ariaLabel, 'components.code-block.code-block.text.001', 'Source code');

    /**
     * Application-specific label for the expand button.
     */
    readonly expandLabel = input(
        $localize`:@@components.code-block.code-block.text.002:Показать весь код`,
    );
    protected readonly localizedExpandLabel = uiLabel(this.expandLabel, 'components.code-block.code-block.text.002', 'Show all code');

    /**
     * Application-specific label for the collapse button.
     */
    readonly collapseLabel = input(
        $localize`:@@components.code-block.code-block.text.003:Свернуть код`,
    );
    protected readonly localizedCollapseLabel = uiLabel(this.collapseLabel, 'components.code-block.code-block.text.003', 'Collapse code');

    /**
     * Result from the built-in Clipboard component. Its value always contains the full `code`.
     */
    readonly copied = output<UiClipboardCopiedEvent>();

    /**
     * Custom root classes may override styling while the code scrolls independently.
     */
    readonly className = input('', { alias: 'class' });

    /**
     * The Angular injector generates this ID separately for each SSR request.
     */
    protected readonly codeId = inject(UiIdGenerator).getId('ui-code-block-');

    /**
     * Projected header content replaces the default filename and language.
     */
    protected readonly customHeader = contentChild(UiCodeBlockHeaderDirective);

    /**
     * Custom actions keep the header visible even when copying is disabled.
     */
    private readonly customActions = contentChild(UiCodeBlockActionsDirective);
    private readonly incrementalCache = new UiCodeBlockHighlightCache<TState>();
    private readonly plainLinesCache = new UiCodeBlockHighlightCache<never>();
    private readonly renderedLineCache = new WeakMap<
        UiCodeBlockSourceLine,
        UiCodeBlockRenderedLine
    >();

    /**
     * Plain text needs only one text node, avoiding line models, tokenization, and thousands of
     * wrappers. Wrapping and height limits still apply.
     */
    protected readonly plainTextMode = computed(
        () =>
            !this.lineNumbers() &&
            !this.highlighter() &&
            !this.incrementalHighlighter() &&
            !this.collapsible() &&
            this.highlightedLines().length === 0 &&
            this.addedLines().length === 0 &&
            this.removedLines().length === 0,
    );

    /**
     * Run the tokenizer only when the source, language, or adapter changes.
     */
    private readonly sourceLines = computed(() => {
        const code = this.code();
        const incremental = this.incrementalHighlighter();
        if (incremental) return this.incrementalCache.resolve(code, this.language(), incremental);
        if (!this.highlighter())
            return this.plainLinesCache.resolve(code, '', PLAIN_TEXT_HIGHLIGHTER);
        return splitCodeBlockLines(
            code,
            tokenizeCodeBlock(code, this.language(), this.highlighter()),
        );
    });

    /**
     * Sets keep line decoration linear even with many marked line numbers.
     */
    private readonly annotatedLines = computed<readonly UiCodeBlockRenderedLine[]>(() => {
        const highlighted = new Set(this.highlightedLines());
        const added = new Set(this.addedLines());
        const removed = new Set(this.removedLines());
        const lines = this.sourceLines();
        const candidateStart = positiveCodeBlockInteger(this.startLine(), 1);
        const start =
            candidateStart <= Number.MAX_SAFE_INTEGER - lines.length + 1 ? candidateStart : 1;
        return lines.map((line, index) => {
            const number = start + index;
            let diff: UiCodeBlockDiff | null = null;
            let role: 'insertion' | 'deletion' | null = null;
            if (removed.has(number)) {
                diff = 'removed';
                role = 'deletion';
            } else if (added.has(number)) {
                diff = 'added';
                role = 'insertion';
            }
            const previous = this.renderedLineCache.get(line);
            const isHighlighted = highlighted.has(number);
            if (
                previous?.number === number &&
                previous.highlighted === isHighlighted &&
                previous.diff === diff
            ) {
                return previous;
            }
            const rendered: UiCodeBlockRenderedLine = {
                number,
                tokens: line.tokens,
                highlighted: isHighlighted,
                diff,
                role,
            };
            this.renderedLineCache.set(line, rendered);
            return rendered;
        });
    });

    /**
     * Show the expansion control only when collapsing would hide lines.
     */
    protected readonly canCollapse = computed(
        () =>
            this.collapsible() &&
            this.sourceLines().length > positiveCodeBlockInteger(this.collapsedLines(), 12),
    );

    /**
     * Honor `expanded` only when collapsing is available.
     */
    protected readonly isCollapsed = computed(() => this.canCollapse() && !this.expanded());

    /**
     * Render only visible lines when collapsed. Copying always reads `code`.
     */
    protected readonly visibleLines = computed(() => {
        const lines = this.annotatedLines();
        return this.isCollapsed()
            ? lines.slice(0, positiveCodeBlockInteger(this.collapsedLines(), 12))
            : lines;
    });

    /**
     * Reserve space for diff markers on every line to keep the text aligned.
     */
    protected readonly hasDiff = computed(
        () =>
            (this.addedLines().length > 0 || this.removedLines().length > 0) &&
            this.annotatedLines().some((line) => line.diff !== null),
    );

    /**
     * Hide the default header only when it has neither labels nor actions.
     */
    protected readonly hasHeader = computed(() =>
        Boolean(
            this.filename() ||
            this.language() ||
            this.showCopy() ||
            this.customHeader() ||
            this.customActions(),
        ),
    );

    /**
     * Styles the root with semantic theme tokens and custom utilities.
     */
    protected readonly hostClass = computed(() =>
        cn(
            'ui-code-block block min-w-0 overflow-hidden rounded-xl border border-border bg-muted/30 text-foreground',
            this.className(),
        ),
    );

    /**
     * Emits a model change on native button activation, including in controlled mode.
     */
    protected toggleExpanded(): void {
        this.expanded.update((value) => !value);
    }
}
