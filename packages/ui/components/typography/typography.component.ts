import { ChangeDetectionStrategy, Component, input, ViewEncapsulation } from '@angular/core';

import type { UiTypographyPreset } from './typography.types';

/**
 * Applies Typeset styles to rich text. Use `uiTypography` on a native `article`, `section`, or
 * `div` without an extra wrapper. Preserves nested semantics for Angular templates and standard
 * `innerHTML` bindings. Styles stay within `typeset`. Exclude nested widgets with the `not-typeset`
 * class or `data-not-typeset` attribute.
 */
@Component({
    selector: 'ui-typography, [uiTypography]',
    template: '<ng-content />',
    styleUrls: ['./typography.component.css', './typography-content.css'],
    // Projected markup and `innerHTML` lack Angular's style encapsulation attributes. Scope every
    // selector to the `typeset` container and respect excluded subtrees so global registration
    // leaves unrelated UI untouched.
    encapsulation: ViewEncapsulation.None,
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: {
        class: 'typeset',
        'data-slot': 'typography',
        '[attr.data-preset]': 'preset()',
    },
})
export class UiTypographyComponent {
    /**
     * Selects font size, line height, and block spacing. `default` inherits the surrounding font
     * size. Use `compact` for short messages and `reading` for long articles. Fine-tune
     * `--typeset-size`, `--typeset-leading`, and `--typeset-flow` on the container.
     */
    readonly preset = input<UiTypographyPreset>('default');
}
