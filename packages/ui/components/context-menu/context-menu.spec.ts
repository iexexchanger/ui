import { Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { UiContextMenuComponent, UiContextMenuTriggerDirective } from '@ui/components/context-menu';
import {
    UiDropdownMenuItemComponent,
    UiDropdownMenuSubComponent,
    UiDropdownMenuSubContentComponent,
    UiDropdownMenuSubTriggerComponent,
} from '@ui/components/dropdown-menu';

/**
 * Share one panel across two regions, the first containing a native field. The format submenu may
 * disappear or become disabled while its child portal is active, as when document permissions
 * change.
 */
@Component({
    imports: [
        UiContextMenuComponent,
        UiContextMenuTriggerDirective,
        UiDropdownMenuItemComponent,
        UiDropdownMenuSubComponent,
        UiDropdownMenuSubContentComponent,
        UiDropdownMenuSubTriggerComponent,
    ],
    template: `
        <ui-context-menu [(open)]="open" [disabled]="disabled()" [modal]="false">
            <div uiContextMenuTrigger id="source" aria-label="Источник">
                Документ <input aria-label="Поле" />
            </div>
            @if (showOther()) {
                <button uiContextMenuTrigger id="other" type="button">Другой</button>
            }
            <ui-dropdown-menu-item disabled>Недоступно</ui-dropdown-menu-item>
            <ui-dropdown-menu-item (selected)="selected.set(true)">Копировать</ui-dropdown-menu-item>
            @if (showFormat()) {
                <ui-dropdown-menu-sub>
                    <ui-dropdown-menu-sub-trigger [disabled]="formatDisabled()">
                        Формат
                    </ui-dropdown-menu-sub-trigger>
                    <ui-dropdown-menu-sub-content>
                        <ui-dropdown-menu-item>Текст</ui-dropdown-menu-item>
                    </ui-dropdown-menu-sub-content>
                </ui-dropdown-menu-sub>
            }
        </ui-context-menu>
    `,
})
class ContextMenuHost {
    readonly showOther = signal(true);
    readonly showFormat = signal(true);
    readonly formatDisabled = signal(false);
    readonly open = signal<boolean | null>(false);
    readonly disabled = signal(false);
    readonly selected = signal(false);
}

/**
 * Find a required node in the document or a portal.
 */
function contextNode(selector: string): HTMLElement {
    const element = document.querySelector<HTMLElement>(selector);
    if (!element) throw new Error('No context menu element matches ' + selector);
    return element;
}

/**
 * Dispatch a keyboard event and keep it available for cancellation checks.
 */
function key(target: HTMLElement, name: string, shift = false): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: name, shiftKey: shift });
    target.dispatchEvent(event);
    return event;
}

/**
 * Request a context menu at the pointer, including inside an editor or a disabled menu.
 */
function contextClick(target: HTMLElement): MouseEvent {
    const event = new MouseEvent('contextmenu', {
        bubbles: true, cancelable: true, button: 2, clientX: 46, clientY: 82,
    });
    target.dispatchEvent(event);
    return event;
}

/**
 * Open the format submenu with the keyboard and verify that focus crosses between portals before
 * permissions change.
 *
 * @param fixture Host with two triggers and a configurable command list.
 * @returns The first enabled parent item available for focus restoration.
 */
async function openFormatSubmenu(fixture: ComponentFixture<ContextMenuHost>): Promise<HTMLElement> {
    await fixture.whenStable();
    key(contextNode('#source'), 'ContextMenu');
    await fixture.whenStable();
    const copy = contextNode('[role="menuitem"]:focus');
    expect(copy.textContent?.trim()).toBe('Копировать');
    key(copy, 'ArrowDown');
    await fixture.whenStable();
    key(contextNode('[role="menuitem"]:focus'), 'ArrowRight');
    await fixture.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Текст');
    return copy;
}

