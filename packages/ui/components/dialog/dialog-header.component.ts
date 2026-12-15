import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups the title and description at the start of the reading direction. Place the header
 * before the scrollable body to keep it in view without covering any content.
 */
@Component({
    selector: 'ui-dialog-header',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'dialog-header',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDialogHeaderComponent {
    /**
     * Overrides the header layout without changing the body or the footer.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Keeps the title and description closer together than the main panel sections.
     */
    protected readonly hostClass = computed<string>(() =>
        cn('flex min-w-0 shrink-0 flex-col gap-2 text-start', this.className()),
    );
}
