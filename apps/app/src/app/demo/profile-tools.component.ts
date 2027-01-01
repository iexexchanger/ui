import { Clipboard } from '@angular/cdk/clipboard';
import {
    ChangeDetectionStrategy,
    Component,
    DOCUMENT,
    afterNextRender,
    computed,
    inject,
    input,
    signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input/input.directive';
import { UiDraftValueDirective } from '@ui/utils/draft-value.directive';
import { DesignSession } from './designer/design-session';
import type { ThemeDraft } from './theme-builder.model';

/**
 * Compares the active theme with an immutable customer revision. Only an explicit Restore
 * changes the live preview. Opening a shared link is reversible in a single undo step.
 */
@Component({
    selector: 'iex-profile-tools',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiDraftValueDirective, RouterLink, UiButtonComponent, UiInputDirective],
    templateUrl: './profile-tools.component.html',
    styleUrl: './profile-tools.component.css',
})
export class ProfileToolsComponent {
    private readonly document = inject(DOCUMENT);
    private readonly clipboard = inject(Clipboard);
    protected readonly session = inject(DesignSession);
    /**
     * Shares the editor's active palette and undo history. Saving a revision captures
     * a separate immutable profile without replacing the draft in the parent.
     */
    readonly draft = input.required<ThemeDraft>();
    protected readonly densities = ['default', 'compact', 'comfortable'] as const;
    protected readonly feedback = signal('');
    protected readonly changedCount = computed(() => {
        const draft = this.draft();
        return (
            draft.changes().length +
            Number(draft.parent().density !== draft.profile().density) +
            Number(draft.parent().motion !== draft.profile().motion)
        );
    });

    /**
     * Read the URL fragment after hydration. A fragment is local to the browser, so
     * server output always starts from the request's own draft.
     */
    constructor() {
        afterNextRender(() => {
            const hash = this.document.location.hash;
            if (!hash.startsWith('#profile=')) return;
            try {
                const text = decodeURIComponent(hash.slice(9));
                if (text.length > 65536) throw new Error('Profile too large.');
                this.draft().importText(text);
                this.feedback.set('Preview loaded. Undo to return to the previous profile.');
            } catch {
                this.feedback.set('This profile link is invalid. Your draft is unchanged.');
            }
        });
    }

    /**
     * Confirms a named version without transferring it to another service.
     */
    protected save(name: HTMLInputElement): void {
        this.session.save(name.value, this.draft().profile());
        const saved = this.session.revisions()[0];
        if (saved) this.draft().compare(saved.profile);
        name.value = '';
        this.feedback.set(
            'Revision saved in this tab. Export the profile to keep it after a reload.',
        );
    }

    /**
     * Copies a link containing only validated settings, excluding original query parameters.
     * Reject oversized links so the exported JSON file remains the reliable fallback.
     */
    protected share(): void {
        const url = new URL(this.document.location.href);
        url.search = '';
        url.hash = 'profile=' + encodeURIComponent(JSON.stringify(this.draft().profile()));
        if (url.href.length > 32000 || !this.clipboard.copy(url.href)) {
            this.feedback.set('Could not copy the link. Download the profile instead.');
            return;
        }
        this.feedback.set('Preview link copied. Anyone with the link can read the profile.');
    }
}
