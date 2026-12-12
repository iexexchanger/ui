import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { cn } from '../../utils';

/**
 * Displays a keyboard shortcut beside an action label.
 */
@Component({
    selector: 'ui-dropdown-menu-shortcut',
    template: `
        <ng-content />
    `,
    host: {
        'data-slot': 'dropdown-menu-shortcut',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiDropdownMenuShortcutComponent {
    /**
     * Original custom classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Keyboard shortcut hint styles.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'ms-auto text-xs tracking-widest text-muted-foreground group-data-[highlighted=true]/dropdown-menu-item:text-accent-foreground',
            this.className(),
        );
    });
}
