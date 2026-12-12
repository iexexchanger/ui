import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiPasswordInputComponent } from '@ui/components/password-input';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Password Input examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-password-input-detailed-examples',
    imports: [ExampleCardComponent, UiPasswordInputComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Password Input"
            description="Reveal or clear a password and check its strength as you type."
            packageName="@ui/components/password-input"
        >
            <ui-password-input
                placeholder="API secret"
                aria-label="API secret"
                value="strong-passphrase-22"
                feedback
                toggleMask
                clearable
            />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PasswordInputDetailedExamplesComponent {}