describe('Context menu', () => {
    it('leaves primary clicks to the app, opens at the pointer, and releases the portal', async () => {
        const fixture = TestBed.createComponent(ContextMenuHost);
        await fixture.whenStable();
        const target = contextNode('#source');
        target.click();
        await fixture.whenStable();
        expect(document.querySelector('[role="menu"]')).toBeNull();
        const event = contextClick(target);
        await fixture.whenStable();
        expect(event.defaultPrevented).toBe(true);
        expect(target.tabIndex).toBe(0);
        expect(fixture.componentInstance.open()).toBe(true);
        const menu = contextNode('[role="menu"]');
        expect(menu.getAttribute('aria-labelledby')).toBe(target.id);
        expect(target.getAttribute('aria-controls')).toBe(menu.id);
        expect(contextNode('#other').getAttribute('aria-expanded')).toBe('false');
        const point = contextNode('[data-slot="context-menu-point"]');
        expect(point.style.left).toBe('46px');
        expect(point.style.top).toBe('82px');
        fixture.destroy();
        expect(menu.isConnected).toBe(false);
    });

    it.each([['F10', true], ['ContextMenu', false]] as const)(
        'opens with %s and returns focus to the active trigger',
        async (name, shift) => {
            const fixture = TestBed.createComponent(ContextMenuHost);
            await fixture.whenStable();
            const trigger = contextNode('#other');
            trigger.focus();
            const event = key(trigger, name, shift);
            await fixture.whenStable();
            expect(event.defaultPrevented).toBe(true);
            expect(document.activeElement?.textContent?.trim()).toBe('Копировать');
            expect(contextNode('[role="menu"]').getAttribute('aria-labelledby')).toBe('other');
            key(contextNode('[role="menuitem"]:focus'), 'Escape');
            await fixture.whenStable();
            expect(fixture.componentInstance.open()).toBe(false);
            expect(document.activeElement).toBe(trigger);
            expect(trigger.getAttribute('aria-expanded')).toBe('false');
        },
    );

    it('preserves native field menus, system F10 handling, and disabled regions', async () => {
        const fixture = TestBed.createComponent(ContextMenuHost);
        await fixture.whenStable();
        const field = contextNode('input');
        const trigger = contextNode('#source');
        expect(contextClick(field).defaultPrevented).toBe(false);
        expect(key(field, 'F10', true).defaultPrevented).toBe(false);
        expect(key(trigger, 'F10').defaultPrevented).toBe(false);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(contextClick(trigger).defaultPrevented).toBe(false);
        await fixture.whenStable();
        expect(document.querySelector('[role="menu"]')).toBeNull();
    });

    it('delegates selection and submenus to the shared engine, including child overlay cleanup', async () => {
        const fixture = TestBed.createComponent(ContextMenuHost);
        await fixture.whenStable();
        const trigger = contextNode('#source');
        key(trigger, 'ContextMenu');
        await fixture.whenStable();
        key(contextNode('[role="menuitem"]:focus'), 'ArrowDown');
        await fixture.whenStable();
        key(contextNode('[role="menuitem"]:focus'), 'ArrowRight');
        await fixture.whenStable();
        expect(document.querySelectorAll('[role="menu"][data-state="open"]')).toHaveLength(2);
        expect(document.activeElement?.textContent?.trim()).toBe('Текст');
        key(contextNode('[role="menuitem"]:focus'), 'ArrowLeft');
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        key(contextNode('[role="menuitem"]:focus'), 'Home');
        await fixture.whenStable();
        key(contextNode('[role="menuitem"]:focus'), 'Enter');
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe(true);
        expect(fixture.componentInstance.open()).toBe(false);
        expect(document.activeElement).toBe(trigger);
    });

    /**
     * When format access is revoked, focus should stay in the parent menu so it can handle
     * subsequent keys. Focus must leave the closed portal without falling back to the document.
     */
    it.each(['disable', 'remove'] as const)(
        'returns focus to the menu after %s affects the open format submenu',
        async (action) => {
            const fixture = TestBed.createComponent(ContextMenuHost);
            const copy = await openFormatSubmenu(fixture);
            const trigger = contextNode('#source');
            if (action === 'disable') {
                fixture.componentInstance.formatDisabled.set(true);
            } else {
                fixture.componentInstance.showFormat.set(false);
            }
            await fixture.whenStable();
            expect(document.querySelectorAll('[role="menu"][data-state="open"]')).toHaveLength(1);
            expect(document.activeElement === copy).toBe(true);
            key(copy, 'Escape');
            await fixture.whenStable();
            expect(document.activeElement).toBe(trigger);
        },
    );

    /**
     * Leaving the child portal explicitly prevents the menu from restoring focus even if the
     * submenu later disappears.
     */
    it.each(['blur', 'external'] as const)(
        'leaves focus alone after exiting the submenu via %s',
        async (action) => {
            const fixture = TestBed.createComponent(ContextMenuHost);
            await openFormatSubmenu(fixture);
            const destination = action === 'external' ? contextNode('#source input') : document.body;
            if (action === 'external') {
                destination.focus();
            } else {
                contextNode('[role="menuitem"]:focus').blur();
            }
            await fixture.whenStable();
            expect(document.activeElement === destination).toBe(true);
            fixture.componentInstance.showFormat.set(false);
            await fixture.whenStable();
            expect(document.activeElement === destination).toBe(true);
        },
    );
});

