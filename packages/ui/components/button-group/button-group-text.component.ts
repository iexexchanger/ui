import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Text, prefix, or field label inside the shared group border. The `label[uiButtonGroupText]`
 * variant preserves the native `for` association, so clicking the label focuses the input without
 * extra handlers.
 */
@Component({
    selector: 'ui-button-group-text, [uiButtonGroupText]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'button-group-text',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiButtonGroupTextComponent {
    /**
     * Custom classes. Adjacent controls determine the height.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Use flex layout for `ui-icon` so the text baseline cannot shift the icon.
     */
    protected readonly hostClass = computed<string>(() =>
        cn(
            'flex items-center gap-2 rounded-lg border border-border bg-muted px-2.5 text-sm font-medium',
            '[&_svg]:pointer-events-none [&_svg:not([class*=size-])]:size-4!',
            '[&_ui-icon]:inline-flex',
            this.className(),
        ),
    );
}
