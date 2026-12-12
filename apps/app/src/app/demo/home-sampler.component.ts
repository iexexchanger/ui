import { ChangeDetectionStrategy, Component, model, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ArrowRight, ChevronDown, Search } from '@lucide/icons';
import {
    UiAlertDialogActionComponent,
    UiAlertDialogCancelComponent,
    UiAlertDialogComponent,
    UiAlertDialogContentComponent,
    UiAlertDialogDescriptionComponent,
    UiAlertDialogFooterComponent,
    UiAlertDialogHeaderComponent,
    UiAlertDialogTitleComponent,
    UiAlertDialogTriggerComponent,
} from '@ui/components/alert-dialog';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent, type UiButtonVariant } from '@ui/components/button';
import { UiButtonGroupComponent } from '@ui/components/button-group';
import { UiCardComponent } from '@ui/components/card';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import {
    UiInputGroupAddonComponent,
    UiInputGroupComponent,
    UiInputGroupInputDirective,
} from '@ui/components/input-group';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';
import { UiSwitchComponent } from '@ui/components/switch';
import { UiTextareaDirective } from '@ui/components/textarea';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';
import { PageFragmentDirective } from './page-fragment.directive';

/**
 * Shows common controls at the top of the home page. The editor receives the button variant.
 * Other values stay in this card, and reset confirmation keeps all text on the page.
 */
@Component({
    selector: 'iex-home-sampler',
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './home-sampler.component.html',
    styleUrl: './home-sampler.component.css',
    imports: [
        RouterLink,
        PageFragmentDirective,
        UiAlertDialogActionComponent,
        UiAlertDialogCancelComponent,
        UiAlertDialogComponent,
        UiAlertDialogContentComponent,
        UiAlertDialogDescriptionComponent,
        UiAlertDialogFooterComponent,
        UiAlertDialogHeaderComponent,
        UiAlertDialogTitleComponent,
        UiAlertDialogTriggerComponent,
        UiBadgeComponent,
        UiButtonComponent,
        UiButtonGroupComponent,
        UiCardComponent,
        UiCheckboxComponent,
        UiControlGlyphComponent,
        UiInputGroupAddonComponent,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiRadioGroupComponent,
        UiRadioGroupItemComponent,
        UiSwitchComponent,
        UiTextareaDirective,
    ],
})
export class HomeSamplerComponent {
    readonly variant = model.required<UiButtonVariant>();
    protected readonly icons = {
        arrow: ArrowRight,
        chevron: ChevronDown,
        search: Search,
    };
    protected readonly choice = signal<string | null>('first');
    protected readonly checked = signal(true);
    protected readonly enabled = signal(true);
    protected readonly expanded = signal(false);

    /**
     * Resets only the demo values after confirmation.
     * @param name Username field in this card.
     * @param message Multiline draft in the same card.
     */
    protected reset(name: HTMLInputElement, message: HTMLTextAreaElement): void {
        name.value = '';
        message.value = '';
        this.choice.set('first');
        this.checked.set(true);
        this.enabled.set(true);
    }
}