/**
 * App data updates may change both the menu items and the source region's name while the context
 * menu is open.
 */
@Component({
    imports: [UiContextMenuComponent, UiContextMenuTriggerDirective, UiDropdownMenuItemComponent],
    template: `
        <ui-context-menu [modal]="false">
            <div uiContextMenuTrigger [id]="id()" aria-label="Документ">
                <button type="button" disabled>Удалённый документ</button>
                <div contenteditable="true"><span>Редактируется</span></div>
            </div>
            @if (visible()) {
                <ui-dropdown-menu-item [disabled]="disabled()">Редактировать</ui-dropdown-menu-item>
            }
            <ui-dropdown-menu-item>Читать</ui-dropdown-menu-item>
        </ui-context-menu>
    `,
})
class DynamicContextHost {
    readonly id = signal('document');
    readonly visible = signal(true);
    readonly disabled = signal(false);
}

/**
 * A native context menu on a disabled nested button must not trigger parent actions.
 */
it('ignores disabled descendants and editable text', async () => {
    const fixture = TestBed.createComponent(DynamicContextHost);
    await fixture.whenStable();
    expect(contextClick(contextNode('#document button')).defaultPrevented).toBe(false);
    expect(contextClick(contextNode('#document span')).defaultPrevented).toBe(false);
    await fixture.whenStable();
    expect(document.querySelector('[role="menu"]')).toBeNull();
});

/**
 * The portal retains the source element even after its ID changes.
 */
it('updates aria-labelledby on the open panel when the region ID changes', async () => {
    const fixture = TestBed.createComponent(DynamicContextHost);
    await fixture.whenStable();
    key(contextNode('#document'), 'ContextMenu');
    await fixture.whenStable();
    const panel = contextNode('[role="menu"]');
    fixture.componentInstance.id.set('renamed');
    await fixture.whenStable();
    expect(panel.getAttribute('aria-labelledby')).toBe(contextNode('#renamed').id);
});

/**
 * An enabled item must continue to handle keys after a neighboring command changes.
 */
it.each(['disable', 'remove'] as const)('keeps focus in the menu after %s affects the selected command', async (action) => {
    const fixture = TestBed.createComponent(DynamicContextHost);
    await fixture.whenStable();
    const target = contextNode('#document');
    key(target, 'ContextMenu');
    await fixture.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Редактировать');
    if (action === 'disable') {
        fixture.componentInstance.disabled.set(true);
    } else {
        fixture.componentInstance.visible.set(false);
    }
    await fixture.whenStable();
    expect(document.activeElement?.textContent?.trim()).toBe('Читать');
    key(contextNode('[role="menuitem"]:focus'), 'Escape');
    await fixture.whenStable();
    expect(document.activeElement).toBe(target);
});

/**
 * Some environments report code 229 during composition without setting isComposing. The shortcut
 * must leave the system input method unobstructed.
 */
it('ignores IME keystrokes with code 229', async () => {
    const fixture = TestBed.createComponent(ContextMenuHost);
    await fixture.whenStable();
    const event = new KeyboardEvent('keydown', {
        key: 'F10', shiftKey: true, keyCode: 229, bubbles: true, cancelable: true,
    });
    contextNode('#source').dispatchEvent(event);
    await fixture.whenStable();
    expect(event.defaultPrevented).toBe(false);
    expect(fixture.componentInstance.open()).toBe(false);
});

/**
 * Removing the second source should close the active portal. Reopening should link the menu to the
 * remaining region.
 */
