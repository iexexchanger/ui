import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Displays the keyboard shortcut for a command.
 */
@Component({
    selector: 'ui-command-shortcut',
    template: `<ng-content />`,
    host: {
        'data-slot': 'command-shortcut',
        '[class]': 'hostClass()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiCommandShortcutComponent {

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Resolved shortcut classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'ml-auto text-xs tracking-widest text-muted-foreground',
            this.className(),
        );
    });
}
