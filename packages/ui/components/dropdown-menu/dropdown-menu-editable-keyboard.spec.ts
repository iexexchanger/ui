import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuItemComponent,
    UiDropdownMenuTriggerDirective,
} from '@ui/components/dropdown-menu';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Project a text editor between items in a portal menu. Vary contenteditable to check how a nested
 * span inherits editability.
 */
@Component({
    imports: [
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent,
        UiDropdownMenuTriggerDirective,
    ],
    template: `
        <ui-dropdown-menu>
            <button uiDropdownMenuTrigger id="editable-menu-trigger">Открыть</button>
            <ui-dropdown-menu-content>
                <ui-dropdown-menu-item>Первый</ui-dropdown-menu-item>
                <div [attr.contenteditable]="editableMode()" tabindex="0" id="menu-editor">
                    <span id="menu-editor-text">Черновик</span>
                </div>
                <ui-dropdown-menu-item>Второй</ui-dropdown-menu-item>
            </ui-dropdown-menu-content>
        </ui-dropdown-menu>
    `,
})
class EditableMenuHost {
    readonly editableMode = signal('true');
}

/**
 * Find a required element in the open menu or report a clear error.
 */
function menuElement(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`No menu element matches ${selector}.`);
    }
    return element;
}

/**
 * Dispatch a bubbling event so the test can check whether the browser action was canceled.
 */
function pressMenuKey(
    target: HTMLElement,
    key: string,
    options: KeyboardEventInit = {},
): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
    target.dispatchEvent(event);
    return event;
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
});

afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
});

describe('Dropdown Menu keyboard input in an embedded editor', () => {
    it.each(['true', '', 'plaintext-only'])(
        'leaves arrow keys and Enter to a descendant of contenteditable="%s"',
        async (mode) => {
            const fixture = TestBed.createComponent(EditableMenuHost);
            fixture.componentInstance.editableMode.set(mode);
            await fixture.whenStable();
            pressMenuKey(menuElement('#editable-menu-trigger'), 'ArrowDown');
            await fixture.whenStable();

            const editor = menuElement('#menu-editor');
            editor.focus();
            const text = menuElement('#menu-editor-text');
            const arrow = pressMenuKey(text, 'ArrowDown');
            await fixture.whenStable();

            expect(arrow.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(editor);

            const enter = pressMenuKey(text, 'Enter');
            await fixture.whenStable();

            expect(enter.defaultPrevented).toBe(false);
            expect(menuElement('#editable-menu-trigger').getAttribute('aria-expanded')).toBe('true');
        },
    );

    it('continues navigation from a regular contenteditable="false" element', async () => {
        const fixture = TestBed.createComponent(EditableMenuHost);
        fixture.componentInstance.editableMode.set('false');
        await fixture.whenStable();
        pressMenuKey(menuElement('#editable-menu-trigger'), 'ArrowDown');
        await fixture.whenStable();

        const arrow = pressMenuKey(menuElement('#menu-editor-text'), 'ArrowDown');
        await fixture.whenStable();

        expect(arrow.defaultPrevented).toBe(true);
        expect(document.activeElement?.textContent?.trim()).toBe('Второй');
    });

    it('supports uppercase typeahead with Shift on a regular item', async () => {
        const fixture = TestBed.createComponent(EditableMenuHost);
        await fixture.whenStable();
        pressMenuKey(menuElement('#editable-menu-trigger'), 'ArrowDown');
        await fixture.whenStable();

        pressMenuKey(menuElement('[role="menuitem"]'), 'В', { shiftKey: true });
        await fixture.whenStable();

        expect(document.activeElement?.textContent?.trim()).toBe('Второй');
    });

    it('closes on Escape from the editor and restores trigger focus', async () => {
        const fixture = TestBed.createComponent(EditableMenuHost);
        await fixture.whenStable();
        const trigger = menuElement('#editable-menu-trigger');
        pressMenuKey(trigger, 'ArrowDown');
        await fixture.whenStable();
        menuElement('#menu-editor').focus();

        const escape = pressMenuKey(menuElement('#menu-editor-text'), 'Escape');
        await fixture.whenStable();

        expect(escape.defaultPrevented).toBe(true);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.activeElement).toBe(trigger);
    });
});
