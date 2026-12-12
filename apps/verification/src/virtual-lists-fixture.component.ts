import { ChangeDetectionStrategy, Component, afterNextRender, signal } from '@angular/core';
import { FormField, form } from '@angular/forms/signals';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandListComponent,
} from '@ui/components/command';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxListComponent,
    type UiComboboxValue,
} from '@ui/components/combobox';

/**
 * Compares SSR output for an open Command and a closed Combobox using the same immutable data.
 * Selection flows through Signal Forms.
 */
@Component({
    selector: 'verification-virtual-lists',
    imports: [
        FormField,
        UiCommandComponent,
        UiCommandInputComponent,
        UiCommandListComponent,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxListComponent,
    ],
    template: `
        <main id="virtual-lists" [attr.data-hydrated]="hydrated() ? 'ready' : 'pending'">
            <h1>Виртуальные списки</h1>
            <section class="verification-stack">
                <ui-command virtualScroll [items]="items" (selected)="selected.set($event)">
                    <ui-command-input aria-label="Команда" />
                    <ui-command-list />
                </ui-command>
                <output id="virtual-command">{{ selected() }}</output>
            </section>
            <section class="verification-stack">
                <ui-combobox virtualScroll [items]="items" [formField]="fields.choice" autoHighlight>
                    <ui-combobox-input aria-label="Выбор" />
                    <ui-combobox-content>
                        <ui-combobox-list />
                    </ui-combobox-content>
                </ui-combobox>
                <output id="virtual-choice">{{ data().choice }}</output>
            </section>
        </main>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class VirtualListsFixtureComponent {
    protected readonly items = Array.from({ length: 5000 }, (_, index) => ({
        value: String(index),
        label: 'Вариант ' + index,
        keywords: ['alias-' + index],
    }));
    protected readonly hydrated = signal(false);
    protected readonly selected = signal('');
    protected readonly data = signal<{ choice: UiComboboxValue }>({ choice: '4500' });
    protected readonly fields = form(this.data);

    /**
     * Marks the first completed client render separately from the server HTML.
     */
    constructor() {
        afterNextRender(() => this.hydrated.set(true));
    }
}
