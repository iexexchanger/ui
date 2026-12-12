import { Clipboard } from '@angular/cdk/clipboard';
import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    DOCUMENT,
    inject,
    signal,
} from '@angular/core';
import { Check, Link, Plus } from '@lucide/icons';
import {
    UiAvatarComponent,
    UiAvatarFallbackComponent,
    UiAvatarImageComponent,
} from '@ui/components/avatar';
import { UiButtonComponent } from '@ui/components/button';
import { UiCardComponent } from '@ui/components/card';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';

const teamRoles = ['Admin', 'Member', 'Viewer'] as const;

/**
 * A row in the sample team. For new members, the email address doubles as the name and row key.
 * Initials replace the photo without an external request.
 */
interface TeamMember {
    readonly name: string;
    readonly position: string;
    readonly role: (typeof teamRoles)[number];
    readonly photo?: string;
}

/**
 * Demonstrates role changes and invitations in a local team list. The link opens this card
 * without sharing team members or email addresses. State belongs to this instance.
 */
@Component({
    selector: 'iex-home-team',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './home-team.component.html',
    styleUrl: './home-team.component.css',
    imports: [
        UiAvatarComponent,
        UiAvatarFallbackComponent,
        UiAvatarImageComponent,
        UiButtonComponent,
        UiCardComponent,
        UiControlGlyphComponent,
        UiDialogCloseDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
        UiInputDirective,
        UiLabelDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
})
export class HomeTeamComponent {
    private readonly document = inject(DOCUMENT);
    private readonly clipboard = inject(Clipboard);
    private resetTimer: ReturnType<typeof setTimeout> | undefined;

    protected readonly roles = teamRoles;
    protected readonly icons = { plus: Plus, link: Link, check: Check };
    protected readonly members = signal<readonly TeamMember[]>([
        { name: 'Emma Carter', position: 'Product Designer', role: 'Admin', photo: 'emma' },
        { name: 'Liam Brooks', position: 'Frontend Engineer', role: 'Member', photo: 'liam' },
        { name: 'Olivia Reed', position: 'Product Manager', role: 'Member', photo: 'olivia' },
        { name: 'Noah Parker', position: 'Developer', role: 'Viewer', photo: 'noah' },
    ]);

    protected readonly inviteEmail = signal('');
    protected readonly inviteRole = signal<UiSelectValue>('Member');
    protected readonly duplicate = signal(false);
    protected readonly copied = signal(false);
    protected readonly manualLink = signal('');

    /**
     * Cancels the pending feedback reset when the user leaves the home page.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => clearTimeout(this.resetTimer));
    }

    /**
     * Accepts only supported roles and updates the selected row alone.
     *
     * @param member Member whose role menu is open.
     * @param value Selection from the shared single- and multiple-choice control.
     */
    protected changeRole(member: TeamMember, value: UiSelectValue): void {
        const role = this.roles.find((option) => option === value);
        if (role) {
            this.members.update((members) =>
                members.map((row) => (row === member ? { ...row, role } : row)),
            );
        }
    }

    /**
     * Clears the email address and error on each open, including after cancellation.
     */
    protected resetInvitation(): void {
        this.inviteEmail.set('');
        this.inviteRole.set('Member');
        this.duplicate.set(false);
    }

    /**
     * Prepends a member after native email validation. A duplicate address keeps the dialog
     * open and returns focus to the field.
     *
     * @param event Form submission by button or Enter.
     * @param email Email field for correcting a duplicate address.
     * @param dialog Portal owner that returns focus to the invite button.
     * @param list Member list, which may have scrolled before the invitation.
     */
    protected addMember(
        event: Event,
        email: HTMLInputElement,
        dialog: UiDialogComponent,
        list: HTMLUListElement,
    ): void {
        event.preventDefault();
        const name = email.value.trim();
        const role = this.roles.find((option) => option === this.inviteRole());
        if (!name || !role) {
            return;
        }
        const existing = this.members().some(
            (row) => row.name.toLowerCase() === name.toLowerCase(),
        );
        if (existing) {
            this.duplicate.set(true);
            email.focus();
            return;
        }
        this.members.update((members) => [{ name, role, position: 'Demo member' }, ...members]);
        list.scrollTop = 0;
        dialog.closeDialog();
    }

    /**
     * Builds a link from the application base path without the current query parameters. Leaves
     * the link available for manual copying if the browser denies clipboard access.
     */
    protected copyLink(): void {
        const link = new URL('#team', this.document.baseURI).href;
        const copied = this.clipboard.copy(link);
        clearTimeout(this.resetTimer);
        this.copied.set(copied);
        this.manualLink.set(copied ? '' : link);
        if (copied) {
            this.resetTimer = setTimeout(() => this.copied.set(false), 2000);
        }
    }
}
