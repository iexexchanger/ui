import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { Lock, LockOpen, Shuffle } from '@lucide/icons';
import { UiKbdComponent } from '@ui/components/kbd';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectGroupComponent,
    UiSelectItemComponent,
    UiSelectLabelComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';
import { designerFontStack, type DesignerState } from '../designer';
import { FIELDS, type TypesetField, type TypesetSettings } from './typeset-settings';

/**
 * Connects fonts and spacing to the shared document editor. Temporary selections update the
 * sample and pixel measurements. Open lists retain the confirmed value until the user chooses
 * an option.
 */
@Component({
    selector: 'iex-typeset-controls',
    imports: [
        UiButtonComponent,
        UiControlGlyphComponent,
        UiKbdComponent,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectGroupComponent,
        UiSelectItemComponent,
        UiSelectLabelComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    templateUrl: './typeset-controls.component.html',
    styleUrl: './typeset-controls.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TypesetControlsComponent {
    readonly editor = input.required<DesignerState<TypesetSettings>>();
    readonly shuffle = output<void>();
    protected readonly fields = FIELDS;
    protected readonly icons = {
        lock: Lock,
        unlocked: LockOpen,
        shuffle: Shuffle,
    };
    protected readonly committed = computed(() => this.editor().committed());
    protected readonly locked = computed(() => this.editor().locked());
    protected readonly font = designerFontStack;

    /**
     * Shows line and block spacing in pixels. Values come from the preview so canceling a
     * temporary choice restores both measurements without a history entry.
     */
    protected readonly metrics = computed<Partial<Record<TypesetField, string>>>(() => {
        const settings = this.editor().value();
        const size = Number(settings.scale);
        return {
            leading: Math.round(size * Number(settings.leading)) + 'px',
            flow: Math.round(size * Number.parseFloat(settings.flow)) + 'px',
        };
    });

    /**
     * Applies a single selection from the available options.
     * @param field Setting controlled by the open list.
     * @param value Value emitted by the shared UiSelect component.
     */
    protected choose(field: TypesetField, value: UiSelectValue): void {
        if (typeof value === 'string') this.editor().patch({ [field]: value });
    }

    /**
     * Cancels the temporary preview whenever the list closes.
     * @param open Whether the menu is open.
     */
    protected onOpenChange(open: boolean): void {
        if (!open) this.editor().preview(null);
    }

    /**
     * Previews options on hover and keyboard focus. Touch selects an option immediately without
     * an intermediate document change.
     * @param field Setting to preview.
     * @param value Hovered or focused option.
     * @param event Pointer event, omitted for keyboard navigation.
     */
    protected tryOption(field: TypesetField, value: string, event?: PointerEvent): void {
        if (event?.pointerType === 'touch') return;
        this.editor().preview({ [field]: value });
    }
}
