import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { UiInputDirective } from '@ui/components/input';
import type { FieldState } from './field-state';

/**
 * Creates a fresh native field for each scenario. Opening the editor preserves typed input.
 * Only built-in fixture data enters the preview. The displayed snippet is never evaluated.
 */
@Component({
    selector: 'iex-field-state-preview',
    imports: [UiInputDirective],
    changeDetection: ChangeDetectionStrategy.OnPush,
    host: { class: 'block min-w-0 w-full max-w-xs' },
    template: `
        @for (state of [example()]; track state.id) {
            <div class="grid min-w-0 gap-2" [attr.data-state]="state.id">
                <label class="grid min-w-0 gap-1">
                    Workspace name
                    <input
                        uiInput
                        aria-label="Workspace name"
                        aria-describedby="workspace-hint"
                        [value]="state.value"
                        [disabled]="state.disabled ?? false"
                        [readOnly]="state.readonly ?? false"
                        [attr.aria-invalid]="state.invalid ? 'true' : null"
                    />
                </label>
                <p id="workspace-hint" class="text-sm" role="status">{{ state.message }}</p>
            </div>
        }
    `,
})
export class FieldStatePreviewComponent {
    /**
     * A selected state replaces only the input, leaving the preview width and direction intact.
     */
    readonly example = input.required<FieldState>();
}
