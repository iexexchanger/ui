import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiIconComponent } from '@ui/utils';
import {
    CircleCheck,
    CircleExclamationPoint,
    Info,
    TriangleExclamationPoint,
    X,
} from '@lucide/icons';
import {
    UiAlertComponent,
    UiAlertTitleComponent,
    UiAlertDescriptionComponent,
    UiAlertActionComponent,
    UiAlertIconDirective,
} from '@ui/components/alert';
import { PageFragmentDirective } from '../demo/page-fragment.directive';
import { UiButtonComponent } from '@ui/components/button';

/**
 * Demonstrates alert variants, icons, long action labels, links, and RTL. Buttons update only
 * local page state.
 */
@Component({
    selector: 'iex-alert-examples',
    imports: [
        PageFragmentDirective,
        UiIconComponent,
        UiAlertComponent,
        UiAlertTitleComponent,
        UiAlertDescriptionComponent,
        UiAlertActionComponent,
        UiAlertIconDirective,
        UiButtonComponent,
    ],
    template: `
        <div
            [class.dark]="dark()"
            class="grid min-w-0 gap-4 rounded-lg bg-background p-2 text-foreground"
        >
            <ui-alert>
                <ui-icon uiAlertIcon [icon]="success" />
                <ui-alert-title>Payment completed</ui-alert-title>
                <ui-alert-description>
                    A receipt has been sent to your email address.
                </ui-alert-description>
            </ui-alert>
            <ui-alert variant="destructive">
                <ui-icon [icon]="error" />
                <ui-alert-title>Payment failed</ui-alert-title>
                <ui-alert-description>
                    Check your details and try again.
                    <a iexPageFragment="alert-examples">Learn more</a>
                </ui-alert-description>
            </ui-alert>
            <ui-alert>
                <ui-icon [icon]="info" />
                <ui-alert-title>
                    {{ enabled() ? 'Notifications enabled' : 'Event notifications are available' }}
                </ui-alert-title>
                <ui-alert-description>Configure them for your project.</ui-alert-description>
                <ui-alert-action>
                    <button
                        uiButton
                        type="button"
                        variant="outline"
                        size="sm"
                        (click)="enabled.set(true)"
                        [disabled]="enabled()"
                    >
                        {{ enabled() ? 'Enabled' : 'Enable' }}
                    </button>
                </ui-alert-action>
            </ui-alert>
            <ui-alert
                class="border-amber-500/25 bg-amber-50 text-amber-900 dark:bg-amber-950 dark:text-amber-100"
            >
                <ui-icon [icon]="warning" />
                <ui-alert-title>Your subscription expires in three days</ui-alert-title>
                <ui-alert-description class="text-amber-800 dark:text-amber-200">
                    Renew to keep access to all project features.
                </ui-alert-description>
                <ui-alert-action>
                    <button
                        uiButton
                        type="button"
                        variant="outline"
                        size="sm"
                        (click)="renewed.set(true)"
                    >
                        {{ renewed() ? 'Request accepted' : 'Renew subscription' }}
                    </button>
                </ui-alert-action>
            </ui-alert>
            <ui-alert>
                <ui-alert-title>Alert without an icon</ui-alert-title>
                <ui-alert-description>Text uses all available width.</ui-alert-description>
            </ui-alert>
            <ui-alert>
                <ui-icon [icon]="info" />
                <ui-alert-description>A short message without a heading.</ui-alert-description>
            </ui-alert>
            @if (dismissible()) {
                <ui-alert>
                    <ui-icon [icon]="info" />
                    <ui-alert-title>Changes saved</ui-alert-title>
                    <ui-alert-action>
                        <button
                            uiButton
                            type="button"
                            variant="ghost"
                            size="icon-xs"
                            aria-label="Dismiss message"
                            (click)="dismissible.set(false)"
                        >
                            <ui-icon [icon]="close" />
                        </button>
                    </ui-alert-action>
                </ui-alert>
            }
            <ui-alert dir="rtl">
                <ui-icon [icon]="success" />
                <ui-alert-title>تم الحفظ بنجاح</ui-alert-title>
                <ui-alert-description>تم تحديث إعدادات حسابك.</ui-alert-description>
                <ui-alert-action>
                    <button uiButton type="button" variant="outline" size="sm">عرض</button>
                </ui-alert-action>
            </ui-alert>
            <button
                uiButton
                type="button"
                variant="outline"
                class="w-fit"
                (click)="dark.update(toggle)"
            >
                Toggle notification theme
            </button>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AlertExamplesComponent {
    protected readonly success = CircleCheck;
    protected readonly error = CircleExclamationPoint;
    protected readonly info = Info;
    protected readonly warning = TriangleExclamationPoint;
    protected readonly close = X;
    protected readonly enabled = signal(false);
    protected readonly renewed = signal(false);
    protected readonly dismissible = signal(true);
    protected readonly dark = signal(false);

    /**
     * Toggles the local theme and preserves saved application settings.
     */
    protected readonly toggle = (value: boolean): boolean => !value;
}
