import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormField, form, min, max, required } from '@angular/forms/signals';
import {
    UiNumberFieldComponent,
    UiNumberFieldGroupComponent,
    UiNumberFieldInputDirective,
    UiNumberFieldIncrementDirective,
    UiNumberFieldDecrementDirective,
} from '@ui/components/number-field';
import type { UiNumberFieldFormatOptions } from '@ui/components/number-field';

/**
 * Exercises NumberField with native forms, CVA, Signal Forms, localized percentages, external form
 * ownership, canceled resets, the first legend, and stable hydration markup. No server is
 * required.
 */
@Component({
    selector: 'verification-number-field',
    imports: [
        UiNumberFieldComponent,
        UiNumberFieldGroupComponent,
        UiNumberFieldInputDirective,
        UiNumberFieldIncrementDirective,
        UiNumberFieldDecrementDirective,
        FormField,
        FormsModule,
        ReactiveFormsModule,
    ],
    template: `
        <main
            id="number-field-fixture"
            class="grid gap-6 p-4"
            [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'"
            [attr.dir]="rtl() ? 'rtl' : 'ltr'"
        >
            <h1>NumberField</h1>
            <div class="flex flex-wrap gap-2">
                <button id="number-toggle-rtl" type="button" (click)="rtl.update(toggle)">
                    RTL
                </button>
                <button
                    id="number-toggle-fieldset"
                    type="button"
                    (click)="fieldsetDisabled.update(toggle)"
                >
                    Fieldset
                </button>
                <button
                    id="number-toggle-owner"
                    type="button"
                    (click)="
                        owner.set(owner() === 'number-form-a' ? 'number-form-b' : 'number-form-a')
                    "
                >
                    Owner
                </button>
                <button
                    id="number-toggle-cancel-reset"
                    type="button"
                    (click)="cancelReset.update(toggle)"
                >
                    Cancel reset
                </button>
            </div>
            <form id="number-form-a" class="grid gap-2" (reset)="handleReset($event)">
                <label for="number-localized">Localized</label>
                <ui-number-field
                    id="number-localized"
                    name="localized"
                    locale="de-DE"
                    step="any"
                    [(value)]="localized"
                />
                <label for="number-percent">Percent</label>
                <ui-number-field
                    id="number-percent"
                    name="ratio"
                    locale="en-US"
                    [formatOptions]="percent"
                    [step]="0.001"
                    [min]="0"
                    [max]="1"
                    [(value)]="ratio"
                />
                <label for="number-required">Required</label>
                <ui-number-field
                    id="number-required"
                    name="required"
                    [defaultValue]="3"
                    [min]="1"
                    [max]="10"
                    required
                />
                <button id="number-reset" type="reset">Reset</button>
                <button id="number-submit-a" type="button" (click)="readForm($event)">
                    Read A
                </button>
                <span id="number-value" role="status">{{ localized() }}</span>
                <span id="number-ratio-value" role="status">{{ ratio() }}</span>
            </form>
            <form id="number-form-b">
                <button id="number-read-b" type="button" (click)="readForm($event)">Read B</button>
            </form>
            <fieldset [disabled]="fieldsetDisabled()" class="grid gap-2">
                <legend>
                    Native first legend
                    <ui-number-field
                        id="number-legend"
                        aria-label="Legend value"
                        name="legend"
                        [form]="owner()"
                        [(value)]="legend"
                    />
                </legend>
                <label for="number-owned">Owned</label>
                <ui-number-field
                    id="number-owned"
                    name="owned"
                    [form]="owner()"
                    [(value)]="owned"
                />
            </fieldset>
            <label for="number-reactive">Reactive</label>
            <ui-number-field
                id="number-reactive"
                [formControl]="reactive"
                [min]="0"
                [max]="10"
                [step]="0.5"
            />
            <output id="number-reactive-value">{{ reactive.value }}</output>
            <form>
                <label for="number-template">Template</label>
                <ui-number-field
                    id="number-template"
                    name="template"
                    [(ngModel)]="template"
                    step="any"
                />
            </form>
            <output id="number-template-value">{{ template }}</output>
            <form id="number-signal-form">
                <label for="number-signal">Signal</label>
                <ui-number-field id="number-signal" [formField]="fields.amount" step="any" />
            </form>
            <output id="number-signal-value">{{ data().amount }}</output>
            <output id="number-signal-invalid">{{ fields.amount().invalid() }}</output>
            <label for="number-composed">Composed</label>
            <ui-number-field id="number-composed" [(value)]="composed" [step]="0.1">
                <ui-number-field-group>
                    <button uiNumberFieldDecrement><span aria-hidden="true">−</span></button>
                    <input uiNumberFieldInput class="text-center" />
                    <button uiNumberFieldIncrement><span aria-hidden="true">+</span></button>
                </ui-number-field-group>
            </ui-number-field>
            <label for="number-readonly">Read only</label>
            <ui-number-field id="number-readonly" readonly [value]="12.5" step="any" />
            <label for="number-disabled">Disabled</label>
            <ui-number-field id="number-disabled" disabled [value]="12.5" step="any" />
            <label for="number-arabic">Arabic</label>
            <ui-number-field
                id="number-arabic"
                locale="ar-EG"
                dir="rtl"
                [value]="1234.5"
                [step]="0.5"
            />
            <ui-number-field aria-label="Generated stable id" [value]="4" />
            <output id="number-form-data">{{ formData() }}</output>
            <button id="number-outside" type="button">Outside</button>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NumberFieldFixtureComponent {
    protected readonly hydrated = signal(false);
    protected readonly rtl = signal(false);
    protected readonly fieldsetDisabled = signal(false);
    protected readonly cancelReset = signal(false);
    protected readonly owner = signal('number-form-a');
    protected readonly localized = signal<number | null>(1234.56789);
    protected readonly ratio = signal<number | null>(0.125);
    protected readonly legend = signal<number | null>(1);
    protected readonly owned = signal<number | null>(2);
    protected readonly composed = signal<number | null>(0.2);
    protected readonly percent: UiNumberFieldFormatOptions = {
        style: 'percent',
        maximumFractionDigits: 2,
    };
    protected readonly reactive = new FormControl<number | null>(2);
    protected template: number | null = 5;
    protected readonly data = signal<{ amount: number | null }>({ amount: 3 });
    protected readonly fields = form(
        this.data,
        (path) => {
            required(path.amount);
            min(path.amount, 0);
            max(path.amount, 10);
        },
        { name: 'number-field-example' },
    );
    protected readonly formData = signal('');
    /**
     * A pure callback updates only the boolean flag and keeps business logic out of the template.
     */
    protected readonly toggle = (value: boolean): boolean => !value;

    /**
     * Marks client initialization as complete without changing the server-rendered structure.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }

    /**
     * Calls preventDefault before the browser performs the reset.
     */
    protected handleReset(event: Event): void {
        if (this.cancelReset()) event.preventDefault();
    }

    /**
     * Displays canonical FormData from the form that owns the clicked button.
     */
    protected readForm(event: MouseEvent): void {
        const button = event.currentTarget;
        if (!(button instanceof HTMLButtonElement) || !button.form) return;
        this.formData.set(JSON.stringify(Array.from(new FormData(button.form).entries())));
    }
}
