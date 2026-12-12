import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
} from '@angular/core';

import { cn } from '../../utils';
import { UI_INPUT_OTP_CONTEXT } from './input-otp.tokens';
import { UiInputOtpGroupComponent } from './input-otp-group.component';

/**
 * Displays one character of a one-time code.
 *
 * In connected mode, apply borders and corner radii to the host. The `first:` and `last:`
 * variants must target siblings in the group to style its outer edges correctly.
 */
@Component({
    selector: 'ui-input-otp-slot',
    template: `
        <div class="flex h-full w-full items-center justify-center">
            @if (char()) {
                <span>{{ char() }}</span>
            } @else if (showFakeCaret()) {
                <div class="ui-input-otp-caret"></div>
            }
        </div>
    `,
    styles: [`
        :host {
            display: inline-flex;
            flex: 0 1 auto;
            min-width: 0;
        }

        .ui-input-otp-caret {
            width: 1px;
            height: 1.25rem;
            background: currentColor;
            animation: ui-input-otp-caret-blink 1s steps(2, start) infinite;
        }

        @keyframes ui-input-otp-caret-blink {
            to {
                visibility: hidden;
            }
        }

        @media (prefers-reduced-motion: reduce) {
            .ui-input-otp-caret {
                animation: none !important;
            }
        }
    `],
    host: {
        'data-slot': 'input-otp-slot',
        '[class]': 'hostClass()',
        '(click)': 'onClick()',
    },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UiInputOtpSlotComponent {
    /**
     * Context provided by the root one-time code input.
     */
    protected readonly root = inject(UI_INPUT_OTP_CONTEXT);

    /**
     * Group containing this slot.
     */
    private readonly parentGroup = inject(UiInputOtpGroupComponent, {
        optional: true,
    });

    /**
     * Index of this slot.
     */
    readonly index = input.required<number>();

    /**
     * Original caller-supplied classes.
     */
    readonly className = input<string>('', { alias: 'class' });

    /**
     * Character displayed in this slot.
     */
    protected readonly char = computed<string>(() => {
        return this.root.getCharAt(this.index());
    });

    /**
     * Whether to display a simulated caret.
     */
    protected readonly showFakeCaret = computed<boolean>(() => {
        return this.root.hasFakeCaret(this.index());
    });

    /**
     * Whether this slot belongs to a connected group.
     */
    private readonly isConnected = computed<boolean>(() => {
        return this.parentGroup?.isConnected() ?? false;
    });

    /**
     * CSS classes for the slot host.
     */
    protected readonly hostClass = computed<string>(() => {
        return cn(
            'relative inline-flex h-[var(--ui-otp-slot-size,2.5rem)] w-[var(--ui-otp-slot-size,2.5rem)] items-center justify-center text-sm transition-all',
            this.isConnected()
                ? [
                    'border-y border-e border-input',
                    'first:rounded-s-md first:border-s',
                    'last:rounded-e-md',
                ]
                : 'rounded-md border border-input',
            this.root.isSlotActive(this.index()) && 'z-10 ring-1 ring-ring',
            this.root.isInvalid() && 'border-destructive',
            this.root.isDisabled() ? 'cursor-not-allowed opacity-50' : 'cursor-text',
            this.className(),
        );
    });

    /**
     * Transfers focus when the user clicks the slot.
     */
    protected onClick(): void {
        if (this.root.isDisabled()) {
            return;
        }

        this.root.focusSlot(this.index());
    }
}