it('unregisters a removed region and opens the menu from the remaining one', async () => {
    const fixture = TestBed.createComponent(ContextMenuHost);
    await fixture.whenStable();
    key(contextNode('#other'), 'ContextMenu');
    await fixture.whenStable();
    fixture.componentInstance.showOther.set(false);
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(false);
    expect(document.querySelector('[role="menu"][data-state="open"]')).toBeNull();
    const source = contextNode('#source');
    key(source, 'ContextMenu');
    await fixture.whenStable();
    expect(contextNode('[role="menu"][data-state="open"]').getAttribute('aria-labelledby')).toBe(source.id);
    key(contextNode('[role="menuitem"]:focus'), 'Escape');
    await fixture.whenStable();
    expect(document.activeElement).toBe(source);
});

/**
 * A programmatic blur differs from losing a command. Disabling an item after focus explicitly left
 * it must not focus the next command.
 */
it('leaves focus alone after an explicit command blur', async () => {
    const fixture = TestBed.createComponent(DynamicContextHost);
    await fixture.whenStable();
    key(contextNode('#document'), 'ContextMenu');
    await fixture.whenStable();
    contextNode('[role="menuitem"]:focus').blur();
    await fixture.whenStable();
    expect(document.activeElement).toBe(document.body);
    fixture.componentInstance.disabled.set(true);
    await fixture.whenStable();
    expect(document.activeElement).toBe(document.body);
});

/**
 * Simulate touch without a browser contextmenu event. Use CSS pixels just as a right-click would.
 *
 * @param target Gesture origin or element under the current pointer.
 * @param type Touch phase event.
 * @param x Horizontal coordinate for testing movement tolerance.
 * @param pointerId A second pointer ID to simulate a pinch gesture.
 * @returns The dispatched event for checking native scrolling.
 */
function touch(target: HTMLElement, type: string, x = 52, pointerId = 1): PointerEvent {
    const event = new PointerEvent(type, {
        pointerId,
        pointerType: 'touch',
        isPrimary: pointerId === 1,
        button: 0,
        bubbles: true,
        cancelable: true,
        clientX: x,
        clientY: 83,
    });
    target.dispatchEvent(event);
    return event;
}

