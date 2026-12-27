import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiAmountFieldComponent, UiDecimalFieldComponent } from '@ui/components/decimal-field';

/**
 * A complete amount. The text preserves fractional digits and never passes through a number.
 */
export interface SubmittedAmount {
    readonly amount: string;
    readonly unit: string;
}

/**
 * Collect an exact amount and unit. The decimal control validates the draft and owns
 * normalization. The application decides how to process the confirmed value.
 */
@Component({
    selector: 'iex-amount-form',
    imports: [UiAmountFieldComponent, UiDecimalFieldComponent, UiButtonComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form
            class="grid min-w-0 max-w-md gap-4"
            [attr.aria-busy]="pending()"
            (submit)="submit($event, editor)"
        >
            <ui-amount-field
                label="Amount"
                i18n-label
                unitLabel="Unit"
                i18n-unitLabel
                unitName="unit"
                [units]="units()"
                [(unit)]="unit"
                [disabled]="pending()"
            >
                <ui-decimal-field
                    #editor="uiDecimalField"
                    name="amount"
                    aria-label="Amount"
                    i18n-aria-label
                    required
                    [scale]="scale()"
                    [minimum]="minimum()"
                    [maximum]="maximum()"
                    [disabled]="pending()"
                    [(value)]="draft"
                />
                <span i18n>Changing the unit keeps the entered amount.</span>
            </ui-amount-field>
            @if (!available()) {
                <p role="status" class="text-sm text-muted-foreground" i18n>
                    Choose an available unit to submit the amount.
                </p>
            }
            @if (editor.touched() && editor.result().kind !== 'valid') {
                <p role="alert" class="text-sm text-destructive" i18n>
                    Enter a complete amount within the allowed range.
                </p>
            }
            @if (problem() && !pending()) {
                <p role="alert" class="text-sm text-destructive">{{ problem() }}</p>
            }
            <div class="flex flex-wrap gap-2">
                <button uiButton type="submit" [disabled]="pending() || !available()">
                    @if (pending()) {
                        <span i18n>Submitting…</span>
                    } @else if (problem()) {
                        <span i18n>Retry</span>
                    } @else {
                        <span i18n>Submit amount</span>
                    }
                </button>
                <button uiButton type="reset" variant="outline" [disabled]="pending()" i18n>
                    Reset
                </button>
            </div>
        </form>
    `,
})
export class AmountFormComponent {
    /**
     * Distinct unit labels. The selected unit must be present before submission.
     */
    readonly units = input.required<readonly string[]>();
    /**
     * Selected unit, including changes made by a native form reset.
     */
    readonly unit = model.required<string>();
    /**
     * Editable text, initially blank. This includes partial edits such as a trailing point.
     */
    readonly draft = model('');
    /**
     * Maximum fractional places within the control's 38-digit precision. Defaults to 18.
     */
    readonly scale = input(18);
    /**
     * Inclusive lower bound as decimal text. Pass null to allow unbounded negative values.
     */
    readonly minimum = input<string | null>('0');
    /**
     * Optional inclusive upper bound as decimal text.
     */
    readonly maximum = input<string | null>(null);
    /**
     * Disable the controls during a request. The current draft stays available for retries.
     */
    readonly pending = input(false);
    /**
     * Optional application error. The same submit action retries the current draft.
     */
    readonly problem = input<string | null>(null);
    /**
     * Emit a canonical decimal and its unit only after a valid submission.
     */
    readonly submitted = output<SubmittedAmount>();
    protected readonly available = computed(() => this.units().includes(this.unit()));

    /**
     * Check the current draft again for synthetic submit events that bypass native validation.
     * Reject an unavailable unit even if it disappeared while editing.
     */
    protected submit(event: SubmitEvent, editor: UiDecimalFieldComponent): void {
        event.preventDefault();
        const result = editor.result();
        if (this.pending() || result.kind !== 'valid' || !this.available()) {
            return;
        }
        this.submitted.emit({ amount: result.value, unit: this.unit() });
    }
}
