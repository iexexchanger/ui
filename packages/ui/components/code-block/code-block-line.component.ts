import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import type { UiCodeBlockDiff, UiCodeBlockToken } from './code-block.types';

/**
 * Immutable view of a line's text tokens and decorations. Reuse completed lines while their number,
 * diff state, and highlighting remain unchanged.
 */
export interface UiCodeBlockRenderedLine {
    readonly number: number;
    readonly tokens: readonly UiCodeBlockToken[];
    readonly highlighted: boolean;
    readonly diff: UiCodeBlockDiff | null;
    readonly role: 'insertion' | 'deletion' | null;
}

/**
 * Gives each line its own `OnPush` boundary. Appending source reuses existing line inputs so
 * Angular can skip their text bindings. The native `span` retains its `data-slot`, styling, and
 * selectable text without an extra wrapper.
 *
 * @internal Belongs to `UiCodeBlockComponent` and is excluded from the public API.
 */
@Component({
    selector: 'span[uiCodeBlockLineView]',
    template:
        '@for (token of line().tokens; track $index) {<span [attr.data-token]="token.kind">{{ token.text }}</span>}',
    styleUrl: './code-block-line.component.scss',
    host: {
        'data-slot': 'code-block-line',
        '[attr.data-line]': 'line().number',
        '[attr.data-highlighted]': 'line().highlighted ? "" : null',
        '[attr.data-diff]': 'line().diff',
        '[attr.role]': 'line().role',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCodeBlockLineViewComponent {
    /**
     * Immutable snapshot of a single line, rendered as text only.
     */
    readonly line = input.required<UiCodeBlockRenderedLine>();
}
