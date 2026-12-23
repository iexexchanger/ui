import { ChangeDetectionStrategy, Component } from '@angular/core';
import { UiAmountFieldComponent, UiDecimalFieldComponent } from '@ui/components/decimal-field';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Demonstrates exact text entry and an independent unit selector with native form reset.
 */
@Component({
    selector: 'iex-decimal-field-detailed-examples',
    imports: [ExampleCardComponent, UiDecimalFieldComponent, UiAmountFieldComponent],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Decimal Field"
            description="Preserve up to 18 fractional places and compare a draft with its submitted value."
            packageName="@ui/components/decimal-field"
        >
            <form class="grid w-full min-w-0 gap-4 text-sm">
                <ui-amount-field
                    label="Sample mass"
                    unitLabel="Mass unit"
                    unit="mg"
                    unitName="unit"
                    [units]="['mg', 'g', 'kg']"
                >
                    <ui-decimal-field
                        #mass="uiDecimalField"
                        aria-label="Sample mass"
                        name="mass"
                        minimum="0"
                        required
                        value="0.123456789012345678"
                    />
                    Enter a nonnegative number. Units do not convert the draft.
                </ui-amount-field>
                <p class="break-all">
                    @if (mass.result().kind === 'valid') {
                        Submitted value: {{ mass.canonicalValue() }}
                    } @else {
                        Enter a complete number with up to 20 whole digits and 18 fractional places.
                    }
                </p>
                <button type="reset" class="justify-self-start underline underline-offset-4">
                    Reset mass and unit
                </button>
            </form>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DecimalFieldDetailedExamplesComponent {}
