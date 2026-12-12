import {
    ChangeDetectionStrategy,
    Component,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Groups keycaps for layout only. Put separators such as `+` or `/` directly in the markup.
 */
@Component({
    selector: 'ui-kbd-group',
    template: `
        <span [class]="groupClass()">
            <ng-content />
        </span>
    `,
    styles: [`
        :host {
            display: inline-flex;
        }
    `],
    host: {
        'data-slot': 'kbd-group',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiKbdGroupComponent {

    /**
     * Original classes supplied by the caller.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Classes for the key group.
     */
    protected readonly groupClass = computed<string>(() => {
        return cn(
            'inline-flex items-center gap-1 align-middle',
            this.className(),
        );
    });
}
