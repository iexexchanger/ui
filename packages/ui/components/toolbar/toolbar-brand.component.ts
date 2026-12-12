import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Keeps the app name at the inline start and shares free space with the actions without
 * clipping a nested link's focus ring.
 */
@Component({
    selector: 'ui-toolbar-brand',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'toolbar-brand',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiToolbarBrandComponent {
    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Preserves the logo's intrinsic minimum width as the row narrows.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn('flex min-w-min max-w-full flex-1 items-center justify-start', this.className());
    });
}
