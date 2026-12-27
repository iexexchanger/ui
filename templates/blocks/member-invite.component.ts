import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input/input.directive';
import { UiNativeSelectDirective } from '@ui/components/native-select';

/**
 * Requested invitation. The application validates the chosen role before granting access.
 */
export interface MemberInvitation {
    readonly email: string;
    readonly role: string;
}

/**
 * Invite one member with a role supplied by the host. Preserve browser email validation and
 * leave the entered address available for retries after a failed invitation.
 */
@Component({
    selector: 'iex-member-invite',
    imports: [UiInputDirective, UiNativeSelectDirective, UiButtonComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form
            class="grid max-w-md gap-4"
            [attr.aria-busy]="pending()"
            (submit)="invite($event, email, role.value)"
        >
            <label class="grid gap-2 text-sm">
                <span i18n>Email address</span>
                <input #email uiInput name="email" type="email" required [disabled]="pending()" />
            </label>
            <label class="grid gap-2 text-sm">
                <span i18n>Role</span>
                <select #role uiNativeSelect name="role" required [disabled]="pending()">
                    <option value="" i18n>Choose a role</option>
                    @for (item of roles(); track item) {
                        <option [value]="item">{{ item }}</option>
                    }
                </select>
            </label>
            @if (problem() && !pending()) {
                <p role="alert" class="text-sm text-destructive">{{ problem() }}</p>
            }
            <button
                uiButton
                type="submit"
                class="justify-self-start"
                [disabled]="pending() || !roles().length"
                i18n
            >
                Send invitation
            </button>
        </form>
    `,
})
export class MemberInviteComponent {
    /**
     * Unique, nonempty roles the current operator can offer. No role is preselected.
     */
    readonly roles = input.required<readonly string[]>();
    /**
     * Disable changes while a request is in progress.
     */
    readonly pending = input(false);
    /**
     * Optional host error that leaves both controls available for another attempt.
     */
    readonly problem = input<string | null>(null);
    /**
     * Emit the requested invitation without performing any external delivery.
     */
    readonly invited = output<MemberInvitation>();

    /**
     * Require a valid email and a role still present in the host's current list.
     */
    protected invite(event: SubmitEvent, email: HTMLInputElement, role: string): void {
        event.preventDefault();
        if (this.pending() || !role || !this.roles().includes(role) || !email.checkValidity()) {
            return;
        }
        this.invited.emit({ email: email.value, role });
    }
}
