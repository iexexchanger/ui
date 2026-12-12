import { afterNextRender, ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import type { Routes } from '@angular/router';
import { UiButtonComponent } from '@ui/components/button';
import { UiInputDirective } from '@ui/components/input';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    type UiSelectChangeEvent,
    type UiSelectValue,
} from '@ui/components/select';
import { UiSwitchComponent } from '@ui/components/switch';
import { provideUiSdkTypeahead } from '@ui/integrations/ui-sdk/typeahead';

/**
 * Checks Select typeahead against Angular Forms updates and native submission. The first-render
 * marker lets tests verify that hydration preserves the server-rendered field and its accessible
 * name.
 */
@Component({
    selector: 'verification-sdk-forms',
    imports: [
        ReactiveFormsModule,
        UiButtonComponent,
        UiInputDirective,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSwitchComponent,
    ],
    template: `
        <main id="sdk-forms" class="space-y-4 p-6" [attr.data-hydrated]="hydrated()">
            <h1>Поиск по клавишам и Angular Forms</h1>
            <form #form class="space-y-4" (submit)="applyChanges($event, form)">
                <label for="project-name">Название проекта</label>
                <input uiInput id="project-name" name="project" [formControl]="projectControl" />
                <ui-switch
                    name="notifications"
                    aria-label="Уведомления"
                    [(checked)]="notifications"
                />
                <ui-select
                    aria-label="Регион"
                    name="region"
                    [items]="regions"
                    [formControl]="regionControl"
                    (valueChangeDetails)="cancelRestrictedValue($event)"
                >
                    <ui-select-trigger aria-label="Регион"><ui-select-value /></ui-select-trigger>
                    <ui-select-content>
                        @for (item of regions; track item.value) {
                            <ui-select-item [value]="item.value">{{ item.label }}</ui-select-item>
                        }
                    </ui-select-content>
                </ui-select>
                <button uiButton type="submit">Применить проект</button>
            </form>
            <output id="project-model">
                {{ projectValue() }}|{{ notifications() }}|{{ regionValue() }}
            </output>
            <output id="project-dirty">{{ projectControl.dirty }}|{{ regionControl.dirty }}</output>
            <output id="project-applied">{{ applied() }}</output>
            <output id="project-canceled">{{ canceled() }}</output>
            <output id="project-form">{{ formData() }}</output>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class SdkFormsFixtureComponent {
    protected readonly projectControl = new FormControl('Apollo', { nonNullable: true });
    protected readonly regionControl = new FormControl<UiSelectValue>('a');
    protected readonly projectValue = toSignal(this.projectControl.valueChanges, {
        initialValue: this.projectControl.value,
    });
    protected readonly regionValue = toSignal(this.regionControl.valueChanges, {
        initialValue: this.regionControl.value,
    });
    protected readonly notifications = signal(false);
    protected readonly hydrated = signal('pending');
    protected readonly applied = signal(0);
    protected readonly canceled = signal(0);
    protected readonly formData = signal('');
    protected readonly regions = [
        { value: 'a', label: 'Альфа' },
        { value: 'b', label: 'Бета' },
        { value: 'ca', label: 'Canada' },
        { value: 'blocked', label: 'Запрещённый регион' },
    ];

    /**
     * Marks browser handlers as ready while leaving the server-rendered state pending.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set('ready'));
    }

    /**
     * Rejects one option before writing to the model so the control stays pristine.
     * @param details The public, cancelable region selection event.
     */
    protected cancelRestrictedValue(details: UiSelectChangeEvent): void {
        if (details.value === 'blocked') {
            details.cancel();
            this.canceled.update((count) => count + 1);
        }
    }

    /**
     * Reads fields through the browser so missing or duplicate values are visible.
     * @param event Native form submission with navigation suppressed.
     * @param form The form containing a text field, a switch, and a Select.
     */
    protected applyChanges(event: Event, form: HTMLFormElement): void {
        event.preventDefault();
        this.formData.set(JSON.stringify(Array.from(new FormData(form).entries())));
        this.applied.update((count) => count + 1);
    }
}

/**
 * Loads SDK typeahead only on this page. Other routes keep the built-in keyboard search factory.
 */
export const SDK_FORMS_FIXTURE_ROUTES: Routes = [
    { path: '', component: SdkFormsFixtureComponent, providers: [provideUiSdkTypeahead()] },
];
