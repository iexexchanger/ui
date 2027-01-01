import { UiDraftOptionDirective } from '../../utils/draft-option.directive';
import { NgComponentOutlet } from '@angular/common';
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
import { UiFieldDescriptionComponent, UiFieldLegendDirective, UiFieldSetDirective } from '../field';
import { UiNativeSelectDirective } from '../native-select/native-select.directive';
import { UI_AMOUNT_UNIT_PICKER, UI_PRESERVE_AMOUNT_DRAFT } from './amount.tokens';

/**
 * Pairs a projected decimal control with a unit selector and optional description.
 * Register provideUiSelectEditor() for an adaptive Select. The default uses a native select.
 * The projected field owns its draft, constraints and form bindings. A unit change never
 * infers a conversion or overwrites an unfinished decimal.
 */
@Component({
    selector: 'ui-amount-field',
    imports: [
        UiDraftOptionDirective,
        NgComponentOutlet,
        UiFieldDescriptionComponent,
        UiFieldLegendDirective,
        UiFieldSetDirective,
        UiNativeSelectDirective,
    ],
    providers: [{ provide: UI_PRESERVE_AMOUNT_DRAFT, useValue: true }],
    host: { 'data-slot': 'amount-field', class: 'block min-w-0' },
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <fieldset
            #group
            uiFieldSet
            class="gap-2"
            [disabled]="disabled()"
            [attr.aria-describedby]="descriptionId"
        >
            <legend uiFieldLegend variant="label">{{ label() }}</legend>
            <div class="flex min-w-0 flex-wrap items-start gap-2">
                <ng-content select="ui-decimal-field" />
                @if (picker) {
                    <ng-container [ngComponentOutlet]="picker" />
                } @else {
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
                                [uiDraftSelected]="option === unit()"
                            >
                                {{ option }}
                            </option>
                        }
                    </select>
                }
            </div>
            <ui-field-description [id]="descriptionId"><ng-content /></ui-field-description>
        </fieldset>
    `,
})
export class UiAmountFieldComponent {
    private readonly group = viewChild.required<ElementRef<HTMLFieldSetElement>>('group');
    private readonly selector = viewChild<ElementRef<HTMLSelectElement>>('choice');
    private readonly scheduler = new UiNativeResetScheduler();
    protected readonly picker = inject(UI_AMOUNT_UNIT_PICKER, { optional: true });
    protected readonly descriptionId = inject(UiIdGenerator).getId('ui-amount-help-');
    /**
     * Visible group legend. The projected decimal still needs its own accessible name.
     */
    readonly label = input.required<string>();
    /**
     * Accessible name for the unit selector and its compact panel.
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
     * The server-selected option supplies the default. Preserve a user selection until
     * Angular replays its change, then keep later model writes in sync with the live select.
     * The fieldset owns reset for both presentations. Clear the native browser's implicit
     * first option when a unit disappears, including after reset to an unavailable unit.
     */
    constructor() {
        afterRenderEffect(() => {
            const field = this.selector()?.nativeElement;
            if (field && !this.units().includes(this.unit())) field.selectedIndex = -1;
        });
        afterNextRender(() => {
            const initial = this.unit();
            const group = this.group().nativeElement;
            this.scheduler.bind(
                () => group.form,
                () => {
                    this.unit.set(initial);
                    const field = this.selector()?.nativeElement;
                    if (field) field.value = initial;
                },
                group.getRootNode(),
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
