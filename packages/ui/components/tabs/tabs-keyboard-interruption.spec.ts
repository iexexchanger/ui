import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { UiTabsComponent, UiTabsListComponent, UiTabsTriggerComponent } from '@ui/components/tabs';
import type { UiTabsValue } from '@ui/components/tabs';

/**
 * Check keyboard behavior on native and custom tabs through the DOM. Use manual activation to
 * distinguish focus movement from value changes.
 */
@Component({
    imports: [UiTabsComponent, UiTabsListComponent, UiTabsTriggerComponent],
    template: `
        <ui-tabs defaultValue="first" (valueChange)="changes.push($event)">
            <ui-tabs-list>
                <button uiTabsTrigger value="first">Первая</button>
                <ui-tabs-trigger value="second">Вторая</ui-tabs-trigger>
            </ui-tabs-list>
        </ui-tabs>
    `,
})
class InterruptedTabsHost {
    readonly changes: UiTabsValue[] = [];
}

/**
 * Find a focusable tab without reading private component state.
 *
 * @param fixture Mounted tabs fixture.
 * @param selector Selector for a native or custom trigger.
 * @returns The actual keyboard event target.
 * @throws If Angular did not create the expected tab.
 */
function tabElement(fixture: ComponentFixture<InterruptedTabsHost>, selector: string): HTMLElement {
    const element = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`No tab matches ${selector}.`);
    }
    return element;
}

/**
 * Dispatch a key with IME or shortcut flags to the registered listeners.
 *
 * @param target Focusable tab element.
 * @param type Key press or release phase.
 * @param key Browser key value.
 * @param options Modifiers and composition state.
 * @returns The event for checking preserved browser behavior.
 */
function interruptedKey(
    target: HTMLElement,
    type: 'keydown' | 'keyup',
    key: string,
    options: KeyboardEventInit = {},
): KeyboardEvent {
    const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true, ...options });
    target.dispatchEvent(event);
    return event;
}

describe('Tabs keyboard handling during composition and shortcuts', () => {
    it.each([{ isComposing: true }, { keyCode: 229 }])(
        'preserves IME navigation and leaves the custom trigger inactive for %j',
        async (options) => {
            const fixture = TestBed.createComponent(InterruptedTabsHost);
            await fixture.whenStable();
            const first = tabElement(fixture, 'button');
            first.focus();

            const arrow = interruptedKey(first, 'keydown', 'ArrowRight', options);
            await fixture.whenStable();

            expect(document.activeElement).toBe(first);
            expect(arrow.defaultPrevented).toBe(false);

            const second = tabElement(fixture, 'ui-tabs-trigger');
            second.focus();
            const enter = interruptedKey(second, 'keydown', 'Enter', options);
            await fixture.whenStable();

            expect(first.getAttribute('aria-selected')).toBe('true');
            expect(fixture.componentInstance.changes).toEqual([]);
            expect(enter.defaultPrevented).toBe(false);
        },
    );

    it.each([
        { isComposing: true },
        { keyCode: 229 },
        { altKey: true },
        { ctrlKey: true },
        { metaKey: true },
        { shiftKey: true },
    ])('cancels a pending Space press when release becomes part of a shortcut for %j', async (options) => {
        const fixture = TestBed.createComponent(InterruptedTabsHost);
        await fixture.whenStable();
        const second = tabElement(fixture, 'ui-tabs-trigger');
        second.focus();
        interruptedKey(second, 'keydown', ' ');
        const release = interruptedKey(second, 'keyup', ' ', options);
        await fixture.whenStable();

        expect(fixture.componentInstance.changes).toEqual([]);
        expect(release.defaultPrevented).toBe(false);

        interruptedKey(second, 'keyup', ' ');
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([]);
    });

    it.each([{ ctrlKey: true }, { metaKey: true }, { isComposing: true }])(
        'clears a pending Space press after an intervening shortcut for %j',
        async (options) => {
            const fixture = TestBed.createComponent(InterruptedTabsHost);
            await fixture.whenStable();
            const second = tabElement(fixture, 'ui-tabs-trigger');
            second.focus();
            interruptedKey(second, 'keydown', ' ');
            interruptedKey(second, 'keydown', 'Control', options);
            interruptedKey(second, 'keyup', ' ');
            await fixture.whenStable();

            expect(fixture.componentInstance.changes).toEqual([]);
        },
    );
});
