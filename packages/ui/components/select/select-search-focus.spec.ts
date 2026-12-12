import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';

/**
 * Open a searchable Select with search autofocus explicitly disabled. A static attribute reproduces
 * the autofocus behavior that predates the new input.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <input aria-label="Предыдущее поле" />
        <ui-select searchable [(value)]="value">
            <ui-select-trigger aria-label="Способ связи"><ui-select-value /></ui-select-trigger>
            <ui-select-content searchAutoFocus="false">
                @if (!empty()) {
                    <ui-select-item value="email" [disabled]="allDisabled()">Email</ui-select-item>
                    <ui-select-item value="telegram" [disabled]="allDisabled()">Telegram</ui-select-item>
                    <ui-select-item value="blocked" disabled>Недоступный канал</ui-select-item>
                    <ui-select-item value="sms" [disabled]="allDisabled()">SMS</ui-select-item>
                }
            </ui-select-content>
        </ui-select>
        <input aria-label="Следующее поле" />
    `,
})
class SearchFocusHost {
    readonly value = signal<string | null>('telegram');
    readonly empty = signal(false);
    readonly allDisabled = signal(false);
}

describe('Select optional search autofocus', () => {
    it('focuses the selected option on click and allows clicking into search', async () => {
        const fixture = TestBed.createComponent(SearchFocusHost);
        await fixture.whenStable();
        const trigger = triggerButton(fixture.nativeElement);
        trigger.click();
        await fixture.whenStable();
        const selected = document.querySelector('[role="option"][aria-selected="true"]');
        expect(document.activeElement).toBe(selected);

        const search = document.querySelector<HTMLInputElement>('[data-ui-select-search-input]');
        search?.focus();
        expect(document.activeElement).toBe(search);
    });

    it('opens options on ArrowDown and continues skipping disabled items', async () => {
        const fixture = TestBed.createComponent(SearchFocusHost);
        await fixture.whenStable();
        const trigger = triggerButton(fixture.nativeElement);
        trigger.focus();
        press(trigger, 'ArrowDown');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('Telegram');
        const selected = document.activeElement;
        if (!selected) {
            throw new Error('Expected an active option in the open Select.');
        }
        press(selected, 'ArrowDown');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('SMS');
        const next = document.activeElement;
        if (!next) {
            throw new Error('Expected focus to remain on an enabled option during navigation.');
        }
        press(next, 'Enter');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('sms');
        expect(document.activeElement).toBe(trigger);
    });

    /**
     * Opting out of initial autofocus must keep search keyboard accessible. Shift+Tab moves from
     * options to search and Tab moves back.
     */
    it('moves focus between search and options on explicit Tab navigation', async () => {
        const fixture = TestBed.createComponent(SearchFocusHost);
        await fixture.whenStable();
        const trigger = triggerButton(fixture.nativeElement);
        trigger.click();
        await fixture.whenStable();
        const selected = document.querySelector<HTMLElement>('[role="option"][aria-selected="true"]');
        const search = document.querySelector<HTMLInputElement>('[data-ui-select-search-input]');
        if (!selected || !search) {
            throw new Error('Expected an option and a search field in the open Select.');
        }

        press(selected, 'Tab', true);
        await fixture.whenStable();
        expect(document.activeElement).toBe(search);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');

        press(search, 'Tab');
        await fixture.whenStable();
        expect(document.activeElement).toBe(selected);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');

        press(selected, 'Tab');
        await fixture.whenStable();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Следующее поле');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    /**
     * Preserve logical form order at the search boundary. A disabled selected value must not block
     * access to search.
     */
    it('tabs backward from search into the form and skips a disabled selected option', async () => {
        const fixture = TestBed.createComponent(SearchFocusHost);
        fixture.componentInstance.value.set('blocked');
        await fixture.whenStable();
        const trigger = triggerButton(fixture.nativeElement);
        trigger.click();
        await fixture.whenStable();
        const option = document.activeElement;
        const search = document.querySelector<HTMLInputElement>('[data-ui-select-search-input]');
        expect(option?.textContent).toContain('Email');
        if (!option || !search) {
            throw new Error('Expected an enabled first option and a search field in Select.');
        }

        press(option, 'Tab', true);
        await fixture.whenStable();
        expect(document.activeElement).toBe(search);
        press(search, 'Tab', true);
        await fixture.whenStable();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Предыдущее поле');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });

    /**
     * Keep search available when the list is empty or all options are disabled. Let users leave the
     * popup when nothing is selectable.
     */
    it.each(['empty', 'disabled'] as const)('keeps search and tabbing out available when %s', async (state) => {
        const fixture = TestBed.createComponent(SearchFocusHost);
        fixture.componentInstance.empty.set(state === 'empty');
        fixture.componentInstance.allDisabled.set(state === 'disabled');
        await fixture.whenStable();
        const trigger = triggerButton(fixture.nativeElement);
        trigger.click();
        await fixture.whenStable();
        const panel = document.querySelector<HTMLElement>('[data-ui-select-overlay]');
        const search = document.querySelector<HTMLInputElement>('[data-ui-select-search-input]');
        if (!panel || !search) {
            throw new Error('Expected the popup and search field to remain available with no enabled options.');
        }
        expect(document.activeElement).toBe(panel);

        press(panel, 'Tab', true);
        await fixture.whenStable();
        expect(document.activeElement).toBe(search);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        press(search, 'Tab');
        await fixture.whenStable();
        expect(document.activeElement?.getAttribute('aria-label')).toBe('Следующее поле');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
    });
});

/**
 * Find the component's trigger for public DOM interactions.
 *
 * @param host Test consumer root.
 * @returns Button that opens the list.
 */
function triggerButton(host: HTMLElement): HTMLButtonElement {
    const trigger = host.querySelector<HTMLButtonElement>('button');
    if (!trigger) {
        throw new Error('Expected a Select trigger button.');
    }
    return trigger;
}

/**
 * Dispatch a bubbling, cancelable key press to the DOM handler.
 *
 * @param target Native element receiving the key.
 * @param key Key for opening, navigating, or confirming.
 * @param shiftKey Whether Tab moves backward through the tab order.
 */
function press(target: Element, key: string, shiftKey = false): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }));
}
