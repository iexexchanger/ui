import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    input,
} from '@angular/core';

import { cn } from '../../utils';

/**
 * Group of slots in a one-time code input.
 *
 * Slots have a small gap by default. Set `connected=true` to join them into one visual group.
 */
@Component({
    selector: 'ui-input-otp-group',
    template: `<ng-content />`,
    host: {
        'data-slot': 'input-otp-group',
        '[class]': 'hostClass()',
    },
    exportAs: 'uiInputOtpGroup',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiInputOtpGroupComponent {

    /**
     * When true, renders the slots as a single segmented control.
     *
     * When false, leaves a small gap between slots.
     */
    readonly connected = input(false, {
        transform: booleanAttribute,
    });

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Group classes.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'flex min-w-0 items-center',
            this.connected() ? 'gap-0' : 'gap-1',
            this.className(),
        );
    });

    /**
     * Whether the slots form a connected group.
     */
    public isConnected(): boolean {
        return this.connected();
    }
}
