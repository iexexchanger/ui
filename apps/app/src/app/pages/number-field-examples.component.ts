import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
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
import { UiButtonComponent } from '@ui/components/button';
import { UiFieldErrorComponent } from '@ui/components/field';

/**
 * Uses independent fields to compare locales, increments, and form integrations. Resetting the
 * native form clears its FormData result. Angular owns the values and validation state in the
 * other examples.
 */
@Component({
    selector: 'iex-number-field-examples',
    imports: [
        UiNumberFieldComponent,
        UiNumberFieldGroupComponent,
        UiNumberFieldInputDirective,
        UiNumberFieldIncrementDirective,
        UiNumberFieldDecrementDirective,
        UiButtonComponent,
        UiFieldErrorComponent,
        FormField,
        FormsModule,
        ReactiveFormsModule,
    ],
    styleUrl: './number-field-examples.component.css',
    template: `
        <section>
            <h3>Number formats</h3>
            <div class="fields">
                <div>
                    <label for="number-decimal">Localized decimal</label>
                    <ui-number-field
                        id="number-decimal"
                        locale="de-DE"
                        aria-describedby="number-decimal-hint"
                        [(value)]="decimal"
                        [step]="0.01"
                    />
                    <p id="number-decimal-hint">
                        German decimal · Stored value {{ decimal() ?? '—' }}
                    </p>
                </div>
                <div>
                    <label for="number-currency">Currency</label>
                    <ui-number-field
                        id="number-currency"
                        locale="en-US"
                        aria-describedby="number-currency-hint"
                        [(value)]="amount"
                        [formatOptions]="currency"
                        [step]="0.01"
                    />
                    <p id="number-currency-hint">USD · Step $0.01</p>
                </div>
                <div>
                    <label for="number-percent">Percentage</label>
                    <ui-number-field
                        id="number-percent"
                        locale="en-US"
                        aria-describedby="number-percent-hint"
                        [(value)]="ratio"
                        [formatOptions]="percent"
                        [step]="0.001"
                        [min]="0"
                        [max]="1"
                    />
                    <p id="number-percent-hint">Stored value {{ ratio() ?? '—' }} · Range 0 to 1</p>
                </div>
                <div>
                    <label for="number-arabic">Arabic numerals</label>
                    <ui-number-field
                        id="number-arabic"
                        locale="ar-EG"
                        dir="rtl"
                        lang="ar"
                        incrementLabel="زيادة القيمة"
                        decrementLabel="إنقاص القيمة"
                        [(value)]="arabic"
                        [step]="0.5"
                    />
                    <p>Arabic digits · Right-to-left layout</p>
                </div>
            </div>
        </section>
        <section>
            <h3>Sizes</h3>
            <div class="fields sizes">
                <div>
                    <label for="number-xs">Extra small</label>
                    <ui-number-field id="number-xs" size="xs" [value]="4" />
                </div>
                <div>
                    <label for="number-sm">Small</label>
                    <ui-number-field id="number-sm" size="sm" [value]="4" />
                </div>
                <div>
                    <label for="number-default">Default</label>
                    <ui-number-field id="number-default" [value]="4" />
                </div>
                <div>
                    <label for="number-lg">Large</label>
                    <ui-number-field id="number-lg" size="lg" [value]="4" />
                </div>
            </div>
        </section>
        <section>
            <h3>Layout and states</h3>
            <div class="fields">
                <div>
                    <label for="number-composed">Grouped buttons</label>
                    <ui-number-field
                        id="number-composed"
                        aria-describedby="number-composed-hint"
                        [(value)]="composed"
                        [min]="0"
                        [max]="100"
                        [step]="5"
                    >
                        <ui-number-field-group>
                            <input uiNumberFieldInput class="tabular-nums" />
                            <button uiNumberFieldDecrement class="border-s border-input">
                                <span aria-hidden="true">−</span>
                            </button>
                            <button uiNumberFieldIncrement class="border-s border-input">
                                <span aria-hidden="true">+</span>
                            </button>
                        </ui-number-field-group>
                    </ui-number-field>
                    <p id="number-composed-hint">Steps of 5 from 0 to 100</p>
                </div>
                <div>
                    <label for="number-no-buttons">Without buttons</label>
                    <ui-number-field
                        id="number-no-buttons"
                        aria-describedby="number-keys-hint"
                        [value]="1250"
                        [showButtons]="false"
                        step="any"
                    />
                    <p id="number-keys-hint">Use the up and down arrow keys.</p>
                </div>
                <div>
                    <label for="number-readonly">Read only</label>
                    <ui-number-field id="number-readonly" [value]="42" readonly />
                </div>
                <div>
                    <label for="number-disabled">Disabled</label>
                    <ui-number-field id="number-disabled" [value]="42" disabled />
                </div>
            </div>
        </section>
        <section>
            <h3>Forms</h3>
            <div class="fields">
                <form ngNoForm (submit)="captureNative($event)" (reset)="nativeResult.set(null)">
                    <label for="number-native">Native form</label>
                    <ui-number-field
                        id="number-native"
                        name="quantity"
                        [defaultValue]="3"
                        [min]="0"
                        [max]="10"
                        required
                    />
                    <div class="flex flex-wrap gap-2">
                        <button uiButton size="sm" type="submit">Read FormData</button>
                        <button uiButton size="sm" variant="outline" type="reset">Reset</button>
                    </div>
                    <p role="status">
                        {{ nativeResult() ?? 'Read the submitted value or reset to 3.' }}
                    </p>
                </form>
                <div>
                    <label for="number-reactive">Reactive Forms</label>
                    <ui-number-field
                        id="number-reactive"
                        aria-describedby="number-reactive-hint"
                        [formControl]="reactive"
                        [min]="0"
                        [max]="10"
                        [step]="0.5"
                    />
                    <p id="number-reactive-hint">
                        {{
                            reactive.valid
                                ? 'Value ' + (reactive.value ?? '—')
                                : 'Enter a number from 0 to 10 in steps of 0.5.'
                        }}
                    </p>
                </div>
                <form>
                    <label for="number-ngmodel">Template-driven Forms</label>
                    <ui-number-field
                        id="number-ngmodel"
                        name="templateAmount"
                        [(ngModel)]="templateAmount"
                        step="any"
                    />
                    <p>ngModel value {{ templateAmount ?? '—' }}</p>
                </form>
                <form>
                    <label for="number-signal">Signal Forms</label>
                    <ui-number-field
                        id="number-signal"
                        [formField]="fields.amount"
                        aria-describedby="number-signal-description"
                    />
                    <div id="number-signal-description">
                        @if (fields.amount().touched() && fields.amount().invalid()) {
                            <ui-field-error>Enter a whole number from 1 to 10.</ui-field-error>
                        } @else {
                            <p>Required · Whole numbers from 1 to 10</p>
                        }
                    </div>
                </form>
            </div>
        </section>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NumberFieldExamplesComponent {
    protected readonly decimal = signal<number | null>(1234.5);
    protected readonly amount = signal<number | null>(1250.75);
    protected readonly ratio = signal<number | null>(0.125);
    protected readonly arabic = signal<number | null>(1234.5);
    protected readonly composed = signal<number | null>(25);
    protected readonly currency: UiNumberFieldFormatOptions = {
        style: 'currency',
        currency: 'USD',
    };
    protected readonly percent: UiNumberFieldFormatOptions = {
        style: 'percent',
        maximumFractionDigits: 2,
    };
    protected readonly reactive = new FormControl<number | null>(2);
    protected templateAmount: number | null = 5;
    protected readonly data = signal<{ amount: number | null }>({ amount: 3 });
    protected readonly fields = form(
        this.data,
        (path) => {
            required(path.amount);
            min(path.amount, 1);
            max(path.amount, 10);
        },
        { name: 'number-field-example' },
    );
    protected readonly nativeResult = signal<string | null>(null);

    /**
     * Displays a single value without localized separators and prevents navigation. The browser
     * checks constraints before submission.
     * @param event Submission of the native example form.
     */
    protected captureNative(event: SubmitEvent): void {
        event.preventDefault();
        if (!(event.currentTarget instanceof HTMLFormElement)) return;
        this.nativeResult.set(
            `quantity = ${String(new FormData(event.currentTarget).get('quantity') ?? '')}`,
        );
    }
}
