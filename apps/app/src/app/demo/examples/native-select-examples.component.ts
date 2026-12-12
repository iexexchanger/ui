import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import { UiNativeSelectDirective } from '@ui/components/native-select';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Shows a language picker with Signal Forms and a native list with several visible rows. Each
 * label points directly to its select element.
 */
@Component({
    selector: 'iex-native-select-detailed-examples',
    imports: [ExampleCardComponent, UiNativeSelectDirective, FormField],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Native Select"
            description="Use the system menu, grouped options and a multi-row list."
            packageName="@ui/components/native-select"
        >
            <div class="grid w-full min-w-0 gap-4 text-sm">
                <label class="grid min-w-0 gap-2">
                    Interface language
                    <select uiNativeSelect [formField]="fields.language">
                        <optgroup label="Available">
                            <option value="en">English</option>
                            <option value="fr">Français</option>
                            <option value="ar">العربية</option>
                        </optgroup>
                        <option value="es" disabled>Español (coming soon)</option>
                    </select>
                </label>
                <output class="text-muted-foreground">Locale: {{ preferences().language }}</output>
                <label class="grid min-w-0 gap-2">
                    Export formats
                    <select uiNativeSelect multiple size="3" uiSize="sm" name="exportFormat">
                        <option value="csv" selected>CSV</option>
                        <option value="json">JSON</option>
                        <option value="pdf">PDF</option>
                    </select>
                </label>
            </div>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NativeSelectDetailedExamplesComponent {
    protected readonly preferences = signal({ language: 'en' });
    protected readonly fields = form(this.preferences);
}
