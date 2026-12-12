import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiNavigationMenuComponent,
    UiNavigationMenuContentComponent,
    UiNavigationMenuItemComponent,
    UiNavigationMenuLinkDirective,
    UiNavigationMenuListComponent,
    UiNavigationMenuTriggerComponent,
} from '@ui/components/navigation-menu';

/**
 * Render a menu with two actions to distinguish IME input from navigation. Route events through the
 * trigger, panel, and root without invoking private methods.
 */
@Component({
    imports: [
        UiNavigationMenuComponent,
        UiNavigationMenuContentComponent,
        UiNavigationMenuItemComponent,
        UiNavigationMenuLinkDirective,
        UiNavigationMenuListComponent,
        UiNavigationMenuTriggerComponent,
    ],
    template: `
        <ui-navigation-menu>
            <ui-navigation-menu-list>
                <ui-navigation-menu-item value="tools">
                    <ui-navigation-menu-trigger>Инструменты</ui-navigation-menu-trigger>
                    <ui-navigation-menu-content>
                        <button uiNavigationMenuLink id="ime-menu-first">Первый</button>
                        <div [attr.contenteditable]="editableMode()" tabindex="0" id="nav-menu-editor">
                            <span id="nav-menu-editor-text">Черновик</span>
                        </div>
                        <button uiNavigationMenuLink id="ime-menu-second">Второй</button>
                    </ui-navigation-menu-content>
                </ui-navigation-menu-item>
                <ui-navigation-menu-item value="docs">
                    <a uiNavigationMenuLink id="ime-menu-link" href="#docs">Документация</a>
                </ui-navigation-menu-item>
            </ui-navigation-menu-list>
        </ui-navigation-menu>
    `,
})
class NavigationMenuImeHost {
    readonly editableMode = signal('true');
}

/**
 * Find a required menu element and verify that it exists.
 */
function imeMenuElement(root: HTMLElement, selector: string): HTMLElement {
    const element = root.querySelector<HTMLElement>(selector);
    if (!element) {
        throw new Error(`No navigation element matches ${selector}.`);
    }
    return element;
}

/**
 * Supply the offsetParent geometry missing in jsdom. Keep panel positioning and the exclusion of
 * hidden elements from navigation intact.
 */
function prepareImeMenuLayout(root: HTMLElement): void {
    for (const panel of root.querySelectorAll<HTMLElement>('[role="menu"]')) {
        Object.defineProperty(panel, 'offsetParent', { get: () => panel.closest('li') });
    }
}

/**
 * Dispatch an event with active IME composition flags to a DOM element.
 */
function dispatchImeMenuKey(
    target: HTMLElement,
    key: string,
    options: KeyboardEventInit = {},
): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...options,
    });
    target.dispatchEvent(event);
    return event;
}

afterEach(() => {
    TestBed.resetTestingModule();
});

describe.each([{ isComposing: true }, { keyCode: 229 }])(
    'Navigation Menu IME handling for %j',
    (options) => {
        it('keeps the menu closed when an arrow key belongs to an IME composition', async () => {
            const fixture = TestBed.createComponent(NavigationMenuImeHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            prepareImeMenuLayout(root);
            const trigger = imeMenuElement(root, 'ui-navigation-menu-trigger button');

            const event = dispatchImeMenuKey(trigger, 'ArrowDown', options);
            await fixture.whenStable();

            expect(event.defaultPrevented).toBe(false);
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
        });

        it('keeps focus on a standalone link during composition', async () => {
            const fixture = TestBed.createComponent(NavigationMenuImeHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const link = imeMenuElement(root, '#ime-menu-link');
            link.focus();

            const event = dispatchImeMenuKey(link, 'ArrowLeft', options);
            await fixture.whenStable();

            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(link);
        });

        it('keeps focus on the current action during composition', async () => {
            const fixture = TestBed.createComponent(NavigationMenuImeHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            prepareImeMenuLayout(root);
            const trigger = imeMenuElement(root, 'ui-navigation-menu-trigger button');
            dispatchImeMenuKey(trigger, 'ArrowDown');
            await fixture.whenStable();
            const first = imeMenuElement(root, '#ime-menu-first');
            first.focus();

            const event = dispatchImeMenuKey(first, 'ArrowDown', options);
            await fixture.whenStable();

            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(first);
            expect(trigger.getAttribute('aria-expanded')).toBe('true');
        });

        it('keeps the panel open when Escape cancels composition', async () => {
            const fixture = TestBed.createComponent(NavigationMenuImeHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            prepareImeMenuLayout(root);
            const trigger = imeMenuElement(root, 'ui-navigation-menu-trigger button');
            dispatchImeMenuKey(trigger, 'ArrowDown');
            await fixture.whenStable();
            const first = imeMenuElement(root, '#ime-menu-first');
            first.focus();

            const event = dispatchImeMenuKey(first, 'Escape', options);
            await fixture.whenStable();

            expect(event.defaultPrevented).toBe(false);
            expect(trigger.getAttribute('aria-expanded')).toBe('true');
            expect(document.activeElement).toBe(first);
        });
    },
);

describe('Navigation Menu embedded editor', () => {
    it.each(['true', '', 'plaintext-only'])(
        'leaves keyboard input to a descendant of contenteditable="%s"',
        async (mode) => {
            const fixture = TestBed.createComponent(NavigationMenuImeHost);
            fixture.componentInstance.editableMode.set(mode);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            prepareImeMenuLayout(root);
            dispatchImeMenuKey(imeMenuElement(root, 'ui-navigation-menu-trigger button'), 'ArrowDown');
            await fixture.whenStable();
            const editor = imeMenuElement(root, '#nav-menu-editor');
            editor.focus();

            const event = dispatchImeMenuKey(imeMenuElement(root, '#nav-menu-editor-text'), 'ArrowDown');
            await fixture.whenStable();

            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(editor);
        },
    );
});
