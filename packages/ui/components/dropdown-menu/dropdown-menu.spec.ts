import { Component, signal } from '@angular/core';
import { firstValueFrom, timer } from 'rxjs';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiButtonComponent } from '@ui/components/button';
import {
    UiDropdownMenuComponent,
    UiDropdownMenuContentComponent,
    UiDropdownMenuTriggerDirective,
    UiDropdownMenuItemComponent,
    UiDropdownMenuCheckboxItemComponent,
    UiDropdownMenuRadioGroupComponent,
    UiDropdownMenuRadioItemComponent,
    UiDropdownMenuSubComponent,
    UiDropdownMenuSubTriggerComponent,
    UiDropdownMenuSubContentComponent,
    UiDropdownMenuShortcutComponent,
} from '@ui/components/dropdown-menu';
import { ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Build a portal tree with dynamic items and external controls.
 */
@Component({
    imports: [
        UiButtonComponent,
        UiDropdownMenuComponent,
        UiDropdownMenuContentComponent,
        UiDropdownMenuTriggerDirective,
        UiDropdownMenuItemComponent,
        UiDropdownMenuCheckboxItemComponent,
        UiDropdownMenuRadioGroupComponent,
        UiDropdownMenuRadioItemComponent,
        UiDropdownMenuSubComponent,
        UiDropdownMenuSubTriggerComponent,
        UiDropdownMenuSubContentComponent,
    ],
    template: `
        <ui-dropdown-menu [modal]="modal()" [disabled]="disabled()" [loop]="loop()">
            <button uiButton uiDropdownMenuTrigger id="menu-trigger">Открыть</button>
            <button uiDropdownMenuTrigger id="menu-other-trigger">Второй</button>
            <ui-dropdown-menu-content [alignOffset]="offset()">
                @for (label of labels(); track label) {
                    <ui-dropdown-menu-item [href]="itemHref()" (selected)="selected.set(label)">
                        {{ label }}
                    </ui-dropdown-menu-item>
                }
                <ui-dropdown-menu-item disabled>Запрещённый</ui-dropdown-menu-item>
                <ui-dropdown-menu-item hidden>Скрытый</ui-dropdown-menu-item>
                <ui-dropdown-menu-checkbox-item [(checked)]="checked" [closeOnClick]="closeOnClick()">
                    Панель
                </ui-dropdown-menu-checkbox-item>
                <ui-dropdown-menu-radio-group [(value)]="radio">
                    <ui-dropdown-menu-radio-item value="first">Первый</ui-dropdown-menu-radio-item>
                    <ui-dropdown-menu-radio-item value="second">Второй</ui-dropdown-menu-radio-item>
                </ui-dropdown-menu-radio-group>
                <ui-dropdown-menu-item (selectEvent)="cancel($event)" (selected)="selected.set('cancelled')">
                    Отменяемый
                </ui-dropdown-menu-item>
                <ui-dropdown-menu-sub>
                    <ui-dropdown-menu-sub-trigger>Экспорт</ui-dropdown-menu-sub-trigger>
                    <ui-dropdown-menu-sub-content>
                        <ui-dropdown-menu-item (selected)="selected.set('JSON')">JSON</ui-dropdown-menu-item>
                        <ui-dropdown-menu-item>XML</ui-dropdown-menu-item>
                    </ui-dropdown-menu-sub-content>
                </ui-dropdown-menu-sub>
            </ui-dropdown-menu-content>
        </ui-dropdown-menu>
        <button id="menu-outside">Снаружи</button>
    `,
})
class MenuHost {
    readonly modal = signal(false);
    readonly disabled = signal(false);
    readonly loop = signal(true);
    readonly offset = signal(0);
    readonly labels = signal(['Аналитика', 'Баланс', 'Документы']);
    readonly selected = signal('');
    readonly checked = signal(false);
    readonly radio = signal<string | null>('first');
    readonly closeOnClick = signal(false);
    readonly itemHref = signal<string | null>(null);

    /**
     * Verify that selection can be canceled before the action runs or the menu closes.
     */
    cancel(event: Event): void {
        event.preventDefault();
    }
}

/**
 * Repeat the same text in the label and a separate shortcut element. Exercise each item type
 * through the open menu's shared typeahead handler.
 */
@Component({
    imports: [
        UiDropdownMenuComponent, UiDropdownMenuTriggerDirective, UiDropdownMenuContentComponent,
        UiDropdownMenuItemComponent, UiDropdownMenuCheckboxItemComponent, UiDropdownMenuRadioGroupComponent,
        UiDropdownMenuRadioItemComponent, UiDropdownMenuShortcutComponent,
    ],
    template: `
        <ui-dropdown-menu>
            <button uiDropdownMenuTrigger id="shortcut-menu-trigger">Открыть</button>
            <ui-dropdown-menu-content>
                <ui-dropdown-menu-item>Начало</ui-dropdown-menu-item>
                <ui-dropdown-menu-item textValue="">X игнорируется поиском</ui-dropdown-menu-item>
                <ui-dropdown-menu-item id="shortcut-item">
                    <span><strong>X</strong> каталог</span>
                    <ui-dropdown-menu-shortcut>X</ui-dropdown-menu-shortcut>
                    <ui-dropdown-menu-shortcut>⌘</ui-dropdown-menu-shortcut>
                </ui-dropdown-menu-item>
                <ui-dropdown-menu-checkbox-item id="shortcut-checkbox">
                    Y режим <ui-dropdown-menu-shortcut>Y</ui-dropdown-menu-shortcut>
                </ui-dropdown-menu-checkbox-item>
                <ui-dropdown-menu-radio-group>
                    <ui-dropdown-menu-radio-item id="shortcut-radio" value="z">
                        Z выбор <ui-dropdown-menu-shortcut>Z</ui-dropdown-menu-shortcut>
                    </ui-dropdown-menu-radio-item>
                </ui-dropdown-menu-radio-group>
            </ui-dropdown-menu-content>
        </ui-dropdown-menu>
    `,
})
class ShortcutMenuHost {}

/**
 * Find a required test element or report a clear error.
 */
function element(selector: string): HTMLElement {
    const result = document.querySelector<HTMLElement>(selector);
    if (!result) {
        throw new Error(`No element matches ${selector}.`);
    }
    return result;
}

/**
 * Dispatch a bubbling keyboard event.
 */
function key(target: HTMLElement, value: string): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true });
    target.dispatchEvent(event);
    return event;
}

