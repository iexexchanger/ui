import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import {
    UiInputOtpComponent,
    UiInputOtpGroupComponent,
    UiInputOtpSeparatorComponent,
    UiInputOtpSlotComponent,
} from '@ui/components/input-otp';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Input OTP examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-input-otp-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiInputOtpComponent,
        UiInputOtpGroupComponent,
        UiInputOtpSlotComponent,
        UiInputOtpSeparatorComponent,
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Input OTP"
            description="Enter a six-digit code in two groups of three."
            packageName="@ui/components/input-otp"
        >
            <ui-input-otp [maxLength]="6" [(value)]="otpValue">
                <ui-input-otp-group>
                    <ui-input-otp-slot [index]="0" />
                    <ui-input-otp-slot [index]="1" />
                    <ui-input-otp-slot [index]="2" />
                </ui-input-otp-group>
                <ui-input-otp-separator />
                <ui-input-otp-group>
                    <ui-input-otp-slot [index]="3" />
                    <ui-input-otp-slot [index]="4" />
                    <ui-input-otp-slot [index]="5" />
                </ui-input-otp-group>
            </ui-input-otp>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class InputOtpDetailedExamplesComponent {
    protected readonly otpValue = signal('428913');
}
