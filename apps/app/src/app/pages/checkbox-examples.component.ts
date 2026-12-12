import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';

import { UiButtonComponent } from '@ui/components/button';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import type { UiCheckboxChangeEvent } from '@ui/components/checkbox';
import {
    UiFieldComponent,
    UiFieldContentComponent,
    UiFieldDescriptionComponent,
    UiFieldGroupComponent,
    UiFieldLabelDirective,
    UiFieldLegendDirective,
    UiFieldSetDirective,
    UiFieldTitleComponent,
} from '@ui/components/field';
import { UiLabelDirective } from '@ui/components/label';

/**
 * Demonstrates Checkbox composition and Angular Forms adapters. The page displays form results
 * locally and uses typed data for row selection and cancellation.
 */
@Component({
    selector: 'iex-checkbox-examples',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiButtonComponent,
        UiCheckboxComponent,
        UiFieldComponent,
        UiFieldContentComponent,
        UiFieldDescriptionComponent,
        UiFieldGroupComponent,
        UiFieldLabelDirective,
        UiFieldLegendDirective,
        UiFieldSetDirective,
        UiFieldTitleComponent,
        UiLabelDirective,
    ],
    template: `
        <div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="space-y-4">
                    <h3 class="text-sm font-medium">Default checkbox with description</h3>
                    <ui-field-group>
                        <ui-field orientation="horizontal">
                            <ui-checkbox id="checkbox-terms" name="terms" [(checked)]="terms" />
                            <label uiLabel for="checkbox-terms" class="leading-4">
                                I accept the terms
                            </label>
                        </ui-field>
                        <ui-field orientation="horizontal">
                            <ui-checkbox
                                id="checkbox-description"
                                defaultChecked
                                aria-describedby="checkbox-description-text"
                            />
                            <ui-field-content>
                                <label uiFieldLabel for="checkbox-description">
                                    Order notifications
                                </label>
                                <ui-field-description id="checkbox-description-text">
                                    Notify me about status changes and important events.
                                </ui-field-description>
                            </ui-field-content>
                        </ui-field>
                    </ui-field-group>
                </section>

                <section class="space-y-4">
                    <h3 class="text-sm font-medium">States</h3>
                    <ui-field orientation="horizontal" disabled>
                        <ui-checkbox id="checkbox-disabled" disabled />
                        <label uiFieldLabel for="checkbox-disabled">Disabled checkbox</label>
                    </ui-field>
                    <ui-field orientation="horizontal" disabled>
                        <ui-checkbox id="checkbox-disabled-checked" disabled defaultChecked />
                        <label uiFieldLabel for="checkbox-disabled-checked">
                            Disabled and selected
                        </label>
                    </ui-field>
                    <ui-field orientation="horizontal" invalid>
                        <ui-checkbox
                            id="checkbox-invalid"
                            aria-invalid="true"
                            aria-describedby="checkbox-invalid-hint"
                        />
                        <ui-field-content>
                            <label uiFieldLabel for="checkbox-invalid">Consent required</label>
                            <ui-field-description id="checkbox-invalid-hint">
                                Accept the terms to continue.
                            </ui-field-description>
                        </ui-field-content>
                    </ui-field>
                    <ui-field orientation="horizontal">
                        <ui-checkbox id="checkbox-readonly" readonly defaultChecked />
                        <label uiFieldLabel for="checkbox-readonly">Read only</label>
                    </ui-field>
                </section>

                <section class="space-y-4">
                    <h3 class="text-sm font-medium">Select the entire card</h3>
                    <label uiFieldLabel class="cursor-pointer">
                        <ui-field orientation="horizontal">
                            <ui-checkbox
                                id="checkbox-card"
                                aria-labelledby="checkbox-card-title"
                                aria-describedby="checkbox-card-description"
                            />
                            <ui-field-content>
                                <ui-field-title id="checkbox-card-title">
                                    Enable notifications
                                </ui-field-title>
                                <ui-field-description id="checkbox-card-description">
                                    Click anywhere on the card to change the setting.
                                </ui-field-description>
                            </ui-field-content>
                        </ui-field>
                    </label>
                </section>

                <section class="space-y-4">
                    <h3 class="text-sm font-medium">Sizes and padding</h3>
                    <div class="flex flex-wrap items-center gap-6">
                        <label
                            class="flex cursor-pointer flex-col items-center gap-3 text-xs text-muted-foreground"
                        >
                            <ui-checkbox
                                class="size-3"
                                defaultChecked
                                aria-label="Small checkbox"
                            />
                            12 px
                        </label>
                        <label
                            class="flex cursor-pointer flex-col items-center gap-3 text-xs text-muted-foreground"
                        >
                            <ui-checkbox defaultChecked aria-label="Standard checkbox" />
                            16 px
                        </label>
                        <label
                            class="flex cursor-pointer flex-col items-center gap-3 text-xs text-muted-foreground"
                        >
                            <ui-checkbox
                                class="size-5"
                                defaultChecked
                                aria-label="Large checkbox"
                            />
                            20 px
                        </label>
                    </div>
                    <ui-field-description>
                        The checkmark keeps its padding as the checkbox size changes.
                    </ui-field-description>
                </section>

                <section class="space-y-4">
                    <fieldset uiFieldSet>
                        <legend uiFieldLegend>Show on desktop</legend>
                        <ui-field-description>Choose the sections you need.</ui-field-description>
                        <ui-field-group class="gap-4">
                            @for (item of sections; track item.id) {
                                <ui-field orientation="horizontal">
                                    <ui-checkbox
                                        [id]="'checkbox-section-' + item.id"
                                        [name]="item.id"
                                        [defaultChecked]="item.checked"
                                    />
                                    <label
                                        uiFieldLabel
                                        [for]="'checkbox-section-' + item.id"
                                        class="font-normal"
                                    >
                                        {{ item.label }}
                                    </label>
                                </ui-field>
                            }
                        </ui-field-group>
                    </fieldset>
                </section>

                <section class="min-w-0 space-y-4 md:col-span-2">
                    <h3 class="text-sm font-medium">Table and indeterminate selection</h3>
                    <div class="min-w-0 overflow-x-auto rounded-lg border">
                        <table class="w-full text-sm">
                            <thead class="border-b">
                                <tr>
                                    <th class="w-10 p-3 text-start">
                                        <ui-checkbox
                                            aria-label="Select all rows"
                                            [checked]="allSelected()"
                                            [indeterminate]="partiallySelected()"
                                            (checkedChange)="selectAll($event)"
                                        />
                                    </th>
                                    <th class="p-3 text-start font-medium">Name</th>
                                    <th class="hidden p-3 text-start font-medium md:table-cell">
                                        Email
                                    </th>
                                    <th class="p-3 text-start font-medium">Role</th>
                                </tr>
                            </thead>
                            <tbody>
                                @for (row of rows; track row.id) {
                                    <tr
                                        class="border-b last:border-0 data-[state=selected]:bg-muted/50"
                                        [attr.data-state]="
                                            selected().has(row.id) ? 'selected' : null
                                        "
                                    >
                                        <td class="p-3">
                                            <ui-checkbox
                                                [aria-label]="'Select ' + row.name"
                                                [checked]="selected().has(row.id)"
                                                (checkedChange)="selectRow(row.id, $event)"
                                            />
                                        </td>
                                        <td class="break-words p-3">{{ row.name }}</td>
                                        <td
                                            class="hidden break-all p-3 text-muted-foreground md:table-cell"
                                        >
                                            {{ row.email }}
                                        </td>
                                        <td class="break-words p-3 text-muted-foreground">
                                            {{ row.role }}
                                        </td>
                                    </tr>
                                }
                            </tbody>
                        </table>
                    </div>
                    <p class="text-sm text-muted-foreground" role="status">
                        Selected rows: {{ selected().size }} of {{ rows.length }}
                    </p>
                </section>

                <section class="space-y-4">
                    <h3 class="text-sm font-medium">Native form and reset</h3>
                    <form #nativeForm (submit)="submitNative($event, nativeForm)" class="space-y-4">
                        <ui-field orientation="horizontal">
                            <ui-checkbox
                                id="checkbox-native"
                                name="notifications"
                                value="enabled"
                                uncheckedValue="disabled"
                                defaultChecked
                            />
                            <label uiFieldLabel for="checkbox-native">Receive notifications</label>
                        </ui-field>
                        <ui-field orientation="horizontal">
                            <ui-checkbox
                                id="checkbox-required"
                                name="consent"
                                value="accepted"
                                required
                            />
                            <label uiFieldLabel for="checkbox-required">Required consent</label>
                        </ui-field>
                        <div class="flex flex-wrap gap-2">
                            <button uiButton type="submit">Validate form</button>
                            <button uiButton variant="outline" type="reset">
                                Reset checkboxes
                            </button>
                        </div>
                    </form>
                </section>

                <section class="space-y-4">
                    <h3 class="text-sm font-medium">Angular Forms</h3>
                    <ui-field
                        orientation="horizontal"
                        [invalid]="consent.invalid && consent.touched"
                    >
                        <ui-checkbox
                            id="checkbox-reactive"
                            [formControl]="consent"
                            [invalid]="consent.invalid && consent.touched"
                        />
                        <label uiFieldLabel for="checkbox-reactive">Consent with FormControl</label>
                    </ui-field>
                    <ui-field orientation="horizontal">
                        <ui-checkbox id="checkbox-signal" [formField]="preferences.news" />
                        <label uiFieldLabel for="checkbox-signal">
                            Newsletter with Signal Forms
                        </label>
                    </ui-field>
                    <p class="text-sm text-muted-foreground">
                        Consent: {{ consent.value ? 'yes' : 'no' }}. Newsletter:
                        {{ model().news ? 'yes' : 'no' }}.
                    </p>
                    <button uiButton variant="outline" (click)="consent.markAsTouched()">
                        Validate consent
                    </button>
                </section>

                <section class="space-y-4">
                    <h3 class="text-sm font-medium">Change canceled</h3>
                    <ui-field orientation="horizontal">
                        <ui-checkbox
                            id="checkbox-cancel"
                            defaultChecked
                            (checkedChangeDetails)="keepEnabled($event)"
                        />
                        <label uiFieldLabel for="checkbox-cancel">Protected setting</label>
                    </ui-field>
                    <ui-field-description>
                        Example handler that prevents the checkbox from being cleared.
                    </ui-field-description>
                </section>

                <section class="space-y-4" dir="rtl">
                    <h3 class="text-sm font-medium">اتجاه من اليمين إلى اليسار</h3>
                    <ui-field orientation="horizontal">
                        <ui-checkbox
                            id="checkbox-rtl"
                            defaultChecked
                            aria-describedby="checkbox-rtl-hint"
                        />
                        <ui-field-content>
                            <label uiFieldLabel for="checkbox-rtl">تفعيل الإشعارات</label>
                            <ui-field-description id="checkbox-rtl-hint">
                                يمكنك تغيير هذا الاختيار في أي وقت.
                            </ui-field-description>
                        </ui-field-content>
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
                    Dark Checkbox theme
                </button>
                <p class="min-w-0 text-sm text-muted-foreground" role="status">{{ status() }}</p>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CheckboxExamplesComponent {
    protected readonly dark = signal(false);
    protected readonly terms = signal(false);
    protected readonly status = signal('Try toggling with the label or Space key.');
    protected readonly consent = new FormControl(false, {
        nonNullable: true,
        validators: Validators.requiredTrue,
    });
    protected readonly model = signal({ news: false });
    protected readonly preferences = form(this.model);
    protected readonly selected = signal<ReadonlySet<string>>(new Set(['anna']));
    protected readonly rows = [
        { id: 'anna', name: 'Anna', email: 'anna@example.com', role: 'Admin' },
        { id: 'ivan', name: 'Ivan', email: 'ivan@example.com', role: 'Member' },
        { id: 'maria', name: 'Maria', email: 'maria@example.com', role: 'Member' },
        { id: 'alex', name: 'Alex', email: 'alex@example.com', role: 'Editor' },
    ] as const;
    protected readonly sections = [
        { id: 'orders', label: 'Orders', checked: true },
        { id: 'clients', label: 'Customers', checked: true },
        { id: 'reports', label: 'Reports', checked: false },
        { id: 'settings', label: 'Settings', checked: false },
    ] as const;
    protected readonly allSelected = computed(() => this.selected().size === this.rows.length);
    protected readonly partiallySelected = computed(
        () => this.selected().size > 0 && !this.allSelected(),
    );

    /**
     * Selects or clears all rows according to the header checkbox. A new Set lets Angular
     * observe the update without mutating the previous collection.
     */
    protected selectAll(checked: boolean): void {
        this.selected.set(new Set(checked ? this.rows.map((row) => row.id) : []));
    }

    /**
     * Updates one row and recalculates the header's indeterminate state. Other signal consumers
     * retain the previous collection intact.
     */
    protected selectRow(id: string, checked: boolean): void {
        const next = new Set(this.selected());
        if (checked) {
            next.add(id);
        } else {
            next.delete(id);
        }
        this.selected.set(next);
    }

    /**
     * Reads native FormData after browser validation and displays the values locally.
     */
    protected submitNative(event: Event, nativeForm: HTMLFormElement): void {
        event.preventDefault();
        this.status.set(
            Array.from(new FormData(nativeForm), ([name, value]) => `${name}: ${value}`).join('; '),
        );
    }

    /**
     * Cancels a change before the model and native control update. The handler allows enabling
     * the protected option and rejects attempts to disable it.
     */
    protected keepEnabled(details: UiCheckboxChangeEvent): void {
        if (!details.checked) {
            details.cancel();
            this.status.set('The example handler prevented the checkbox from being cleared.');
        }
    }
}
