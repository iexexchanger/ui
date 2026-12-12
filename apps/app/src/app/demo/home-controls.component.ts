import { ChangeDetectionStrategy, Component, computed, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Pencil, Search, Star } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import { UiCardComponent } from '@ui/components/card';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxEmptyComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
} from '@ui/components/combobox';
import {
    UiDialogCloseDirective,
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogDescriptionComponent,
    UiDialogTitleComponent,
    UiDialogTriggerDirective,
} from '@ui/components/dialog';
import { UiInputDirective } from '@ui/components/input';
import { UiInputGroupAddonComponent } from '@ui/components/input-group';
import { UiLabelDirective } from '@ui/components/label';
import { UiNumberFieldComponent } from '@ui/components/number-field';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import { UiSliderDirective } from '@ui/components/slider';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiTextareaDirective } from '@ui/components/textarea';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';
import { CATALOG_GROUPS } from './catalog';

/**
 * Combines catalog controls in an interactive subscription form. Only notifications use a
 * two-way binding with the home page. The plan, billing period, seat count, and draft stay
 * local.
 */
@Component({
    selector: 'iex-home-controls',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './home-controls.component.html',
    styleUrl: './home-controls.component.css',
    imports: [
        RouterLink,
        UiButtonComponent,
        UiCardComponent,
        UiControlGlyphComponent,
        UiCheckboxComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxEmptyComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
        UiDialogCloseDirective,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogDescriptionComponent,
        UiDialogTitleComponent,
        UiDialogTriggerDirective,
        UiInputDirective,
        UiInputGroupAddonComponent,
        UiLabelDirective,
        UiNumberFieldComponent,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSliderDirective,
        UiSwitchComponent,
        UiTextareaDirective,
    ],
})
export class HomeControlsComponent {
    readonly notifications = model(true);
    protected readonly favorite = signal(false);
    protected readonly icons = { pen: Pencil, star: Star, search: Search };
    protected readonly categories = CATALOG_GROUPS.map(({ path, title }) => ({
        value: path,
        label: title,
    }));
    protected readonly maxSeats = 24;
    protected readonly seats = signal<number | null>(12);

    /**
     * Keeps the numeric draft while typing. The slider immediately shows a valid whole number
     * of seats, and the field adopts it on blur.
     */
    protected readonly seatCount = computed(() =>
        Math.min(this.maxSeats, Math.max(0, Math.round(this.seats() ?? 0))),
    );
}
