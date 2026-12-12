import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxItemComponent,
    UiComboboxListComponent,
} from '@ui/components/combobox';

/**
 * Use a real search input and CVA to ensure the Enter that completes IME composition cannot select
 * an enabled highlighted option.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiComboboxComponent,
        UiComboboxContentComponent,
        UiComboboxInputComponent,
        UiComboboxItemComponent,
        UiComboboxListComponent,
    ],
    template: `
        <ui-combobox [formControl]="control">
            <ui-combobox-input aria-label="Канал связи" />
            <ui-combobox-content>
                <ui-combobox-list>
                    <ui-combobox-item value="email">Email</ui-combobox-item>
                    <ui-combobox-item value="telegram">Telegram</ui-combobox-item>
                </ui-combobox-list>
            </ui-combobox-content>
        </ui-combobox>
    `,
})
class ComboboxImeHost {
    readonly control = new FormControl<string | null>('email');
}

describe('Combobox IME completion', () => {
    it('preserves the CVA value on Enter with keyCode 229 after highlighting', async () => {
        const fixture = TestBed.createComponent(ComboboxImeHost);
        await fixture.whenStable();
        const input = document.querySelector<HTMLInputElement>('input[role="combobox"]');
        if (!input) {
            throw new Error('Missing Combobox search input.');
        }
        input.focus();
        await fixture.whenStable();
        input.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                cancelable: true,
            }),
        );
        await fixture.whenStable();
        input.dispatchEvent(
            new KeyboardEvent('keydown', {
                key: 'ArrowDown',
                bubbles: true,
                cancelable: true,
            }),
        );
        await fixture.whenStable();
        const highlightedId = input.getAttribute('aria-activedescendant');
        expect(
            highlightedId ? document.getElementById(highlightedId)?.textContent : null,
        ).toContain('Telegram');
        const changes: Array<string | null> = [];
        const subscription = fixture.componentInstance.control.valueChanges.subscribe((value) =>
            changes.push(value),
        );
        try {
            const event = new KeyboardEvent('keydown', {
                key: 'Enter',
                keyCode: 229,
                bubbles: true,
                cancelable: true,
            });
            input.dispatchEvent(event);
            await fixture.whenStable();

            expect(fixture.componentInstance.control.value).toBe('email');
            expect(fixture.componentInstance.control.pristine).toBe(true);
            expect(changes).toEqual([]);
            expect(event.defaultPrevented).toBe(false);
            expect(input.getAttribute('aria-expanded')).toBe('true');
            expect(input.getAttribute('aria-activedescendant')).toBe(highlightedId);
        } finally {
            subscription.unsubscribe();
        }
    });
});
