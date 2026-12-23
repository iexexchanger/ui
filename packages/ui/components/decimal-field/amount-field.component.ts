import {
    ChangeDetectionStrategy,
    Component,
    ElementRef,
    afterNextRender,
    afterRenderEffect,
    booleanAttribute,
    computed,
    inject,
    input,
    model,
    viewChild,
} from '@angular/core';
import { UiNativeResetScheduler } from '../../utils/native-reset';
import { UiIdGenerator } from '../../utils/id-generator';
import { UiNativeSelectDirective } from '../native-select/native-select.directive';
import { UI_PRESERVE_AMOUNT_DRAFT } from './amount.tokens';

/**
 * Pairs a projected decimal control with a native unit selector and optional description.
 * The projected field owns its draft, constraints and form bindings. A unit change never
 * infers a conversion or overwrites an unfinished decimal.
 */
@Component({
    selector: 'ui-amount-field',
    imports: [UiNativeSelectDirective],
    providers: [{ provide: UI_PRESERVE_AMOUNT_DRAFT, useValue: true }],
    host: { 'data-slot': 'amount-field', class: 'block min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <fieldset
            class="grid min-w-0 gap-1"
            [disabled]="disabled()"
            [attr.aria-describedby]="descriptionId"
        >
            <legend class="text-sm font-medium">{{ label() }}</legend>
            <div class="flex min-w-0 flex-wrap items-start gap-2">
                <ng-content select="ui-decimal-field" />
                <select
                    uiNativeSelect
                    class="w-auto max-w-full"
                    [attr.aria-label]="unitLabel()"
                    [attr.name]="hasUnit() ? unitName() || null : null"
                    [required]="!hasUnit()"
                    #choice
                    (change)="choose(choice)"
                >
                    @for (option of units(); track option) {
                        <option
                            [value]="option"
                            [attr.selected]="option === unit() ? '' : null"
                            [selected]="option === unit()"
                        >
                            {{ option }}
                        </option>
                    }
                </select>
            </div>
            <div [id]="descriptionId" class="text-sm text-muted-foreground"><ng-content /></div>
        </fieldset>
    `,
})
export class UiAmountFieldComponent {
    private readonly selector = viewChild.required<ElementRef<HTMLSelectElement>>('choice');
    private readonly scheduler = new UiNativeResetScheduler();
    protected readonly descriptionId = inject(UiIdGenerator).getId('ui-amount-help-');
    /**
     * Visible group legend. The projected decimal still needs its own accessible name.
     */
    readonly label = input.required<string>();
    /**
     * Accessible name for the native unit selector.
     */
    readonly unitLabel = input.required<string>();
    /**
     * Unit strings in display order. Provide distinct options including the selected unit.
     */
    readonly units = input.required<readonly string[]>();
    /**
     * Current unit. Selecting a unit or resetting the form can emit unitChange.
     */
    readonly unit = model.required<string>();
    /**
     * Native form key for the unit, omitted by default.
     */
    readonly unitName = input('');
    /**
     * Disable both controls and omit them from native submission.
     */
    readonly disabled = input(false, { transform: booleanAttribute });
    protected readonly hasUnit = computed(() => this.units().includes(this.unit()));

    /**
     * Suppress the browser's automatic first option when a unit disappears. The host owns
     * the replacement decision, including after a reset to an unavailable initial unit.
     */
    constructor() {
        afterRenderEffect(() => {
            const unit = this.unit();
            const units = this.units();
            const field = this.selector().nativeElement;
            if (!units.includes(unit)) field.selectedIndex = -1;
        });
        afterNextRender(() => {
            const initial = this.unit();
            const field = this.selector().nativeElement;
            this.scheduler.bind(
                () => field.form,
                () => {
                    this.unit.set(initial);
                    field.value = initial;
                },
                field,
            );
        });
    }

    /**
     * Changes the selected unit independently of the projected amount.
     */
    protected choose(select: HTMLSelectElement): void {
        if (!select.matches(':disabled') && this.units().includes(select.value)) {
            this.unit.set(select.value);
        }
    }
}
