import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption } from '@ui/components/select';

/**
 * Test native Tab navigation out of Select before the opening portal first renders. Adjacent
 * buttons represent tab stops before and after the field.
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
        <button type="button" id="before-select">Предыдущее поле</button>
        <ui-select [virtualScroll]="virtual()" [items]="options" [(open)]="open">
            <ui-select-trigger aria-label="Канал связи"><ui-select-value /></ui-select-trigger>
            <ui-select-content>
                @if (!virtual()) {
                    <ui-select-item value="email">Email</ui-select-item>
                }
            </ui-select-content>
        </ui-select>
        <button type="button" id="after-select">Следующее поле</button>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class SelectTriggerTabHost {
    readonly virtual = signal(false);
    readonly open = signal(false);
    readonly options: readonly UiSelectOption[] = [{ value: 'email', label: 'Email' }];
}

/**
 * Find a required fixture button without casting a potentially missing DOM node.
 *
 * @param root Root of the mounted view.
 * @param selector Selector for the trigger or an adjacent form tab stop.
 * @returns Button for dispatching events and checking focus.
 * @throws If the fixture did not create the expected button.
 */
function fixtureButton(root: HTMLElement, selector: string): HTMLButtonElement {
    const button = root.querySelector<HTMLButtonElement>(selector);
    if (!button) {
        throw new Error(`No Select button matches ${selector}.`);
    }
    return button;
}

describe('Select Tab navigation before the opening portal is ready', () => {
    it.each([
        { virtual: false, shiftKey: false },
        { virtual: false, shiftKey: true },
        { virtual: true, shiftKey: false },
        { virtual: true, shiftKey: true },
    ])(
        'cancels pending opening with virtual=$virtual and shiftKey=$shiftKey',
        async ({ virtual, shiftKey }) => {
            const fixture = TestBed.createComponent(SelectTriggerTabHost);
            fixture.componentInstance.virtual.set(virtual);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const trigger = fixtureButton(root, 'ui-select-trigger button');
            const adjacent = fixtureButton(root, shiftKey ? '#before-select' : '#after-select');
            trigger.focus();

            // A quick Tab can arrive before Angular renders or the popup takes focus.
            trigger.click();
            const event = new KeyboardEvent('keydown', {
                key: 'Tab',
                shiftKey,
                bubbles: true,
                cancelable: true,
            });
            trigger.dispatchEvent(event);
            // jsdom lacks native Tab navigation. Simulate only its focus movement.
            adjacent.focus();
            await fixture.whenStable();

            expect(fixture.componentInstance.open()).toBe(false);
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
            expect(document.activeElement).toBe(adjacent);
            expect(event.defaultPrevented).toBe(false);
        },
    );
});
