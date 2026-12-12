import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Displays a currency, domain, counter, or explanation in a group add-on.
 *
 * Text inherits the parent's font weight and uses the add-on's size and color. The native
 * `span[uiInputGroupText]` variant supports semantic captions and `aria-live` regions without an
 * extra Angular wrapper.
 */
@Component({
    selector: 'ui-input-group-text, [uiInputGroupText]',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'input-group-text',
        '[class]': 'hostClasses()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiInputGroupTextComponent {
    /**
     * Additional label classes for wrapping, monospace text, and other overrides. Set `size-*` on
     * the SVG to override the default icon size.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Centers text and icons without stretching dense Font Awesome artwork. Icon size stays
     * independent of the text's font size.
     */
    protected readonly hostClasses = computed<string>(() => {
        return cn(
            'flex min-w-0 items-center gap-2 text-[length:var(--ui-input-font-size,0.875rem)] text-muted-foreground',
            '[&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*=size-])]:size-[var(--ui-input-svg-size,1rem)]',
            '[&_ui-icon]:inline-flex [&_ui-icon]:size-[var(--ui-input-svg-size,1rem)] [&_ui-icon]:shrink-0 [&_ui-icon]:items-center [&_ui-icon]:justify-center',
            '[&_ui-icon_svg[data-provider=fontawesome]:not([class*=size-])]:size-[var(--ui-input-icon-size,0.75rem)]!',
            this.className(),
        );
    });
}