/**
 * Find an item in the current portal by its visible label.
 */
function item(label: string): HTMLElement {
    const result = [...document.querySelectorAll<HTMLElement>('[role^="menuitem"]')].find(
        (node) => node.textContent?.trim() === label,
    );
    if (!result) {
        throw new Error(`Missing item labeled ${label}.`);
    }
    return result;
}

/**
 * Open the menu with the keyboard and wait for its items to register.
 */
async function mountMenu() {
    const fixture = TestBed.createComponent(MenuHost);
    await fixture.whenStable();
    key(element('#menu-trigger'), 'ArrowDown');
    await fixture.whenStable();
    const menu = fixture.debugElement
        .query(By.directive(UiDropdownMenuComponent))
        .injector.get(UiDropdownMenuComponent);
    return { fixture, menu };
}

beforeEach(() => {
    ResizeObserverProbe.instances.length = 0;
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
});

afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Dropdown Menu portal behavior and accessibility', () => {
    it('selects the last item from a single order snapshot on keyboard open', async () => {
        const { fixture, menu } = await mountMenu();
        const panel = element('[role="menu"]');
        const snapshots = vi.spyOn(panel, 'querySelectorAll');
        menu.openMenu({ focus: 'last' });
        await fixture.whenStable();
        expect(document.activeElement).toBe(item('Экспорт'));
        expect(snapshots.mock.calls.filter(([selector]) => selector === '*')).toHaveLength(1);
    });

    it('keeps height and spacing constraints after measurement without switching sides', async () => {
        const resizeNotifications: Array<() => void> = [];

        /**
         * Deliver a resize notification manually while retaining CDK calculations. This reproduces
         * selection of the same connection pair twice.
         */
        class MenuResizeObserver extends ResizeObserverProbe {
            /**
             * Save a callback for notifying the observer of the currently open panel.
             */
            constructor(callback: ResizeObserverCallback) {
                super(callback);
                resizeNotifications.push(() => callback([], this));
            }
        }

        vi.stubGlobal('ResizeObserver', MenuResizeObserver);
        vi.spyOn(document.documentElement, 'clientWidth', 'get').mockReturnValue(1024);
        vi.spyOn(document.documentElement, 'clientHeight', 'get').mockReturnValue(768);
        const fixture = TestBed.createComponent(MenuHost);
        await fixture.whenStable();
        const trigger = element('#menu-trigger');
        vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 100, 80, 32));
        key(trigger, 'ArrowDown');
        await fixture.whenStable();
        const panel = element('[role="menu"]');
        const pane = element('.ui-anchored-overlay-pane');
        const heightBeforeResize = pane.style.getPropertyValue('--available-height');
        expect(panel.getAttribute('data-side')).toBe('bottom');
        expect(heightBeforeResize).toBe(`${innerHeight - 132 - 8 - 4}px`);

        for (const notify of resizeNotifications) {
            notify();
        }
        await firstValueFrom(timer(35));
        await fixture.whenStable();
        expect(pane.style.getPropertyValue('--available-height')).toBe(heightBeforeResize);
        expect(element('[role="menu"]')).toBe(panel);

        const bounds = vi
            .spyOn(pane, 'getBoundingClientRect')
            .mockReturnValue(new DOMRect(0.5, 100, 128, 64));
        for (const notify of resizeNotifications) {
            notify();
        }
        await firstValueFrom(timer(35));
        await fixture.whenStable();
        expect(pane.style.translate).toBe('7.5px 0px');

        bounds.mockReturnValue(new DOMRect(20, 100, 128, 64));
        for (const notify of resizeNotifications) {
            notify();
        }
        await firstValueFrom(timer(35));
        await fixture.whenStable();
        expect(pane.style.translate).toBe('');
    });

    it('preserves native Ctrl/Command+Enter on link items', async () => {
        const { fixture, menu } = await mountMenu();
        fixture.componentInstance.itemHref.set('/documents');
        await fixture.whenStable();
        const anchor = item('Аналитика');
        anchor.focus();
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            ctrlKey: true,
            bubbles: true,
            cancelable: true,
        });
        anchor.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(fixture.componentInstance.selected()).toBe('');
        expect(menu.isOpen()).toBe(true);
    });

    it('changes modality while open without losing panel content or focus', async () => {
        const { fixture, menu } = await mountMenu();
        const panel = element('[role="menu"]');
        const focused = document.activeElement;

        fixture.componentInstance.modal.set(true);
        await fixture.whenStable();
        expect(element('[role="menu"]')).toBe(panel);
        expect(element('.cdk-overlay-backdrop').hidden).toBe(false);
        expect(element('.cdk-overlay-backdrop').style.pointerEvents).not.toBe('none');
        expect(document.activeElement).toBe(focused);

        fixture.componentInstance.modal.set(false);
        await fixture.whenStable();
        expect(element('.cdk-overlay-backdrop').hidden).toBe(true);
        expect(element('.cdk-overlay-backdrop').style.pointerEvents).toBe('none');
        expect(element('[role="menu"]')).toBe(panel);
        expect(menu.isOpen()).toBe(true);
        expect(document.activeElement).toBe(focused);
    });

    it.each([
        ['x', 'shortcut-item'],
        ['y', 'shortcut-checkbox'],
        ['z', 'shortcut-radio'],
    ])('keeps label text matching the shortcut hint during %s typeahead', async (letter, id) => {
        const fixture = TestBed.createComponent(ShortcutMenuHost);
        await fixture.whenStable();
        key(element('#shortcut-menu-trigger'), 'ArrowDown');
        await fixture.whenStable();

        key(element('[role="menu"]'), letter);
        await fixture.whenStable();
        expect(document.activeElement).toBe(element(`#${id} button`));
    });

    it('treats a space as part of the typed label without activating the item during search', async () => {
        const { fixture, menu } = await mountMenu();
        fixture.componentInstance.labels.set(['Новый документ', 'Новый проект']);
        await fixture.whenStable();
        for (const letter of 'новый п') {
            key(element('[role="menu"]'), letter);
        }
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(true);
        expect(fixture.componentInstance.selected()).toBe('');
        expect(document.activeElement).toBe(item('Новый проект'));
    });

    it('activates the highlighted item on Space after typeahead ends', async () => {
        const { fixture, menu } = await mountMenu();
        const clock = vi.spyOn(Date, 'now').mockReturnValue(1000);
        key(item('Аналитика'), 'б');
        clock.mockReturnValue(1600);
        key(item('Баланс'), ' ');
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(false);
        expect(fixture.componentInstance.selected()).toBe('Баланс');
    });

    it('scrolls its own panel to the keyboard-selected item', async () => {
        const { menu } = await mountMenu();
        const panel = element('[role="menu"]');
        const first = item('Аналитика');
        const last = item('Экспорт');
        panel.style.padding = '4px';
        vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 100, 180, 80));
        vi.spyOn(panel, 'clientHeight', 'get').mockReturnValue(80);
        vi.spyOn(last, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 260, 180, 28));

        key(first, 'End');
        expect(document.activeElement).toBe(last);
        expect(panel.scrollTop).toBe(112);

        vi.spyOn(first, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, -8, 180, 28));
        key(last, 'Home');
        expect(document.activeElement).toBe(first);
        expect(panel.scrollTop).toBe(0);
        expect(menu.isOpen()).toBe(true);
    });

    it('opens with an arrow key and focuses the first enabled item', async () => {
        const { menu } = await mountMenu();
        expect(menu.isOpen()).toBe(true);
        expect(document.activeElement).toBe(item('Аналитика'));
        expect(element('[role="menu"]').getAttribute('aria-labelledby')).toBe('menu-trigger');
        expect(element('#menu-trigger').getAttribute('type')).toBe('button');
    });

    it('follows reordered DOM nodes and skips hidden and disabled items', async () => {
        const { fixture, menu } = await mountMenu();
        fixture.componentInstance.labels.set(['Документы', 'Баланс', 'Аналитика']);
        await fixture.whenStable();
        key(item('Аналитика'), 'Home');
        expect(document.activeElement).toBe(item('Документы'));
        expect(
            menu.getNavigableItems().some((entry) => entry.element.textContent?.includes('Запрещённый')),
        ).toBe(false);
        expect(menu.getNavigableItems().some((entry) => entry.element.textContent?.includes('Скрытый'))).toBe(
            false,
        );
    });

    it('supports typeahead and preserves initial focus on reopen', async () => {
        const { fixture, menu } = await mountMenu();
        key(item('Аналитика'), 'д');
        expect(document.activeElement).toBe(item('Документы'));
        menu.closeMenu();
        menu.openMenu({ focus: 'last' });
        await fixture.whenStable();
        expect(document.activeElement).toBe(item('Экспорт'));
    });

    it('toggles checkboxes and radio buttons without closing by default', async () => {
        const { fixture, menu } = await mountMenu();
        item('Панель').click();
        item('Второй').click();
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(true);
        expect(fixture.componentInstance.checked()).toBe(true);
        expect(item('Панель').getAttribute('aria-checked')).toBe('true');
        expect(fixture.componentInstance.radio()).toBe('second');
        expect(item('Первый').getAttribute('aria-checked')).toBe('false');
    });

    it('closes on a toggle with closeOnClick and returns focus to the trigger', async () => {
        const { fixture, menu } = await mountMenu();
        fixture.componentInstance.closeOnClick.set(true);
        await fixture.whenStable();
        item('Панель').click();
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(false);
        expect(document.activeElement).toBe(element('#menu-trigger'));
        expect(element('[role="menu"]').getAttribute('data-state')).toBe('closed');
        expect(element('[role="menu"]').inert).toBe(true);
    });

    it('skips the action and keeps the menu open when selection is canceled', async () => {
        const { fixture, menu } = await mountMenu();
        item('Отменяемый').click();
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(true);
        expect(fixture.componentInstance.selected()).toBe('');
    });

    it('opens and closes a submenu with horizontal arrow keys', async () => {
        const { fixture, menu } = await mountMenu();
        key(item('Экспорт'), 'ArrowRight');
        await fixture.whenStable();
        expect(document.activeElement).toBe(item('JSON'));
        key(item('JSON'), 'ArrowLeft');
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(true);
        expect(document.activeElement).toBe(item('Экспорт'));
    });

    it('preserves Escape ownership when parent geometry changes', async () => {
        const { fixture, menu } = await mountMenu();
        key(item('Экспорт'), 'ArrowRight');
        await fixture.whenStable();
        fixture.componentInstance.offset.set(10);
        await fixture.whenStable();
        key(item('JSON'), 'Escape');
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(false);
        expect(document.activeElement).toBe(element('#menu-trigger'));
    });

    it('closes the entire tree after a child action without emitting twice', async () => {
        const { fixture, menu } = await mountMenu();
        key(item('Экспорт'), 'ArrowRight');
        await fixture.whenStable();
        key(item('JSON'), 'Enter');
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(false);
        expect(fixture.componentInstance.selected()).toBe('JSON');
    });

    it('moves the shared panel to a second trigger without duplicating DOM nodes', async () => {
        const { fixture, menu } = await mountMenu();
        element('#menu-other-trigger').click();
        await fixture.whenStable();
        expect(menu.getTriggerElement()).toBe(element('#menu-other-trigger'));
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
    });

    it('closes the portal when disabled externally and disconnects observers on destroy', async () => {
        const { fixture, menu } = await mountMenu();
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(false);
        fixture.destroy();
        expect(document.querySelector('.ui-anchored-overlay')).toBeNull();
        expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(true);
    });

    it('returns to the root trigger before tabbing out of a submenu', async () => {
        const { fixture, menu } = await mountMenu();
        key(item('Экспорт'), 'ArrowRight');
        await fixture.whenStable();
        key(item('JSON'), 'Tab');
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(false);
        expect(document.activeElement).toBe(element('#menu-trigger'));
    });

    it('keeps arrow navigation active in the parent panel while a submenu is open', async () => {
        const { fixture, menu } = await mountMenu();
        key(item('Экспорт'), 'ArrowRight');
        await fixture.whenStable();
        item('Экспорт').focus();
        key(item('Экспорт'), 'ArrowDown');
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(true);
        expect(document.activeElement).toBe(item('Аналитика'));
        expect(menu.getNavigableItems().some((entry) => entry.element === document.activeElement)).toBe(true);
    });

    it('starts typeahead at the first match when nothing is highlighted', async () => {
        const { fixture, menu } = await mountMenu();
        fixture.componentInstance.labels.set(['Альфа', 'Аналитика', 'Баланс']);
        await fixture.whenStable();
        menu.setHighlightedItem(null);
        key(element('[role="menu"]'), 'а');
        expect(document.activeElement).toBe(item('Альфа'));
    });

    it('keeps the menu closed when the root is reenabled', async () => {
        const { fixture, menu } = await mountMenu();
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        expect(menu.isOpen()).toBe(false);
    });

    it('lets the next press pass through a closing modal backdrop', async () => {
        const fixture = TestBed.createComponent(MenuHost);
        fixture.componentInstance.modal.set(true);
        await fixture.whenStable();
        key(element('#menu-trigger'), 'ArrowDown');
        await fixture.whenStable();
        key(item('Аналитика'), 'Escape');
        await fixture.whenStable();
        expect(element('.cdk-overlay-backdrop').style.pointerEvents).toBe('none');
    });
});
