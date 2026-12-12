import { ChangeDetectionStrategy, Component, input, model } from '@angular/core';
import { UiNativeSelectDirective } from '@ui/components/native-select';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';
import type { CreateDesign } from '../create-design';

/**
 * Compares two single-select controls with the same label and options. The card owns the
 * selected role, plan, or visibility so switching to the native control and back preserves it.
 * Compact spacing leaves room for the label.
 */
@Component({
    selector: 'iex-sample-select',
    imports: [
        UiNativeSelectDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    host: { class: 'block min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        @if (base() === 'native') {
            <select
                #field
                uiNativeSelect
                class="w-full shadow-none"
                [uiSize]="size()"
                [attr.aria-label]="label()"
                (change)="value.set(field.value)"
            >
                @for (option of options(); track option) {
                    <option [value]="option" [selected]="option === value()">{{ option }}</option>
                }
            </select>
        } @else {
            <ui-select [value]="value()" (valueChange)="choose($event)">
                <ui-select-trigger
                    [aria-label]="label()"
                    [size]="size()"
                    [buttonClass]="
                        size() === 'sm' ? 'gap-1 px-2 text-[13px] shadow-none' : 'shadow-none'
                    "
                >
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" align="end">
                    @for (option of options(); track option) {
                        <ui-select-item [value]="option">{{ option }}</ui-select-item>
                    }
                </ui-select-content>
            </ui-select>
        }
    `,
})
export class SampleSelectComponent {
    readonly base = input.required<CreateDesign['base']>();
    readonly label = input.required<string>();
    readonly options = input.required<readonly string[]>();
    readonly size = input<'sm' | 'default'>('default');
    readonly value = model.required<string>();

    /**
     * These examples require exactly one selected option.
     * @param selected Value from the shared selection API, which also supports multiple
     *   selections.
     */
    protected choose(selected: UiSelectValue): void {
        if (typeof selected === 'string') this.value.set(selected);
    }
}
