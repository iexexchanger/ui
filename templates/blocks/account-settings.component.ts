import {
    ChangeDetectionStrategy,
    Component,
    DestroyRef,
    computed,
    effect,
    inject,
    input,
    linkedSignal,
    model,
    signal,
} from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import { UiInputDirective } from '@ui/components/input/input.directive';

/**
 * Edit one display name in a protected dialog. Escape, Close and outside clicks follow
 * the application's unsaved changes policy. A failed save keeps the draft available.
 */
@Component({
    selector: 'iex-account-settings',
    imports: [
        UiButtonComponent,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogTriggerDirective,
        UiDialogCloseDirective,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
        UiInputDirective,
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-dialog [unsavedChanges]="dirty()" [editRevision]="draft()" (openChange)="resetEditor()">
            <button type="button" uiButton uiDialogTrigger variant="outline" i18n>
                Edit account
            </button>
            <ui-dialog-content size="sm" [showCloseButton]="false">
                <ui-dialog-title i18n>Account settings</ui-dialog-title>
                <ui-dialog-description i18n>
                    Choose the name other people see.
                </ui-dialog-description>
                <form class="grid gap-4" (submit)="save($event)" [attr.aria-busy]="saving()">
                    <label class="grid gap-2 text-sm">
                        <span i18n>Display name</span>
                        <input
                            #field
                            uiInput
                            name="displayName"
                            autocomplete="nickname"
                            required
                            maxlength="80"
                            [value]="draft()"
                            [readOnly]="saving()"
                            (input)="edit(field.value)"
                        />
                    </label>
                    @if (state() === 'failed') {
                        <p role="alert" class="text-sm text-destructive" i18n>
                            Could not save your changes. Try again.
                        </p>
                    } @else if (state() === 'saved') {
                        <p role="status" class="text-sm text-muted-foreground" i18n>
                            Changes saved.
                        </p>
                    }
                    <div class="flex flex-wrap gap-2">
                        <button uiButton type="submit" [disabled]="!canSave()">
                            @if (saving()) {
                                <span i18n>Saving…</span>
                            } @else {
                                <span i18n>Save changes</span>
                            }
                        </button>
                        <button uiButton uiDialogClose type="button" variant="outline" i18n>
                            Close
                        </button>
                    </div>
                </form>
            </ui-dialog-content>
        </ui-dialog>
    `,
})
export class AccountSettingsComponent {
    /**
     * Committed display name. External replacements start a fresh draft.
     * User edits emit only after the host accepts the trimmed value.
     */
    readonly displayName = model.required<string>();
    /**
     * Return true to confirm a save. Honor the cancellation signal if the user discards
     * the draft or the view is destroyed. Omitting the callback commits locally.
     */
    readonly persist = input<(value: string, signal: AbortSignal) => boolean | Promise<boolean>>();

    private readonly request = signal<{
        readonly baseline: string;
        readonly controller: AbortController;
    } | null>(null);
    protected readonly draft = linkedSignal(() => this.displayName());
    protected readonly state = linkedSignal<string, 'idle' | 'saved' | 'failed'>({
        source: this.displayName,
        computation: () => 'idle',
    });
    protected readonly saving = computed(() => this.request() !== null);
    protected readonly dirty = computed(() => this.draft() !== this.displayName());
    protected readonly canSave = computed(
        () => this.dirty() && !this.saving() && this.draft().trim().length > 0,
    );

    /**
     * Cancel a pending save when the host replaces its baseline or removes the editor.
     * The replacement draft must be editable even if the old callback never settles.
     */
    constructor() {
        effect(() => {
            const pending = this.request();
            if (pending && pending.baseline !== this.displayName()) {
                this.cancelSave();
            }
        });
        inject(DestroyRef).onDestroy(() => this.cancelSave());
    }

    /**
     * Start each session from committed data. A canceled close never changes visibility
     * and therefore never invokes this reset.
     */
    protected resetEditor(): void {
        this.cancelSave();
        this.draft.set(this.displayName());
        this.state.set('idle');
    }

    /**
     * Clear feedback for a previous submission as soon as the user edits the name.
     */
    protected edit(value: string): void {
        this.draft.set(value);
        this.state.set('idle');
    }

    /**
     * Only accept a result for the draft and baseline that initiated it. If the editor
     * closes and reopens, a late result cannot clear the next session's request.
     */
    protected async save(event: SubmitEvent): Promise<void> {
        event.preventDefault();
        if (!this.canSave()) {
            return;
        }
        const request = new AbortController();
        const baseline = this.displayName();
        const draft = this.draft();
        const value = draft.trim();
        this.request.set({ baseline, controller: request });
        this.state.set('idle');
        const persist = this.persist();
        let accepted: boolean;
        try {
            accepted = persist ? await persist(value, request.signal) : true;
        } catch {
            accepted = false;
        }
        if (request.signal.aborted) {
            return;
        }
        this.request.set(null);
        if (this.displayName() !== baseline || this.draft() !== draft) {
            return;
        }
        if (!accepted) {
            this.state.set('failed');
            return;
        }
        this.displayName.set(value);
        this.draft.set(value);
        this.state.set('saved');
    }

    /**
     * Release the form before notifying the host. Its abort handler can run synchronously
     * and start another interaction with the editor.
     */
    private cancelSave(): void {
        const pending = this.request();
        this.request.set(null);
        pending?.controller.abort();
    }
}
