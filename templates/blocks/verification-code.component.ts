import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiInputOtpComponent,
    UiInputOtpGroupComponent,
    UiInputOtpSlotComponent,
} from '@ui/components/input-otp';

/**
 * Collect a six-digit code and submit only on an explicit action. The host controls delivery,
 * verification and retry limits. The block keeps the editable value in memory.
 */
@Component({
    selector: 'iex-verification-code',
    imports: [
        UiInputOtpComponent,
        UiInputOtpGroupComponent,
        UiInputOtpSlotComponent,
        UiButtonComponent,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form class="grid min-w-0 gap-4" (submit)="submit($event)" [attr.aria-busy]="pending()">
            <h2 class="font-medium" i18n>Verification code</h2>
            <ui-input-otp
                aria-label="Six-digit code"
                i18n-aria-label
                required
                [maxLength]="6"
                [(value)]="code"
                [disabled]="pending()"
                [invalid]="!!problem()"
            >
                <ui-input-otp-group>
                    @for (index of slots; track index) {
                        <ui-input-otp-slot [index]="index" />
                    }
                </ui-input-otp-group>
            </ui-input-otp>
            @if (problem() && !pending()) {
                <p role="alert" class="text-sm text-destructive">{{ problem() }}</p>
            }
            <div class="flex flex-wrap gap-2">
                <button uiButton type="submit" [disabled]="pending() || !complete()" i18n>
                    Verify
                </button>
                <button
                    uiButton
                    type="button"
                    variant="outline"
                    [disabled]="pending() || !canResend()"
                    (click)="resend()"
                    i18n
                >
                    Send another code
                </button>
            </div>
        </form>
    `,
})
export class VerificationCodeComponent {
    /**
     * Prevent further input during a delivery or verification request.
     */
    readonly pending = input(false);
    /**
     * Set to false while the delivery service requires a delay between requests.
     */
    readonly canResend = input(true);
    /**
     * Optional rejection message. Clear it when starting a replacement request.
     */
    readonly problem = input<string | null>(null);
    /**
     * The six characters are retained as text, including any leading zeros.
     */
    readonly submitted = output<string>();
    /**
     * Ask the application for another code after clearing the previous one.
     */
    readonly resendRequested = output<void>();

    protected readonly slots = [0, 1, 2, 3, 4, 5] as const;
    protected readonly code = signal('');
    protected readonly complete = computed(() => /^\d{6}$/.test(this.code()));

    /**
     * Guard submissions triggered from the keyboard as well as the Verify button.
     */
    protected submit(event: SubmitEvent): void {
        event.preventDefault();
        if (this.complete() && !this.pending()) {
            this.submitted.emit(this.code());
        }
    }

    /**
     * Invalidate the old draft before asking the host to issue another code.
     */
    protected resend(): void {
        if (this.pending() || !this.canResend()) {
            return;
        }
        this.code.set('');
        this.resendRequested.emit();
    }
}
