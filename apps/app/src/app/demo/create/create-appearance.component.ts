import {
    ChangeDetectionStrategy,
    Component,
    computed,
    DestroyRef,
    inject,
    input,
} from '@angular/core';
import { Lock, LockOpen } from '@lucide/icons';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectValue,
} from '@ui/components/select';
import { UiControlGlyphComponent } from '@ui/utils/control-glyph.component';
import type { DesignerState } from '../designer';
import type { CreateDesign } from './create-design';
import { DESIGN_FIELDS, type DesignKey } from './create-options';
import { CREATE_PRESETS, matchingPreset } from './create-presets';
import { ACCENTS, type AccentPair } from './create-theme';

/**
 * Orders colors consistently for presets and custom designs.
 *
 * @param design Applied design or preset option.
 * @returns Base, chart, and accent colors for both preview modes.
 */
function palette(
    design: Pick<CreateDesign, 'baseColor' | 'chartColor' | 'theme'>,
): readonly AccentPair[] {
    return [ACCENTS[design.baseColor], ACCENTS[design.chartColor], ACCENTS[design.theme]];
}

/**
 * Connects appearance controls to the shared project history. Hover previews leave the labels,
 * preset palette, and saved URL unchanged.
 */
@Component({
    selector: 'iex-create-appearance',
    templateUrl: './create-appearance.component.html',
    styleUrl: './create-appearance.component.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        UiButtonComponent,
        UiControlGlyphComponent,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectValueComponent,
    ],
})
export class CreateAppearanceComponent {
    readonly editor = input.required<DesignerState<CreateDesign>>();
    protected readonly presets = CREATE_PRESETS.map((preset) => ({
        ...preset,
        colors: palette(preset.design),
    }));
    protected readonly current = computed(() => this.editor().committed());
    protected readonly preset = computed(() => matchingPreset(this.current()));
    protected readonly colors = computed(() => palette(this.current()));
    protected readonly fields = computed(() => {
        const design = this.current();
        return DESIGN_FIELDS.map((field) => ({
            ...field,
            selected: field.options.find((option) => option.value === design[field.key]),
        }));
    });
    protected readonly icons = {
        lock: Lock,
        unlock: LockOpen,
    };
    private previewTimer: ReturnType<typeof setTimeout> | undefined;

    /**
     * Cancels a pending hover preview if the user leaves the page before it appears.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => clearTimeout(this.previewTimer));
    }

    /**
     * Applies the entire design while preserving the field type and current example.
     *
     * @param value Name of a configuration in the preset list.
     */
    protected choosePreset(value: UiSelectValue): void {
        const preset = this.presets.find((entry) => entry.value === value);
        if (preset) {
            this.stopInspecting();
            this.editor().patch(preset.design);
        }
    }

    /**
     * Commits a single selection after the public model validates it against this field's
     * allowed values.
     *
     * @param key Setting controlled by the current list.
     * @param value Selection emitted by the shared Select component.
     */
    protected choose(key: DesignKey, value: UiSelectValue): void {
        if (typeof value === 'string') {
            this.stopInspecting();
            this.editor().patch({ [key]: value });
        }
    }

    /**
     * Waits for the pointer to pause before previewing a palette. Touch input changes the
     * palette only after the user confirms a selection.
     *
     * @param event Pointer event for entering an option.
     * @param key Field associated with the open list.
     * @param value Value to preview before selection.
     */
    protected inspect(event: PointerEvent, key: DesignKey, value: string): void {
        if (event.pointerType !== 'mouse' || value === this.current()[key]) {
            return;
        }
        clearTimeout(this.previewTimer);
        this.previewTimer = setTimeout(() => this.editor().preview({ [key]: value }), 60);
    }

    /**
     * Restores the saved palette when the pointer leaves an option or the list closes, even if
     * Escape precedes the timer.
     */
    protected stopInspecting(): void {
        clearTimeout(this.previewTimer);
        this.editor().preview(null);
    }
}
