import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { UiAmountFieldComponent } from '../../../components/decimal-field/amount-field.component';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectOption,
    type UiSelectValue,
} from '../../../components/select';

/**
 * Use the application's Select presentation for the unit without touching the decimal draft.
 * The parent fieldset restores its initial unit on reset. Giving Select its current value as
 * its reset default prevents a second reset from clearing the parent's restored selection.
 * @internal
 */
@Component({
    selector: 'ui-amount-unit-select',
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    host: { class: 'block min-w-0 max-w-full' },
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <ui-select
            virtualScroll
            [items]="options()"
            [value]="selected()"
            [defaultValue]="selected()"
            [name]="amount.unitName()"
            [required]="selected() === null"
            [disabled]="amount.disabled()"
            (valueChange)="choose($event)"
        >
            <ui-select-trigger [aria-label]="amount.unitLabel()">
                <ui-select-value />
            </ui-select-trigger>
            <ui-select-content [panelLabel]="amount.unitLabel()" />
        </ui-select>
    `,
})
export class UiAmountUnitSelectComponent {
    protected readonly amount = inject(UiAmountFieldComponent);
    protected readonly options = computed<readonly UiSelectOption[]>(() =>
        this.amount.units().map((value) => ({ label: value, value })),
    );
    protected readonly selected = computed<string | null>(() => {
        const unit = this.amount.unit();
        return this.amount.units().includes(unit) ? unit : null;
    });

    /**
     * An option may disappear while the list is open. Accept only a current single unit.
     */
    protected choose(value: UiSelectValue): void {
        if (
            typeof value === 'string' &&
            !this.amount.disabled() &&
            this.amount.units().includes(value)
        ) {
            this.amount.unit.set(value);
        }
    }
}
