import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';

import { UiButtonComponent } from '@ui/components/button';
import {
    UiFieldComponent,
    UiFieldContentComponent,
    UiFieldDescriptionComponent,
    UiFieldLabelDirective,
    UiFieldLegendDirective,
    UiFieldSetDirective,
    UiFieldTitleComponent,
} from '@ui/components/field';
import { UiLabelDirective } from '@ui/components/label';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import type { UiRadioGroupChangeEvent } from '@ui/components/radio-group';
import { ThemeService } from '@ui/core/theme';

/**
 * Compares labeling and control patterns for Radio Group. Each example owns its selection,
 * errors, and submission result. The local contrast toggle changes the examples relative to the
 * site theme while preserving section heights and selection.
 */
@Component({
    selector: 'iex-radio-group-examples',
    imports: [
        ReactiveFormsModule,
        FormField,
        UiButtonComponent,
        UiFieldComponent,
        UiFieldContentComponent,
        UiFieldDescriptionComponent,
        UiFieldLabelDirective,
        UiFieldLegendDirective,
        UiFieldSetDirective,
        UiFieldTitleComponent,
        UiLabelDirective,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
    ],
    template: `
        <div
            class="samples"
            [class.dark]="inverted() && !theme.isDarkTheme()"
            [class.example-light]="inverted() && theme.isDarkTheme()"
        >
            <section data-example="radio-basic">
                <h3 id="radio-basic-title">Horizontal layout</h3>
                <p>
                    Use
                    <code>orientation="horizontal"</code>
                    for short labels.
                </p>
                <ui-radio-group
                    aria-labelledby="radio-basic-title"
                    defaultValue="list"
                    orientation="horizontal"
                >
                    <label uiLabel>
                        <ui-radio-group-item value="list" />
                        List
                    </label>
                    <label uiLabel>
                        <ui-radio-group-item value="grid" />
                        Grid
                    </label>
                    <label uiLabel>
                        <ui-radio-group-item value="board" />
                        Board
                    </label>
                </ui-radio-group>
            </section>

            <section data-example="radio-rtl">
                <h3 id="radio-rtl-title">Right to left</h3>
                <p>
                    Set
                    <code>dir="rtl"</code>
                    for Arabic labels.
                </p>
                <ui-radio-group
                    dir="rtl"
                    lang="ar"
                    aria-label="طريقة التوصيل"
                    defaultValue="standard"
                    orientation="horizontal"
                >
                    <label uiLabel>
                        <ui-radio-group-item value="standard" />
                        قياسي
                    </label>
                    <label uiLabel>
                        <ui-radio-group-item value="express" />
                        سريع
                    </label>
                </ui-radio-group>
            </section>

            <section data-example="radio-description">
                <h3 id="radio-description-title">Option descriptions</h3>
                <p>
                    Use
                    <code>aria-describedby</code>
                    to link each hint to its own option.
                </p>
                <ui-radio-group
                    aria-labelledby="radio-description-title"
                    defaultValue="standard"
                    class="descriptions"
                >
                    @for (option of deliveryOptions; track option.value) {
                        <ui-field orientation="horizontal">
                            <ui-radio-group-item
                                [id]="'radio-description-' + option.value"
                                [value]="option.value"
                                [aria-describedby]="'radio-description-hint-' + option.value"
                                class="mt-0.5"
                            />
                            <ui-field-content>
                                <label uiFieldLabel [for]="'radio-description-' + option.value">
                                    {{ option.label }}
                                </label>
                                <ui-field-description
                                    [id]="'radio-description-hint-' + option.value"
                                >
                                    {{ option.description }}
                                </ui-field-description>
                            </ui-field-content>
                        </ui-field>
                    }
                </ui-radio-group>
            </section>

            <section data-example="radio-cards">
                <h3 id="radio-cards-title">Selectable cards</h3>
                <p>Wrap each field in a label to make the entire card clickable.</p>
                <ui-radio-group
                    aria-labelledby="radio-cards-title"
                    defaultValue="personal"
                    class="cards"
                >
                    @for (option of plans; track option.value) {
                        <label
                            uiFieldLabel
                            [for]="'radio-card-' + option.value"
                            class="cursor-pointer"
                        >
                            <ui-field orientation="horizontal">
                                <ui-radio-group-item
                                    [id]="'radio-card-' + option.value"
                                    [value]="option.value"
                                    class="mt-0.5"
                                    [aria-labelledby]="'radio-card-title-' + option.value"
                                    [aria-describedby]="'radio-card-description-' + option.value"
                                />
                                <ui-field-content>
                                    <ui-field-title [id]="'radio-card-title-' + option.value">
                                        {{ option.label }}
                                    </ui-field-title>
                                    <ui-field-description
                                        [id]="'radio-card-description-' + option.value"
                                    >
                                        {{ option.description }}
                                    </ui-field-description>
                                </ui-field-content>
                            </ui-field>
                        </label>
                    }
                </ui-radio-group>
            </section>

            <section data-example="radio-disabled">
                <h3 id="radio-disabled-title">Disabled group</h3>
                <p>Disabled options cannot receive focus and are left out of form data.</p>
                <ui-radio-group
                    disabled
                    defaultValue="weekly"
                    aria-labelledby="radio-disabled-title"
                >
                    <label uiLabel>
                        <ui-radio-group-item value="daily" />
                        Daily digest
                    </label>
                    <label uiLabel>
                        <ui-radio-group-item value="weekly" />
                        Weekly digest
                    </label>
                </ui-radio-group>
            </section>

            <section data-example="radio-readonly">
                <h3 id="radio-readonly-title">Read only</h3>
                <p>The current value stays focusable and is included in form data.</p>
                <ui-radio-group
                    readonly
                    defaultValue="weekly"
                    aria-labelledby="radio-readonly-title"
                >
                    <label uiLabel>
                        <ui-radio-group-item value="daily" />
                        Daily digest
                    </label>
                    <label uiLabel>
                        <ui-radio-group-item value="weekly" />
                        Weekly digest
                    </label>
                </ui-radio-group>
            </section>

            <section data-example="radio-invalid">
                <h3 id="radio-invalid-title">Required choice</h3>
                <p>Pick a delivery method to clear the error. Pickup is disabled.</p>
                <ui-radio-group
                    aria-labelledby="radio-invalid-title"
                    [aria-describedby]="shipping() ? null : 'radio-invalid-description'"
                    required
                    [(value)]="shipping"
                    [invalid]="!shipping()"
                >
                    @for (option of deliveryOptions; track option.value) {
                        <label uiLabel>
                            <ui-radio-group-item [value]="option.value" />
                            {{ option.label }}
                        </label>
                    }
                    <label uiLabel>
                        <ui-radio-group-item value="unavailable" disabled aria-invalid="false" />
                        Pickup unavailable
                    </label>
                </ui-radio-group>
                @if (!shipping()) {
                    <p id="radio-invalid-description" class="error" role="alert">
                        Select a delivery method.
                    </p>
                }
            </section>

            <section data-example="radio-cancel">
                <h3 id="radio-cancel-title">Cancel a change</h3>
                <p id="radio-cancel-description">
                    Try express delivery. Calling
                    <code>event.cancel()</code>
                    keeps the previous selection.
                </p>
                <ui-radio-group
                    defaultValue="standard"
                    aria-labelledby="radio-cancel-title"
                    aria-describedby="radio-cancel-description"
                    (valueChangeDetails)="validateDelivery($event)"
                >
                    @for (option of deliveryOptions; track option.value) {
                        <label uiLabel>
                            <ui-radio-group-item [value]="option.value" />
                            {{ option.label }}
                        </label>
                    }
                </ui-radio-group>
                <p role="status">{{ cancellation() }}</p>
            </section>

            <section data-example="radio-angular-forms">
                <h3 id="radio-reactive-title">Reactive Forms</h3>
                <p>
                    Use
                    <code>updateOn: 'blur'</code>
                    to commit the value when focus leaves the group.
                </p>
                <ui-radio-group
                    [formControl]="deliveryControl"
                    [invalid]="deliveryControl.invalid && deliveryControl.touched"
                    aria-labelledby="radio-reactive-title"
                >
                    @for (option of deliveryOptions; track option.value) {
                        <label uiLabel>
                            <ui-radio-group-item [value]="option.value" />
                            {{ option.label }}
                        </label>
                    }
                </ui-radio-group>
                <p role="status">
                    Form value:
                    <code>{{ deliveryControl.value ?? 'null' }}</code>
                </p>
                <button type="button" uiButton variant="outline" (click)="deliveryControl.reset()">
                    Clear value
                </button>
            </section>

            <section data-example="radio-signal">
                <h3 id="radio-signal-title">Signal Forms</h3>
                <p>
                    Bind the group with
                    <code>[formField]</code>
                    to update the model immediately.
                </p>
                <ui-radio-group
                    [formField]="preferences.density"
                    aria-labelledby="radio-signal-title"
                >
                    @for (option of densityOptions; track option.value) {
                        <label uiLabel>
                            <ui-radio-group-item [value]="option.value" />
                            {{ option.label }}
                        </label>
                    }
                </ui-radio-group>
                <p role="status">
                    Density:
                    <code>{{ model().density }}</code>
                </p>
            </section>

            <section data-example="radio-native-form">
                <h3 id="radio-native-title">Native form and reset</h3>
                <p>
                    Inspect the
                    <code>FormData</code>
                    entry or reset the group to its initial selection.
                </p>
                <form
                    #nativeForm
                    (submit)="submitNative($event, nativeForm)"
                    (reset)="nativeResult.set('')"
                    (change)="nativeResult.set('')"
                >
                    <ui-radio-group
                        name="delivery"
                        required
                        defaultValue="standard"
                        aria-labelledby="radio-native-title"
                    >
                        @for (option of deliveryOptions; track option.value) {
                            <label uiLabel>
                                <ui-radio-group-item [value]="option.value" />
                                {{ option.label }}
                            </label>
                        }
                    </ui-radio-group>
                    <div class="actions">
                        <button uiButton type="submit">Validate selection</button>
                        <button uiButton variant="outline" type="reset">Reset selection</button>
                    </div>
                    <p role="status">{{ nativeResult() }}</p>
                </form>
            </section>

            <section data-example="radio-fieldset">
                <fieldset uiFieldSet>
                    <legend uiFieldLegend id="radio-fieldset-title">Notifications</legend>
                    <ui-field-description id="radio-fieldset-description">
                        Give the group one legend and a shared hint. Choose which messages to
                        receive.
                    </ui-field-description>
                    <ui-radio-group
                        aria-labelledby="radio-fieldset-title"
                        aria-describedby="radio-fieldset-description"
                        defaultValue="important"
                    >
                        <label uiLabel>
                            <ui-radio-group-item value="all" />
                            All messages
                        </label>
                        <label uiLabel>
                            <ui-radio-group-item value="important" />
                            Important only
                        </label>
                        <label uiLabel>
                            <ui-radio-group-item value="none" />
                            No notifications
                        </label>
                    </ui-radio-group>
                </fieldset>
            </section>

            <footer>
                <button
                    uiButton
                    type="button"
                    variant="outline"
                    [attr.aria-pressed]="inverted()"
                    (click)="inverted.set(!inverted())"
                >
                    Invert example theme
                </button>
            </footer>
        </div>
    `,
    styleUrl: './radio-group-examples.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RadioGroupExamplesComponent {
    protected readonly theme = inject(ThemeService);
    protected readonly inverted = signal(false);
    protected readonly nativeResult = signal('');
    protected readonly cancellation = signal('');
    protected readonly shipping = signal<string | null>(null);
    protected readonly deliveryControl = new FormControl<string | null>(null, {
        validators: Validators.required,
        updateOn: 'blur',
    });
    protected readonly model = signal<{ density: string | null }>({ density: 'comfortable' });
    protected readonly preferences = form(this.model);
    protected readonly densityOptions = [
        { value: 'default', label: 'Default' },
        { value: 'comfortable', label: 'Comfortable' },
        { value: 'compact', label: 'Compact' },
    ] as const;
    protected readonly deliveryOptions = [
        {
            value: 'standard',
            label: 'Standard delivery',
            description: 'Arrives in 3–5 business days.',
        },
        { value: 'express', label: 'Express delivery', description: 'Arrives next business day.' },
    ] as const;
    protected readonly plans = [
        { value: 'personal', label: 'Personal', description: 'A private workspace for one.' },
        { value: 'team', label: 'Team', description: 'Share projects with others.' },
    ] as const;

    /**
     * Displays the submitted value of the named group beside the form.
     * @param event Native submission to intercept before navigation.
     * @param element Form containing a browser-validated delivery choice.
     */
    protected submitNative(event: SubmitEvent, element: HTMLFormElement): void {
        event.preventDefault();
        const value = new FormData(element).get('delivery');
        this.nativeResult.set(
            typeof value === 'string' ? 'delivery = ' + value : 'No delivery selected.',
        );
    }

    /**
     * Rejects an unavailable option before updating the model and explains the reason within
     * the affected example.
     * @param event Request to change the delivery method before the new value takes effect.
     */
    protected validateDelivery(event: UiRadioGroupChangeEvent): void {
        if (event.value === 'express') {
            event.cancel();
            this.cancellation.set('Express delivery is unavailable for this address.');
        }
    }
}
