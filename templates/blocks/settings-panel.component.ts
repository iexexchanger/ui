import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import { UiFieldComponent, UiFieldLabelDirective } from '@ui/components/field';
import { UiInputDirective } from '@ui/components/input/input.directive';

/**
 * Native form with a named field, a length limit, and a way to discard edits. The application
 * decides how to save the submitted text.
 */
@Component({
    selector: 'iex-settings-panel',
    imports: [UiButtonComponent, UiFieldComponent, UiFieldLabelDirective, UiInputDirective],
    template: `
        <form class="grid max-w-md gap-4" (submit)="save($event, field.value)">
            <ui-field>
                <label uiFieldLabel class="grid gap-2">
                    {{ label() }}
                    <input
                        #field
                        uiInput
                        name="title"
                        required
                        maxlength="80"
                        [defaultValue]="title()"
                    />
                </label>
            </ui-field>
            <div class="flex flex-wrap gap-2">
                <button uiButton type="submit">{{ saveLabel() }}</button>
                <button uiButton type="reset" variant="outline">{{ resetLabel() }}</button>
            </div>
        </form>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsPanelComponent {
    readonly label = input<string>($localize`:@@iex.block.name:Название`);
    readonly title = input<string>('');
    readonly saveLabel = input<string>($localize`:@@iex.block.save:Сохранить`);
    readonly resetLabel = input<string>($localize`:@@iex.block.undo:Отменить`);
    readonly saved = output<string>();

    /**
     * Reads the browser-validated value without reloading the page.
     */
    protected save(event: SubmitEvent, value: string): void {
        event.preventDefault();
        this.saved.emit(value);
    }
}
