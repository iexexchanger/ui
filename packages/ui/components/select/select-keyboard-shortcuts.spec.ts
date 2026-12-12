import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';

/**
 * Check system shortcuts on the search input and CVA model. Select a different option from the
 * highlighted one so an unintended commit shows up in the form value, dirty state, and
 * valueChanges.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <ui-select searchable [formControl]="control">
            <ui-select-trigger aria-label="Канал связи"><ui-select-value /></ui-select-trigger>
            <ui-select-content [searchAutoFocus]="!manualSearch()">
                <ui-select-item value="email">Email</ui-select-item>
                <ui-select-item value="telegram">Telegram</ui-select-item>
            </ui-select-content>
        </ui-select>
    `,
})
class SelectShortcutHost {
    readonly control = new FormControl<string | null>('email');
    readonly manualSearch = signal(false);
}

/**
 * Find a required Select node, including nodes inside the portal.
 *
 * @param selector Selector for the native control part.
 * @returns The element to observe for focus and keyboard events.
 * @throws If the expected part is unmounted.
 */
function shortcutElement(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`No Select element matches ${selector}.`);
    }
    return element;
}

/**
 * Dispatch a cancelable key press through the actual CVA and root handler.
 *
 * @param element Keyboard event target.
 * @param key Key name.
 * @param options System shortcut or IME composition flags.
 * @returns The original event for checking preventDefault.
 */
function shortcutKey(
    element: HTMLElement,
    key: string,
    options: KeyboardEventInit = {},
): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...options,
    });
    element.dispatchEvent(event);
    return event;
}

describe('Select system shortcuts and IME completion', () => {
    it.each([
        { label: 'Control', options: { ctrlKey: true } },
        { label: 'Meta', options: { metaKey: true } },
        { label: 'Alt', options: { altKey: true } },
        { label: 'IME keyCode 229', options: { keyCode: 229 } },
    ])('keeps the option uncommitted and the CVA pristine on Enter with $label', async ({ options }) => {
        const fixture = TestBed.createComponent(SelectShortcutHost);
        await fixture.whenStable();
        shortcutElement('ui-select-trigger button').click();
        await fixture.whenStable();
        const search = shortcutElement('[data-ui-select-search-input]');
        shortcutKey(search, 'ArrowDown');
        await fixture.whenStable();
        const highlightedId = search.getAttribute('aria-activedescendant');
        const changes: Array<string | null> = [];
        const subscription = fixture.componentInstance.control.valueChanges.subscribe((value) =>
            changes.push(value),
        );
        try {
            const event = shortcutKey(search, 'Enter', options);
            await fixture.whenStable();

            expect(fixture.componentInstance.control.value).toBe('email');
            expect(fixture.componentInstance.control.pristine).toBe(true);
            expect(changes).toEqual([]);
            expect(event.defaultPrevented).toBe(false);
            expect(search.getAttribute('aria-activedescendant')).toBe(highlightedId);
            expect(shortcutElement('ui-select-trigger button').getAttribute('aria-expanded')).toBe(
                'true',
            );
        } finally {
            subscription.unsubscribe();
        }
    });

    it.each([
        { label: 'Control', options: { ctrlKey: true } },
        { label: 'Meta', options: { metaKey: true } },
        { label: 'Alt', options: { altKey: true } },
    ])('leaves $label+ArrowDown to the search field', async ({ options }) => {
        const fixture = TestBed.createComponent(SelectShortcutHost);
        await fixture.whenStable();
        shortcutElement('ui-select-trigger button').click();
        await fixture.whenStable();
        const search = shortcutElement('[data-ui-select-search-input]');
        const highlightedId = search.getAttribute('aria-activedescendant');

        const event = shortcutKey(search, 'ArrowDown', options);
        await fixture.whenStable();

        expect(event.defaultPrevented).toBe(false);
        expect(search.getAttribute('aria-activedescendant')).toBe(highlightedId);
        expect(document.activeElement).toBe(search);
    });

    it('keeps the trigger closed on the final composition key with keyCode 229', async () => {
        const fixture = TestBed.createComponent(SelectShortcutHost);
        await fixture.whenStable();
        const trigger = shortcutElement('ui-select-trigger button');

        const event = shortcutKey(trigger, 'Enter', { keyCode: 229 });
        await fixture.whenStable();

        expect(event.defaultPrevented).toBe(false);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    it('respects the system Control+Shift+Tab shortcut in manual search', async () => {
        const fixture = TestBed.createComponent(SelectShortcutHost);
        fixture.componentInstance.manualSearch.set(true);
        await fixture.whenStable();
        shortcutElement('ui-select-trigger button').click();
        await fixture.whenStable();
        const option = shortcutElement('[role="option"][aria-selected="true"]');
        expect(document.activeElement).toBe(option);

        const event = shortcutKey(option, 'Tab', { ctrlKey: true, shiftKey: true });
        await fixture.whenStable();

        expect(document.activeElement).toBe(option);
        expect(event.defaultPrevented).toBe(false);
        expect(shortcutElement('ui-select-trigger button').getAttribute('aria-expanded')).toBe(
            'true',
        );
    });
});
