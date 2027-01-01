import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { UiButtonComponent } from '@ui/components/button';
import { UiButtonGroupComponent } from '@ui/components/button-group';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';
import { UiInputDirective, type UiInputSize } from '@ui/components/input';
import { UiInputGroupAddonComponent, UiInputGroupComponent, UiInputGroupInputDirective } from '@ui/components/input-group';
import { UiSelectComponent, UiSelectTriggerComponent } from '@ui/components/select';

/**
 * Checks mixed groups, native focus, ARIA, and CVA behavior in a production browser build.
 * A narrow message field exercises intrinsic sizing on wide screens. Tests set the theme
 * and direction on the document without overriding CSS or component internals.
 */
@Component({
    selector: 'verification-forms-options',
    imports: [
        ReactiveFormsModule,
        UiButtonComponent,
        UiButtonGroupComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
        UiInputDirective,
        UiInputGroupAddonComponent,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiSelectComponent,
        UiSelectTriggerComponent,
    ],
    template: `
        <main class="space-y-6 p-6">
            <h1>Формы и композиции</h1>
            <ui-button-group data-message-row class="w-full max-w-60" aria-label="Сообщение">
                <ui-input-group>
                    <input uiInputGroupInput aria-label="Текст сообщения" />
                </ui-input-group>
                <button uiButton type="button">Отправить</button>
            </ui-button-group>
            @for (size of sizes; track size) {
                <ui-button-group [attr.data-mixed-size]="size" aria-label="Выбор и действие">
                    <ui-select>
                        <ui-select-trigger [size]="size" [aria-label]="'Размер ' + size">Способ связи</ui-select-trigger>
                    </ui-select>
                    <button uiButton type="button">Применить</button>
                </ui-button-group>
            }
            <ui-button-group data-custom-height aria-label="Произвольная высота">
                <ui-select>
                    <ui-select-trigger buttonClass="h-12" aria-label="Высота 48">Способ связи</ui-select-trigger>
                </ui-select>
                <button uiButton type="button">Применить</button>
            </ui-button-group>
            <ui-select>
                <ui-button-group data-direct-trigger aria-label="Триггер и действие">
                    <ui-select-trigger aria-label="Непосредственный trigger">Способ связи</ui-select-trigger>
                    <button uiButton type="button">Применить</button>
                </ui-button-group>
            </ui-select>
            <ui-button-group orientation="vertical" data-vertical-controls aria-label="Вертикальные элементы">
                <ui-select>
                    <ui-select-trigger aria-label="Вертикальный выбор">Способ связи</ui-select-trigger>
                </ui-select>
                <button uiButton type="button">Применить</button>
            </ui-button-group>

            <label>
                Способ скрытия
                <select [value]="hiddenMode()" (change)="setHiddenMode($event)">
                    <option value="display">display:none</option>
                    <option value="visibility">visibility:hidden</option>
                    <option value="ancestor">Скрытый предок</option>
                    <option value="override">Видимый потомок</option>
                </select>
            </label>
            <ui-input-group>
                <div
                    [style.display]="hiddenMode() === 'ancestor' ? 'none' : null"
                    [style.visibility]="hiddenMode() === 'override' ? 'hidden' : null"
                >
                    <input
                        uiInputGroupInput
                        id="forms-hidden-input"
                        aria-label="Первый контрол"
                        [style.display]="hiddenMode() === 'display' ? 'none' : null"
                        [style.visibility]="hiddenMode() === 'visibility' ? 'hidden' : hiddenMode() === 'override' ? 'visible' : null"
                    />
                </div>
                <input uiInputGroupInput id="forms-visible-input" aria-label="Видимый контрол" />
                <ui-input-group-addon data-hidden-focus-addon>Поиск</ui-input-group-addon>
            </ui-input-group>

            <input uiInput aria-label="Нативный ARIA" [attr.aria-invalid]="nativeAria()" [invalid]="invalid()" />
            <button type="button" (click)="setNativeAria()">Внешнее ARIA</button>
            <button type="button" (click)="releaseInvalid()">Снять invalid</button>

            <ui-combobox [formControl]="control" [items]="options">
                <ui-combobox-input aria-label="Повторный выбор" />
                <ui-combobox-content>
                    <ui-combobox-list>
                        @for (item of options; track item.value) {
                            <ui-combobox-item [value]="item.value" [label]="item.label">{{ item.label }}</ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
            <output data-combobox-changes>{{ changes() }}</output>
            <output data-combobox-pristine>{{ control.pristine }}</output>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FormsOptionsComponent {
    protected readonly sizes: readonly UiInputSize[] = ['sm', 'default', 'lg'];
    protected readonly hiddenMode = signal('display');
    protected readonly nativeAria = signal('grammar');
    protected readonly invalid = signal(true);
    protected readonly control = new FormControl<UiComboboxValue>('email');
    protected readonly changes = signal(0);
    protected readonly options = [
        { value: 'email', label: 'Почта' },
        { value: 'telegram', label: 'Telegram' },
    ];

    /**
     * Counts only CVA events and releases the subscription with the fixture.
     */
    public constructor() {
        const subscription = this.control.valueChanges.subscribe(() => this.changes.update((count) => count + 1));
        inject(DestroyRef).onDestroy(() => subscription.unsubscribe());
    }

    /**
     * Changes how CSS hides the element before the next click on the add-on.
     *
     * @param event The fixture select’s native change event.
     */
    protected setHiddenMode(event: Event): void {
        if (event.target instanceof HTMLSelectElement) {
            this.hiddenMode.set(event.target.value);
        }
    }

    /**
     * Simulates a late native binding that supersedes a temporary override.
     */
    protected setNativeAria(): void {
        this.nativeAria.set('spelling');
    }

    /**
     * Returns control of the ARIA attributes to the consumer through the directive’s public input.
     */
    protected releaseInvalid(): void {
        this.invalid.set(false);
    }
}
