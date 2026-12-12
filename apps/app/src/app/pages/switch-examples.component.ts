import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';

import { UiButtonComponent } from '@ui/components/button';
import {
    UiFieldComponent,
    UiFieldContentComponent,
    UiFieldDescriptionComponent,
    UiFieldLabelDirective,
    UiFieldTitleComponent,
} from '@ui/components/field';
import { UiLabelDirective } from '@ui/components/label';
import { UiSwitchComponent } from '@ui/components/switch';
import type { UiSwitchChangeEvent } from '@ui/components/switch';

/**
 * Demonstrates Switch sizes, layouts, and states with accessible labels.
 *
 * Settings and form results stay local. Keyboard, wrapping card, and RTL examples all use the
 * component distributed through the registry.
 */
@Component({
    selector: 'iex-switch-examples',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiButtonComponent,
        UiFieldComponent,
        UiFieldContentComponent,
        UiFieldDescriptionComponent,
        UiFieldLabelDirective,
        UiFieldTitleComponent,
        UiLabelDirective,
        UiSwitchComponent,
    ],
    template: `
        <div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="space-y-4" data-example="switch-basic">
                    <h3 class="text-sm font-medium">Default switch</h3>
                    <ui-field orientation="horizontal" class="items-center">
                        <ui-switch id="switch-airplane" [(checked)]="airplane" />
                        <label uiLabel for="switch-airplane">Airplane mode</label>
                    </ui-field>
                </section>

                <section class="space-y-4" data-example="switch-description">
                    <h3 class="text-sm font-medium">Label and description</h3>
                    <ui-field orientation="horizontal">
                        <ui-field-content>
                            <label uiFieldLabel for="switch-devices">On every device</label>
                            <ui-field-description id="switch-devices-description">
                                Sync this setting across your devices.
                            </ui-field-description>
                        </ui-field-content>
                        <ui-switch
                            id="switch-devices"
                            defaultChecked
                            aria-describedby="switch-devices-description"
                        />
                    </ui-field>
                </section>

                <section class="space-y-4" data-example="switch-cards">
                    <h3 class="text-sm font-medium">Select the entire card</h3>
                    @for (option of cardOptions; track option.id) {
                        <label
                            uiFieldLabel
                            [for]="'switch-card-' + option.id"
                            class="cursor-pointer"
                        >
                            <ui-field orientation="horizontal">
                                <ui-field-content>
                                    <ui-field-title [id]="'switch-card-title-' + option.id">
                                        {{ option.label }}
                                    </ui-field-title>
                                    <ui-field-description
                                        [id]="'switch-card-description-' + option.id"
                                    >
                                        {{ option.description }}
                                    </ui-field-description>
                                </ui-field-content>
                                <ui-switch
                                    [id]="'switch-card-' + option.id"
                                    [defaultChecked]="option.checked"
                                    [aria-labelledby]="'switch-card-title-' + option.id"
                                    [aria-describedby]="'switch-card-description-' + option.id"
                                />
                            </ui-field>
                        </label>
                    }
                </section>

                <section class="space-y-4" data-example="switch-states">
                    <h3 class="text-sm font-medium">States</h3>
                    <ui-field orientation="horizontal" disabled class="items-center">
                        <ui-switch id="switch-disabled" disabled />
                        <label uiFieldLabel for="switch-disabled">Disabled</label>
                    </ui-field>
                    <ui-field orientation="horizontal" disabled class="items-center">
                        <ui-switch id="switch-disabled-checked" disabled defaultChecked />
                        <label uiFieldLabel for="switch-disabled-checked">
                            Disabled and enabled
                        </label>
                    </ui-field>
                    <ui-field orientation="horizontal" class="items-center">
                        <ui-switch id="switch-readonly" readonly defaultChecked />
                        <label uiFieldLabel for="switch-readonly">Read only</label>
                    </ui-field>
                    <ui-field orientation="horizontal" invalid>
                        <ui-field-content>
                            <label uiFieldLabel for="switch-invalid">Confirm setting</label>
                            <ui-field-description id="switch-invalid-description">
                                Enable the setting to continue.
                            </ui-field-description>
                        </ui-field-content>
                        <ui-switch
                            id="switch-invalid"
                            aria-invalid="true"
                            aria-describedby="switch-invalid-description"
                        />
                    </ui-field>
                </section>

                <section class="space-y-4" data-example="switch-sizes">
                    <h3 class="text-sm font-medium">Sizes</h3>
                    <ui-field orientation="horizontal" class="items-center">
                        <ui-switch id="switch-small" size="sm" defaultChecked />
                        <label uiFieldLabel for="switch-small">Compact</label>
                    </ui-field>
                    <ui-field orientation="horizontal" class="items-center">
                        <ui-switch id="switch-default" defaultChecked />
                        <label uiFieldLabel for="switch-default">Standard</label>
                    </ui-field>
                </section>

                <section class="space-y-4" data-example="switch-native-form">
                    <h3 class="text-sm font-medium">Native form and reset</h3>
                    <form #nativeForm (submit)="submitNative($event, nativeForm)" class="space-y-4">
                        <ui-field orientation="horizontal" class="items-center">
                            <ui-switch
                                id="switch-native"
                                name="notifications"
                                value="enabled"
                                uncheckedValue="disabled"
                                defaultChecked
                            />
                            <label uiFieldLabel for="switch-native">Receive notifications</label>
                        </ui-field>
                        <div class="flex flex-wrap gap-2">
                            <button uiButton type="submit">Validate setting</button>
                            <button uiButton type="reset" variant="outline">Reset setting</button>
                        </div>
                    </form>
                </section>

                <section class="space-y-4" data-example="switch-angular-forms">
                    <h3 class="text-sm font-medium">Angular Forms</h3>
                    <ui-field
                        orientation="horizontal"
                        class="items-center"
                        [invalid]="notifications.invalid && notifications.touched"
                    >
                        <ui-switch
                            id="switch-reactive"
                            [formControl]="notifications"
                            [invalid]="notifications.invalid && notifications.touched"
                        />
                        <label uiFieldLabel for="switch-reactive">With FormControl</label>
                    </ui-field>
                    <ui-field orientation="horizontal" class="items-center">
                        <ui-switch id="switch-signal" [formField]="preferences.sync" />
                        <label uiFieldLabel for="switch-signal">With Signal Forms</label>
                    </ui-field>
                    <p class="text-sm text-muted-foreground">
                        Notifications: {{ notifications.value ? 'yes' : 'no' }}. Sync:
                        {{ model().sync ? 'yes' : 'no' }}.
                    </p>
                    <button uiButton variant="outline" (click)="notifications.reset()">
                        Reset FormControl
                    </button>
                </section>

                <section class="space-y-4" data-example="switch-cancel">
                    <h3 class="text-sm font-medium">Change canceled</h3>
                    <ui-field orientation="horizontal" class="items-center">
                        <ui-switch
                            id="switch-cancel"
                            defaultChecked
                            (checkedChangeDetails)="keepEnabled($event)"
                        />
                        <label uiFieldLabel for="switch-cancel">Required notifications</label>
                    </ui-field>
                    <ui-field-description>
                        The handler prevents this setting from being disabled.
                    </ui-field-description>
                </section>

                <section class="space-y-4" dir="rtl" data-example="switch-rtl">
                    <h3 class="text-sm font-medium">اتجاه من اليمين إلى اليسار</h3>
                    <ui-field orientation="horizontal">
                        <ui-field-content>
                            <label uiFieldLabel for="switch-rtl">المشاركة عبر الأجهزة</label>
                            <ui-field-description id="switch-rtl-description">
                                مزامنة الإعداد بين أجهزتك.
                            </ui-field-description>
                        </ui-field-content>
                        <ui-switch
                            id="switch-rtl"
                            defaultChecked
                            aria-describedby="switch-rtl-description"
                        />
                    </ui-field>
                </section>
            </div>
            <div class="mt-8 flex flex-wrap items-center gap-3">
                <button
                    uiButton
                    variant="outline"
                    [attr.aria-pressed]="dark()"
                    (click)="dark.set(!dark())"
                >
                    Dark Switch theme
                </button>
                <p class="min-w-0 text-sm text-muted-foreground" role="status">{{ status() }}</p>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SwitchExamplesComponent {
    protected readonly dark = signal(false);
    protected readonly airplane = signal(false);
    protected readonly status = signal('Check the labels and Space key.');
    protected readonly notifications = new FormControl(false, {
        nonNullable: true,
        validators: Validators.requiredTrue,
        updateOn: 'blur',
    });
    protected readonly model = signal({ sync: false });
    protected readonly preferences = form(this.model);
    protected readonly cardOptions = [
        {
            id: 'devices',
            label: 'On every device',
            description: 'Sync settings automatically.',
            checked: true,
        },
        {
            id: 'news',
            label: 'Enable notifications',
            description: 'Notify me when focus mode changes.',
            checked: false,
        },
    ] as const;

    /**
     * Displays the submitted value without reloading the page. With uncheckedValue set,
     * FormData contains exactly one value, either enabled or disabled.
     */
    protected submitNative(event: SubmitEvent, element: HTMLFormElement): void {
        event.preventDefault();
        const value = new FormData(element).get('notifications');
        this.status.set(value === 'enabled' ? 'Notifications enabled.' : 'Notifications disabled.');
    }

    /**
     * Rejects an attempt to switch off before the model changes. The thumb stays in place
     * without another input activation or a manual DOM update.
     */
    protected keepEnabled(event: UiSwitchChangeEvent): void {
        if (!event.checked) {
            event.cancel();
            this.status.set('Required notifications remain enabled.');
        }
    }
}
