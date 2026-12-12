import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Displays a key symbol such as `<ui-kbd>⌘</ui-kbd>` or a text label such as
 * `<ui-kbd>Ctrl</ui-kbd>`.
 */
@Component({
    selector: 'ui-kbd',
    template: `
        <kbd [class]="kbdClass()">
            <ng-content />
        </kbd>
    `,
    styles: [`
        :host {
            display: inline-flex;
        }
    `],
    host: {
        'data-slot': 'kbd',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiKbdComponent {

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Keycap classes.
     */
    protected readonly kbdClass = computed<string>(() => {
        return cn(
            'inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-border bg-muted/40 px-1.5',
            'font-mono text-[0.75rem] leading-none font-medium text-muted-foreground whitespace-nowrap',
            'shadow-xs',
            this.className(),
        );
    });
}
