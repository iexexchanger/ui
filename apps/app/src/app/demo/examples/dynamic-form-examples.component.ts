import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDialogComponent,
    UiDialogContentComponent,
    UiDialogTriggerDirective,
    UiDialogTitleComponent,
    UiDialogDescriptionComponent,
} from '@ui/components/dialog';
import { provideUi } from '@ui/components/drawer';
import {
    UiDynamicFormComponent,
    type UiDynamicField,
    type UiDynamicValue,
    type UiFieldSource,
} from '@ui/components/dynamic-form';
import { provideUiFormEditors } from '@ui/integrations/form-editors';
import {
    UiPreferencesDirective,
    injectUiWorkspace,
    UiShortcutsDirective,
    injectUiActions,
} from '@ui/core/behavior';
import { ExampleCardComponent } from '../../example-card.component';

/**
 * Use a local policy to guard the editor and share an action between the toolbar and keyboard.
 */
@Component({
    selector: 'iex-dynamic-form-detailed-examples',
    imports: [
        ExampleCardComponent,
        UiButtonComponent,
        UiDynamicFormComponent,
        UiDialogComponent,
        UiDialogContentComponent,
        UiDialogTitleComponent,
        UiDialogDescriptionComponent,
        UiDialogTriggerDirective,
        UiShortcutsDirective,
        UiPreferencesDirective,
    ],
    providers: [
        provideUiFormEditors(),
        ...provideUi({
            profile: {
                application: 'iex-ui-examples',
                account: signal('preview'),
                storage: 'session',
            },
            locale: { locale: 'en' },
            shortcuts: { bindings: { 'mod+shift+l': 'help' }, allowInEditable: true },
            forms: { protectUnsavedChanges: true, focusFirstError: true },
        }),
    ],
    host: { class: 'contents' },
    template: `
        <iex-example-card
            title="Dynamic Form"
            description="Edit an invitation, add a guest and try closing the dialog before submitting."
            packageName="@ui/components/dynamic-form"
        >
            <ui-dialog #dialog (openChange)="$event && draft.set(saved())">
                <button uiButton uiDialogTrigger variant="outline">Edit invitation</button>
                <ui-dialog-content>
                    <ui-dialog-title>Invitation</ui-dialog-title>
                    <ui-dialog-description>
                        Changes stay in this example. Use the shortcut to toggle instructions.
                    </ui-dialog-description>
                    <div class="grid gap-4" [uiShortcuts]="actions">
                        @for (action of actions.items(); track action.id) {
                            <button
                                type="button"
                                uiButton
                                variant="ghost"
                                (click)="actions.invoke(action.id)"
                            >
                                {{ action.label }}
                                <kbd>{{ action.shortcut }}</kbd>
                            </button>
                        }
                        @if (showHelp()) {
                            <p class="text-sm">
                                Guest details are optional. Submit the last step to keep changes.
                            </p>
                        }
                        @if (dialog.isOpen()) {
                            <ui-dynamic-form
                                #editor
                                [fields]="fields"
                                [(value)]="draft"
                                [saveChanges]="save"
                                (submitted)="
                                    saved.set($event); editor.markSaved(); dialog.closeDialog()
                                "
                            />
                        }
                    </div>
                </ui-dialog-content>
            </ui-dialog>
        </iex-example-card>
        <iex-example-card
            title="Dependent fields"
            description="Choose Portugal to try a failed lookup. Only your layout preference survives a reload."
            packageName="@ui/components/dynamic-form"
        >
            <section
                aria-label="Delivery preferences"
                [uiPreferences]="workspace.value()"
                class="grid w-full max-w-lg gap-4"
            >
                <div class="flex flex-wrap gap-2">
                    <button
                        uiButton
                        type="button"
                        variant="outline"
                        [attr.aria-pressed]="workspace.value().density === 'compact'"
                        (click)="toggleDensity()"
                    >
                        Compact layout
                    </button>
                    <button uiButton type="button" variant="ghost" (click)="workspace.reset()">
                        Reset layout
                    </button>
                </div>
                <form novalidate class="grid min-w-0 gap-3">
                    <ui-dynamic-form
                        [fields]="delivery"
                        [sources]="sources"
                        [(value)]="details"
                        (valueChange)="confirmed.set(false)"
                        (submitted)="confirmed.set(true)"
                    />
                    <button uiButton type="reset" variant="outline">Reset delivery</button>
                </form>
                @if (confirmed()) {
                    <p role="status">Delivery details checked.</p>
                }
            </section>
        </iex-example-card>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DynamicFormDetailedExamplesComponent {
    protected readonly workspace = injectUiWorkspace('delivery');
    protected readonly confirmed = signal(false);
    protected readonly details = signal<UiDynamicValue>({ notes: 'Ring the bell' });
    private failOnce = true;
    protected readonly delivery: readonly UiDynamicField[] = [
        {
            name: 'country',
            label: 'Country',
            type: 'select',
            required: true,
            options: [
                { value: 'pt', label: 'Portugal' },
                { value: 'fi', label: 'Finland' },
            ],
        },
        {
            name: 'city',
            label: 'City',
            type: 'combobox',
            source: 'cities',
            dependsOn: ['country'],
            required: true,
        },
        { name: 'arrival', label: 'Arrival', type: 'date' },
        { name: 'notes', label: 'Notes', type: 'textarea' },
        { name: 'attachment', label: 'Attachment (local only)', type: 'file' },
    ];
    protected readonly sources: Readonly<Record<string, UiFieldSource>> = {
        cities: async (inputs, signal) => {
            signal.throwIfAborted();
            if (inputs['country'] === 'pt' && this.failOnce) {
                this.failOnce = false;
                throw new Error('Simulated connection failure.');
            }
            if (inputs['country'] === 'pt')
                return [
                    { value: 'lisbon', label: 'Lisbon' },
                    { value: 'porto', label: 'Porto' },
                ];
            return inputs['country'] === 'fi' ? [{ value: 'helsinki', label: 'Helsinki' }] : [];
        },
    };

    /**
     * Store the selected density independently of any form data.
     */
    protected toggleDensity(): void {
        this.workspace.set({
            density: this.workspace.value().density === 'compact' ? 'default' : 'compact',
        });
    }

    protected readonly saved = signal<UiDynamicValue>({});
    protected readonly draft = signal<UiDynamicValue>({});
    protected readonly showHelp = signal(false);
    protected readonly actions = injectUiActions(
        () => [{ id: 'help', label: 'Toggle instructions' }],
        () => this.showHelp.update((shown) => !shown),
    );
    protected readonly fields: readonly UiDynamicField[] = [
        { type: 'text', name: 'event', label: 'Event', required: true },
        {
            type: 'repeat',
            name: 'guest',
            label: 'Guest',
            step: 2,
            fields: [{ type: 'email', name: 'email', label: 'Email', required: true }],
        },
    ];

    /**
     * Saving a draft keeps incomplete fields. Final submission requires valid addresses.
     */
    protected readonly save = (): boolean => {
        this.saved.set(this.draft());
        return true;
    };
}
