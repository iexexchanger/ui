import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import { Bell, ShieldCheck, Trash } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiAlertDialogComponent,
    UiAlertDialogTriggerComponent,
    UiAlertDialogContentComponent,
    UiAlertDialogHeaderComponent,
    UiAlertDialogTitleComponent,
    UiAlertDialogDescriptionComponent,
    UiAlertDialogFooterComponent,
    UiAlertDialogCancelComponent,
    UiAlertDialogActionComponent,
    UiAlertDialogMediaComponent,
    UiAlertDialogBodyComponent,
} from '@ui/components/alert-dialog';

/**
 * Shows sizes, icons, destructive actions, pending state, and RTL. An outside click triggers an
 * animation and leaves the confirmation open.
 */
@Component({
    selector: 'iex-alert-dialog-examples',
    imports: [
        UiIconComponent,
        UiButtonComponent,
        UiAlertDialogComponent,
        UiAlertDialogTriggerComponent,
        UiAlertDialogContentComponent,
        UiAlertDialogHeaderComponent,
        UiAlertDialogTitleComponent,
        UiAlertDialogDescriptionComponent,
        UiAlertDialogFooterComponent,
        UiAlertDialogCancelComponent,
        UiAlertDialogActionComponent,
        UiAlertDialogMediaComponent,
        UiAlertDialogBodyComponent,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="min-w-0 rounded-xl bg-background p-3 text-foreground sm:p-4"
        >
            <div class="flex flex-wrap gap-3">
                <ui-alert-dialog>
                    <ui-alert-dialog-trigger>
                        <button uiButton variant="outline">Default confirmation</button>
                    </ui-alert-dialog-trigger>
                    <ui-alert-dialog-content>
                        <ui-alert-dialog-header>
                            <ui-alert-dialog-title>
                                Continue with this action?
                            </ui-alert-dialog-title>
                            <ui-alert-dialog-description>
                                Check the details before confirming. Clicking outside gently reminds
                                you to make a choice.
                            </ui-alert-dialog-description>
                        </ui-alert-dialog-header>
                        <ui-alert-dialog-footer>
                            <ui-alert-dialog-cancel>Cancel</ui-alert-dialog-cancel>
                            <ui-alert-dialog-action (click)="status.set('Action confirmed')">
                                Continue
                            </ui-alert-dialog-action>
                        </ui-alert-dialog-footer>
                    </ui-alert-dialog-content>
                </ui-alert-dialog>
                <ui-alert-dialog>
                    <ui-alert-dialog-trigger>
                        <button uiButton variant="outline">Compact with icon</button>
                    </ui-alert-dialog-trigger>
                    <ui-alert-dialog-content size="sm">
                        <ui-alert-dialog-header>
                            <ui-alert-dialog-media>
                                <ui-icon [icon]="bellIcon" />
                            </ui-alert-dialog-media>
                            <ui-alert-dialog-title>Allow notifications?</ui-alert-dialog-title>
                            <ui-alert-dialog-description>
                                Receive updates about important order changes.
                            </ui-alert-dialog-description>
                        </ui-alert-dialog-header>
                        <ui-alert-dialog-footer>
                            <button uiAlertDialogCancel>Later</button>
                            <button
                                uiAlertDialogAction
                                (click)="status.set('Notifications enabled')"
                            >
                                Allow
                            </button>
                        </ui-alert-dialog-footer>
                    </ui-alert-dialog-content>
                </ui-alert-dialog>
                <ui-alert-dialog>
                    <ui-alert-dialog-trigger>
                        <button uiButton variant="destructive">Delete draft</button>
                    </ui-alert-dialog-trigger>
                    <ui-alert-dialog-content>
                        <ui-alert-dialog-header>
                            <ui-alert-dialog-media class="bg-destructive/10 text-destructive">
                                <ui-icon [icon]="trashIcon" />
                            </ui-alert-dialog-media>
                            <ui-alert-dialog-title>Delete draft?</ui-alert-dialog-title>
                            <ui-alert-dialog-description>
                                The draft will be removed from this demo. Other data remains
                                available.
                            </ui-alert-dialog-description>
                        </ui-alert-dialog-header>
                        <ui-alert-dialog-footer>
                            <button uiAlertDialogCancel>Cancel</button>
                            <button
                                uiAlertDialogAction
                                variant="destructive"
                                (click)="status.set('Draft deleted in this demo')"
                            >
                                Delete
                            </button>
                        </ui-alert-dialog-footer>
                    </ui-alert-dialog-content>
                </ui-alert-dialog>
                <ui-alert-dialog [(open)]="asyncOpen">
                    <ui-alert-dialog-trigger>
                        <button uiButton variant="outline">Waiting for the result</button>
                    </ui-alert-dialog-trigger>
                    <ui-alert-dialog-content [closeOnEscape]="!saving()">
                        <ui-alert-dialog-header>
                            <ui-alert-dialog-media>
                                <ui-icon [icon]="shieldIcon" />
                            </ui-alert-dialog-media>
                            <ui-alert-dialog-title>Save settings?</ui-alert-dialog-title>
                            <ui-alert-dialog-description>
                                The dialog closes when the local action completes.
                            </ui-alert-dialog-description>
                        </ui-alert-dialog-header>
                        <ui-alert-dialog-footer>
                            <button uiAlertDialogCancel [disabled]="saving()">Cancel</button>
                            <button
                                uiAlertDialogAction
                                [closeOnClick]="false"
                                [disabled]="saving()"
                                (click)="save()"
                            >
                                {{ saving() ? 'Saving…' : 'Save' }}
                            </button>
                        </ui-alert-dialog-footer>
                    </ui-alert-dialog-content>
                </ui-alert-dialog>
                <ui-alert-dialog size="lg">
                    <ui-alert-dialog-trigger>
                        <button uiButton variant="outline">Long content</button>
                    </ui-alert-dialog-trigger>
                    <ui-alert-dialog-content>
                        <ui-alert-dialog-header>
                            <ui-alert-dialog-title>Check the terms</ui-alert-dialog-title>
                            <ui-alert-dialog-description>
                                Content scrolls inside the dialog while the document keeps its
                                position.
                            </ui-alert-dialog-description>
                        </ui-alert-dialog-header>
                        <ui-alert-dialog-body>
                            @for (index of paragraphs; track index) {
                                <p class="mb-4">
                                    Item {{ index }}. Review the details and confirm only after
                                    reviewing it.
                                </p>
                            }
                        </ui-alert-dialog-body>
                        <ui-alert-dialog-footer>
                            <button uiAlertDialogCancel>Cancel</button>
                            <button uiAlertDialogAction>Read</button>
                        </ui-alert-dialog-footer>
                    </ui-alert-dialog-content>
                </ui-alert-dialog>
                <div dir="rtl">
                    <ui-alert-dialog>
                        <ui-alert-dialog-trigger>
                            <button uiButton variant="outline">تأكيد الإجراء</button>
                        </ui-alert-dialog-trigger>
                        <ui-alert-dialog-content>
                            <ui-alert-dialog-header>
                                <ui-alert-dialog-media>
                                    <ui-icon [icon]="bellIcon" />
                                </ui-alert-dialog-media>
                                <ui-alert-dialog-title>تفعيل الإشعارات؟</ui-alert-dialog-title>
                                <ui-alert-dialog-description>
                                    تلقي إشعارات حول التغييرات المهمة.
                                </ui-alert-dialog-description>
                            </ui-alert-dialog-header>
                            <ui-alert-dialog-footer>
                                <button uiAlertDialogCancel>إلغاء</button>
                                <button uiAlertDialogAction>متابعة</button>
                            </ui-alert-dialog-footer>
                        </ui-alert-dialog-content>
                    </ui-alert-dialog>
                </div>
            </div>
            <button
                uiButton
                variant="outline"
                class="mt-6"
                [attr.aria-pressed]="dark()"
                (click)="dark.set(!dark())"
            >
                Dark Alert Dialog theme
            </button>
            <p class="mt-3 text-sm text-muted-foreground" role="status">{{ status() }}</p>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertDialogExamplesComponent {
    private readonly destroyRef = inject(DestroyRef);
    private saveTimer: ReturnType<typeof setTimeout> | null = null;
    protected readonly dark = signal(false);
    protected readonly saving = signal(false);
    protected readonly asyncOpen = signal(false);
    protected readonly status = signal(
        'Click outside: the motion is preserved and the dialog remains open.',
    );
    protected readonly trashIcon = Trash;
    protected readonly bellIcon = Bell;
    protected readonly shieldIcon = ShieldCheck;
    protected readonly paragraphs = Array.from({ length: 20 }, (_, index) => index + 1);

    /**
     * Cancels the pending action on navigation so it cannot update a destroyed view.
     */
    constructor() {
        this.destroyRef.onDestroy(() => {
            if (this.saveTimer !== null) {
                clearTimeout(this.saveTimer);
            }
        });
    }

    /**
     * Simulates a save locally and closes the dialog on success. Repeated clicks while pending
     * create no extra timers.
     */
    protected save(): void {
        if (this.saving()) {
            return;
        }
        this.saving.set(true);
        this.saveTimer = setTimeout(() => {
            this.saveTimer = null;
            this.saving.set(false);
            this.asyncOpen.set(false);
            this.status.set('Settings saved in this demo');
        }, 700);
    }
}
