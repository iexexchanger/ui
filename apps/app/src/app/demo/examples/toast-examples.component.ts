import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { take, timer } from 'rxjs';
import type { Subscription } from 'rxjs';
import { UiButtonComponent } from '@ui/components/button';
import { UI_TOAST_POSITIONS, UiToastService, UiToasterComponent } from '@ui/components/toast';
import type { UiToastPosition } from '@ui/components/toast';
import { ThemeService } from '@ui/core/theme';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Owns the Toast examples and their local state. The component page loads this module
 * independently, and the section overview reuses the same cards.
 */
@Component({
    selector: 'iex-toast-detailed-examples',
    imports: [ExampleCardComponent, UiButtonComponent, UiToasterComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Toast"
            description="Show several notifications, then hover over the stack or press F6 to expand it."
            packageName="@ui/components/toast"
        >
            <div class="example-stack">
                <div class="example-row">
                    <label class="text-sm">
                        Placement
                        <select
                            #position
                            class="ml-2 rounded-md border border-border bg-background p-2"
                            aria-label="Notification placement"
                            (change)="setToastPosition(position.value)"
                        >
                            <option value="bottom-right">Bottom right</option>
                            <option value="bottom-center">Bottom center</option>
                            <option value="bottom-left">Bottom left</option>
                            <option value="top-right">Top right</option>
                            <option value="top-center">Top center</option>
                            <option value="top-left">Top left</option>
                        </select>
                    </label>
                </div>
                <div class="example-row text-sm">
                    <label>
                        <input #rich type="checkbox" (change)="toastRichColors.set(rich.checked)" />
                        Rich colors
                    </label>
                    <label>
                        <input
                            #expanded
                            type="checkbox"
                            (change)="toastExpanded.set(expanded.checked)"
                        />
                        Expanded stack
                    </label>
                    <label>
                        <input
                            #progress
                            type="checkbox"
                            (change)="toastProgress.set(progress.checked)"
                        />
                        Duration indicator
                    </label>
                    <label>
                        <input
                            #persistent
                            type="checkbox"
                            (change)="toastPersistent.set(persistent.checked)"
                        />
                        Keep notifications open
                    </label>
                </div>
                <div class="example-row">
                    <button uiButton variant="outline" (click)="showToast()">
                        Show notification
                    </button>
                    <button uiButton variant="outline" (click)="showSuccessToast()">Success</button>
                    <button uiButton variant="outline" (click)="showWarningToast()">Warning</button>
                    <button uiButton variant="outline" (click)="showErrorToast()">Error</button>
                    <button uiButton variant="outline" (click)="showInfoToast()">
                        Information
                    </button>
                </div>
                <div class="example-row">
                    <button uiButton variant="outline" (click)="showToastStack()">
                        Stack of three
                    </button>
                    <button uiButton variant="outline" (click)="showToastSequence()">
                        Quick sequence
                    </button>
                    <button uiButton variant="outline" (click)="showLongToast()">Long text</button>
                    <button uiButton variant="outline" (click)="showPromiseToast()">
                        Updating
                    </button>
                    <button uiButton variant="ghost" (click)="clearToasts()">
                        Clear notifications
                    </button>
                    <button
                        uiButton
                        variant="ghost"
                        [attr.aria-pressed]="theme.isDarkTheme()"
                        (click)="theme.toggleBetweenLightAndDark()"
                    >
                        Dark theme
                    </button>
                </div>
            </div>
            <ui-toaster
                [position]="toastPosition()"
                [richColors]="toastRichColors()"
                [expand]="toastExpanded()"
                [progressBar]="toastProgress()"
                [duration]="toastPersistent() ? persistentDuration : 5000"
            />
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ToastDetailedExamplesComponent {
    private readonly toast = inject(UiToastService);

    private readonly destroyRef = inject(DestroyRef);

    private toastSequence: Subscription | null = null;

    protected readonly theme = inject(ThemeService);

    protected readonly toastPosition = signal<UiToastPosition>('bottom-right');

    protected readonly toastRichColors = signal(false);

    protected readonly toastExpanded = signal(false);

    protected readonly toastProgress = signal(false);

    protected readonly toastPersistent = signal(false);

    protected readonly persistentDuration = Number.POSITIVE_INFINITY;

    /**
     * Accepts only supported toast positions.
     *
     * @param value Selected value. An unknown string leaves the current position unchanged.
     */
    protected setToastPosition(value: string): void {
        const position = UI_TOAST_POSITIONS.find((position) => position === value);
        if (position) {
            this.toastPosition.set(position);
        }
    }

    /**
     * Shows a standard toast with an optional action.
     */
    protected showToast(): void {
        this.toast.show('Event created', {
            description: 'Sunday, December 3, at 9:00 AM',
            action: { label: 'Cancel' },
        });
    }

    /**
     * Confirms that the example saved successfully.
     */
    protected showSuccessToast(): void {
        this.toast.success('Changes saved', {
            description: 'All data has been updated successfully.',
        });
    }

    /**
     * Shows a warning that needs the user's attention.
     */
    protected showWarningToast(): void {
        this.toast.warning('Check your settings', {
            description: 'Some fields need your attention.',
        });
    }

    /**
     * Displays an error with a clear next step.
     */
    protected showErrorToast(): void {
        this.toast.error('Unable to save', {
            description: 'Check your connection and try again.',
        });
    }

    /**
     * Shows an informational message that requires no action.
     */
    protected showInfoToast(): void {
        this.toast.info('Update available', {
            description: 'The new version is ready to install.',
        });
    }

    /**
     * Creates three distinct cards to check stack order, expansion, and collapse.
     */
    protected showToastStack(): void {
        this.showToast();
        this.showSuccessToast();
        this.showInfoToast();
    }

    /**
     * Exercises stack layout while earlier cards are still appearing. Restarting replaces the
     * sequence. Destroying the example clears its timer.
     */
    protected showToastSequence(): void {
        this.toastSequence?.unsubscribe();
        this.toastSequence = timer(0, 160)
            .pipe(take(8), takeUntilDestroyed(this.destroyRef))
            .subscribe((index) => {
                this.toast.show(`Notification ${index + 1}`, {
                    description: 'A new message was added to the current stack.',
                });
            });
    }

    /**
     * Demonstrates how long text wraps and changes the card's natural height.
     */
    protected showLongToast(): void {
        this.toast.show('Team invitation sent', {
            description:
                'An invitation email has been sent. After confirming their address, the new member can access the project and work with the team.',
            action: { label: 'Cancel' },
        });
    }

    /**
     * Updates the existing card when the simulated asynchronous operation finishes.
     */
    protected showPromiseToast(): void {
        // Completing the request updates the card in place and lets its height adjust.
        void this.toast.promise(new Promise<void>((resolve) => setTimeout(resolve, 1600)), {
            loading: 'Saving changes…',
            success: 'Changes saved',
            error: 'Unable to save',
            successDescription: 'You can continue working.',
        });
    }

    /**
     * Clears the demo queue and stops its timers.
     */
    protected clearToasts(): void {
        this.toastSequence?.unsubscribe();
        this.toast.clearAll();
    }
}