describe('Context menu touch interaction', () => {
    beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
    afterEach(() => vi.useRealTimers());

    /**
     * Allow slight finger movement. The trailing click must neither trigger the button's regular
     * action nor move the open menu.
     */
    it('opens on long press and suppresses only the synthetic click from that gesture', async () => {
        const fixture = TestBed.createComponent(ContextMenuHost);
        await fixture.whenStable();
        const source = contextNode('#other');
        const click = vi.fn();
        source.addEventListener('click', click);
        expect(touch(source, 'pointerdown').defaultPrevented).toBe(false);
        touch(source, 'pointermove', 55);
        vi.advanceTimersByTime(300);
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        vi.advanceTimersByTime(300);
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        expect(document.activeElement?.textContent?.trim()).toBe('Копировать');
        const point = contextNode('[data-slot="context-menu-point"]');
        expect(point.style.left).toBe('52px');
        expect(point.style.top).toBe('83px');
        touch(source, 'pointerup');
        source.dispatchEvent(new MouseEvent('click', { detail: 1, bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(click).not.toHaveBeenCalled();
        key(contextNode('[role="menuitem"]:focus'), 'Escape');
        await fixture.whenStable();
        expect(document.activeElement).toBe(source);
        source.click();
        expect(click).toHaveBeenCalledTimes(1);
    });

    /**
     * During scrolling or zooming, the browser may signal cancellation through the document after
     * the event target has left the trigger.
     */
    it.each(['pointerup', 'pointercancel', 'pointermove', 'second', 'scroll', 'blur', 'disabled', 'input'] as const)(
        'stays closed when %s interrupts the long press',
        async (reason) => {
            const fixture = TestBed.createComponent(ContextMenuHost);
            await fixture.whenStable();
            const source = contextNode(reason === 'input' ? '#source input' : '#source');
            touch(source, 'pointerdown');
            if (reason === 'second') touch(document.body, 'pointerdown', 22, 2);
            else if (reason === 'scroll') document.dispatchEvent(new Event('scroll'));
            else if (reason === 'blur') window.dispatchEvent(new Event('blur'));
            else if (reason === 'disabled') source.setAttribute('aria-disabled', 'true');
            else if (reason !== 'input') touch(document.body, reason, 65);
            vi.advanceTimersByTime(900);
            await fixture.whenStable();
            expect(fixture.componentInstance.open()).toBe(false);
            expect(document.querySelector('[role="menu"]')).toBeNull();
        },
    );

    /**
     * The native contextmenu event on mobile may beat the timer. Reopening must preserve the user's
     * current selection.
     */
    it('avoids reclaiming focus after a native contextmenu event', async () => {
        const fixture = TestBed.createComponent(ContextMenuHost);
        await fixture.whenStable();
        const source = contextNode('#source');
        touch(source, 'pointerdown');
        contextClick(source);
        await fixture.whenStable();
        key(contextNode('[role="menuitem"]:focus'), 'ArrowDown');
        vi.advanceTimersByTime(900);
        await fixture.whenStable();
        expect(document.activeElement?.textContent?.trim()).toBe('Формат');
    });

    /**
     * A removed region must not activate the remaining trigger for a shared panel.
     */
    it('cancels a pending open when the region is removed', async () => {
        const fixture = TestBed.createComponent(ContextMenuHost);
        await fixture.whenStable();
        touch(contextNode('#other'), 'pointerdown');
        fixture.componentInstance.showOther.set(false);
        await fixture.whenStable();
        vi.advanceTimersByTime(900);
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
    });
});

/**
 * The region's language may differ from its container's. Pointer and keyboard activation should use
 * the same panel direction.
 */
it('inherits the trigger\'s local RTL direction when opening at pointer coordinates', async () => {
    const fixture = TestBed.createComponent(ContextMenuHost);
    await fixture.whenStable();
    const source = contextNode('#source');
    source.setAttribute('dir', 'rtl');
    contextClick(source);
    await fixture.whenStable();
    expect(contextNode('[role="menu"]').getAttribute('dir')).toBe('rtl');
});

/**
 * Confirming an IME character must not run the current command, even when the browser reports only
 * legacy key code 229.
 */
it('ignores composition confirmation while the menu is open', async () => {
    const fixture = TestBed.createComponent(ContextMenuHost);
    await fixture.whenStable();
    key(contextNode('#source'), 'ContextMenu');
    await fixture.whenStable();
    const composing = new KeyboardEvent('keydown', {
        key: 'Enter', keyCode: 229, cancelable: true, bubbles: true,
    });
    contextNode('[role="menuitem"]:focus').dispatchEvent(composing);
    await fixture.whenStable();
    expect(composing.defaultPrevented).toBe(false);
    expect(fixture.componentInstance.selected()).toBe(false);
    expect(fixture.componentInstance.open()).toBe(true);
});

/**
 * Firefox and WebKit fire contextmenu before button release. The portal may appear under the
 * pointer, causing the final auxclick to bubble from body. A new press outside should still close
 * the menu.
 */
it('distinguishes right-button release from a new request outside the menu', async () => {
    const fixture = TestBed.createComponent(ContextMenuHost);
    await fixture.whenStable();
    contextClick(contextNode('#source'));
    await fixture.whenStable();
    document.body.dispatchEvent(new MouseEvent('auxclick', {
        bubbles: true, button: 2, clientX: 46, clientY: 82,
    }));
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(true);
    contextClick(document.body);
    await fixture.whenStable();
    expect(fixture.componentInstance.open()).toBe(false);
});

/**
 * Changing the active region's language should update the open portal at its anchor coordinates and
 * preserve the selected command.
 */
it('tracks the trigger\'s direction when the language changes while the menu is open', async () => {
    const fixture = TestBed.createComponent(ContextMenuHost);
    await fixture.whenStable();
    const source = contextNode('#source');
    contextClick(source);
    await fixture.whenStable();
    const menu = contextNode('[role="menu"]');
    const focused = document.activeElement;
    source.setAttribute('dir', 'rtl');
    await fixture.whenStable();
    await vi.waitFor(() => expect(menu.getAttribute('dir')).toBe('rtl'));
    expect(document.activeElement).toBe(focused);
});
