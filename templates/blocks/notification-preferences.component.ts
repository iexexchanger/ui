import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiSwitchComponent } from '@ui/components/switch';

/**
 * Control individual notification channels. Muting the visible list preserves preferences for
 * channels the host currently hides, for example those managed on another settings screen.
 */
@Component({
    selector: 'iex-notification-preferences',
    imports: [UiSwitchComponent, UiButtonComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <fieldset class="grid min-w-0 gap-3" [disabled]="disabled()">
            <legend class="mb-3 font-medium" i18n>Notifications</legend>
            @for (channel of channels(); track channel) {
                <label class="flex min-w-0 items-center justify-between gap-3">
                    <span class="min-w-0 wrap-anywhere">{{ channel }}</span>
                    <ui-switch
                        name="channels"
                        [value]="channel"
                        [aria-label]="channel"
                        [checked]="enabled().includes(channel)"
                        [disabled]="disabled()"
                        (checkedChange)="toggle(channel, $event)"
                    />
                </label>
            } @empty {
                <p class="text-sm text-muted-foreground" i18n>No channels available.</p>
            }
            <button
                uiButton
                type="button"
                variant="outline"
                class="justify-self-start"
                [disabled]="disabled() || !hasEnabled()"
                (click)="mute()"
                i18n
            >
                Mute all
            </button>
        </fieldset>
    `,
})
export class NotificationPreferencesComponent {
    /**
     * Distinct labels used both for display and as native form values.
     */
    readonly channels = input.required<readonly string[]>();
    /**
     * Selected labels, initially empty. Each change emits a new array for the host to persist.
     */
    readonly enabled = model<readonly string[]>([]);
    /**
     * Lock the group during a request. The default allows changes and form submission.
     */
    readonly disabled = input(false);
    protected readonly hasEnabled = computed(() =>
        this.channels().some((channel: string): boolean => this.enabled().includes(channel)),
    );

    /**
     * Change only the selected channel while preserving the order of other choices.
     */
    protected toggle(channel: string, checked: boolean): void {
        if (checked) {
            this.enabled.set([...this.enabled(), channel]);
            return;
        }
        this.enabled.set(this.enabled().filter((name: string): boolean => name !== channel));
    }

    /**
     * Remove all visible selections and emit a single update for the group.
     */
    protected mute(): void {
        this.enabled.set(
            this.enabled().filter((name: string): boolean => !this.channels().includes(name)),
        );
    }
}
