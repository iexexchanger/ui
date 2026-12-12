import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiDrawerComponent, UiDrawerContentComponent } from '@ui/components/drawer';
import { UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective } from '@ui/components/popover';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';
import type { UiToastActionContext } from '@ui/components/toast';

/**
 * Render a modal drawer alongside app-wide notifications. A background button verifies that keeping
 * the toaster accessible still isolates the rest of the page.
 */
@Component({
    imports: [
        UiDrawerComponent, UiDrawerContentComponent, UiToasterComponent,
        UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective,
    ],
    template: `
        <button data-test="background">Фоновое действие</button>
        <ui-toaster />
        <ui-drawer [open]="opened()">
            <ui-drawer-content [initialFocus]="customFocus() ? drawerInput : undefined">
                <input #drawerInput aria-label="Текст панели" />
                <ui-popover>
                    <button data-test="filters" uiPopoverTrigger>Фильтры</button>
                    <ui-popover-content [autoFocus]="false">
                        <button data-test="filter-action">Включить фильтр</button>
                    </ui-popover-content>
                </ui-popover>
                <ui-drawer [open]="nestedOpened()">
                    <ui-drawer-content><button>Действие вложенной панели</button></ui-drawer-content>
                </ui-drawer>
            </ui-drawer-content>
        </ui-drawer>
    `,
})
class DrawerAccessibilityHost {
    readonly opened = signal(false);
    readonly customFocus = signal(false);
    readonly nestedOpened = signal(false);
}

/**
 * Find a required element with its specific DOM type. Report missing markup before checking
 * behavior.
 *
 * @param root Search root in the current document or portal.
 * @param selector Selector for the expected element.
 * @returns The matching element of the requested type.
 */
function requiredElement<T extends HTMLElement>(root: ParentNode, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) {
        throw new Error(`No Drawer element matches ${selector}.`);
    }
    return element;
}

/**
 * Check isolation across the entire ancestor chain. A live region remains hidden if only its portal
 * wrapper has inert or aria-hidden.
 *
 * @param element Notification or page element.
 * @returns True if assistive technologies cannot access the element's subtree.
 */
function isIsolated(element: HTMLElement): boolean {
    for (let current: HTMLElement | null = element; current; current = current.parentElement) {
        if (current.inert || current.getAttribute('aria-hidden') === 'true') {
            return true;
        }
    }
    return false;
}

/**
 * Open the drawer through its public binding and advance the first two transition frames. Wait for
 * Angular through zoneless whenStable without forcing detectChanges.
 *
 * @param fixture Host fixture with the Drawer and Toaster components.
 */
async function openDrawer(fixture: ComponentFixture<DrawerAccessibilityHost>): Promise<void> {
    fixture.componentInstance.opened.set(true);
    await fixture.whenStable();
    vi.advanceTimersToNextFrame();
    vi.advanceTimersToNextFrame();
    await fixture.whenStable();
}

describe('Drawer notifications and IME input', () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] });
    });
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.useRealTimers();
    });

    it.each([false, true])('applies the initial target if focus stays put with customFocus=%s', async (customFocus) => {
        const fixture = TestBed.createComponent(DrawerAccessibilityHost);
        fixture.componentInstance.customFocus.set(customFocus);
        await fixture.whenStable();
        await openDrawer(fixture);
        const expected = requiredElement(document, customFocus ? '.ui-drawer-popup input' : '.ui-drawer-popup');
        expect(document.activeElement).toBe(expected);
    });

    it.each(['filters', 'filter-action'])(
        'keeps focus on %s when chosen between mount and the initial focus frame',
        async (target) => {
            const fixture = TestBed.createComponent(DrawerAccessibilityHost);
            await fixture.whenStable();
            fixture.componentInstance.opened.set(true);
            await fixture.whenStable();
            vi.advanceTimersToNextFrame();
            const popup = requiredElement(document, '.ui-drawer-popup');
            expect(popup.hasAttribute('data-starting-style')).toBe(true);
            if (target === 'filter-action') {
                requiredElement(document, '[data-test="filters"]').click();
                await fixture.whenStable();
            }
            const button = requiredElement(document, `[data-test="${target}"]`);
            if (target === 'filter-action') expect(popup.contains(button)).toBe(false);
            button.focus();
            await fixture.whenStable();
            expect(document.activeElement).toBe(button);

            vi.advanceTimersToNextFrame();
            await fixture.whenStable();
            expect(popup.hasAttribute('data-starting-style')).toBe(false);
            expect(document.activeElement).toBe(button);
        },
    );

    it.each([
        { name: 'isComposing', isComposing: true, keyCode: 0 },
        { name: 'legacy keyCode 229', isComposing: false, keyCode: 229 },
    ])('keeps the panel open on Escape during $name', async (composition) => {
        const fixture = TestBed.createComponent(DrawerAccessibilityHost);
        await fixture.whenStable();
        await openDrawer(fixture);
        const drawer = fixture.debugElement.query(By.directive(UiDrawerComponent)).injector.get(UiDrawerComponent);
        const input = requiredElement<HTMLInputElement>(document, '.ui-drawer-popup input');
        const escape = new KeyboardEvent('keydown', {
            key: 'Escape',
            isComposing: composition.isComposing,
            keyCode: composition.keyCode,
            bubbles: true,
            cancelable: true,
        });

        input.dispatchEvent(escape);
        await fixture.whenStable();

        expect(drawer.isOpen()).toBe(true);
        expect(escape.defaultPrevented).toBe(false);

        input.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        }));
        await fixture.whenStable();
        expect(drawer.isOpen()).toBe(false);
    });

    it('keeps toaster announcements accessible while isolating the rest of the page', async () => {
        const fixture = TestBed.createComponent(DrawerAccessibilityHost);
        await fixture.whenStable();
        await openDrawer(fixture);
        const service = TestBed.inject(UiToastService);

        service.show('Операция завершена', { duration: Infinity });
        await fixture.whenStable();

        const toast = requiredElement(document, '[data-ui-toast-item]');
        expect(toast.getAttribute('role')).toBe('status');
        expect(isIsolated(toast)).toBe(false);
        const background = requiredElement<HTMLElement>(fixture.nativeElement as HTMLElement, '[data-test="background"]');
        expect(isIsolated(background)).toBe(true);
    });

    it('allows notification keyboard interaction and actions without dismissing the modal panel', async () => {
        const fixture = TestBed.createComponent(DrawerAccessibilityHost);
        await fixture.whenStable();
        await openDrawer(fixture);
        const drawer = fixture.debugElement.query(By.directive(UiDrawerComponent)).injector.get(UiDrawerComponent);
        const onClick = vi.fn<(context: UiToastActionContext, event: MouseEvent) => void>();
        TestBed.inject(UiToastService).show('Операция завершена', {
            duration: Infinity,
            action: { label: 'Повторить', onClick },
        });
        await fixture.whenStable();
        const input = requiredElement<HTMLInputElement>(document, '.ui-drawer-popup input');
        input.focus();

        input.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'F6',
            bubbles: true,
            cancelable: true,
        }));
        await fixture.whenStable();

        const toast = requiredElement(document, '[data-ui-toast-item]');
        expect(toast.contains(document.activeElement)).toBe(true);
        toast.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'F6',
            bubbles: true,
            cancelable: true,
        }));
        await fixture.whenStable();
        expect(document.activeElement).toBe(input);
        input.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'F6',
            bubbles: true,
            cancelable: true,
        }));
        await fixture.whenStable();
        expect(toast.contains(document.activeElement)).toBe(true);
        const action = requiredElement<HTMLButtonElement>(toast, '[data-ui-toast-action]');
        action.focus();
        await fixture.whenStable();
        expect(document.activeElement).toBe(action);
        const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
        action.dispatchEvent(tab);
        expect(tab.defaultPrevented).toBe(false);
        action.dispatchEvent(new MouseEvent('pointerdown', { button: 0, bubbles: true, cancelable: true }));
        action.click();
        await fixture.whenStable();

        expect(onClick).toHaveBeenCalledOnce();
        expect(drawer.isOpen()).toBe(true);
    });

    it('handles Escape inside a notification independently of Drawer', async () => {
        const fixture = TestBed.createComponent(DrawerAccessibilityHost);
        await fixture.whenStable();
        await openDrawer(fixture);
        const drawer = fixture.debugElement.query(By.directive(UiDrawerComponent)).injector.get(UiDrawerComponent);
        const service = TestBed.inject(UiToastService);
        const id = service.show('Операция завершена', { duration: Infinity });
        await fixture.whenStable();
        const toast = requiredElement(document, '[data-ui-toast-item]');
        toast.focus();
        await fixture.whenStable();

        toast.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        }));
        await fixture.whenStable();

        expect(service.toasts().some((item) => item.id === id)).toBe(false);
        expect(drawer.isOpen()).toBe(true);
    });

    it('keeps notification Escape events from reaching either the top or parent panel', async () => {
        const fixture = TestBed.createComponent(DrawerAccessibilityHost);
        await fixture.whenStable();
        await openDrawer(fixture);
        fixture.componentInstance.nestedOpened.set(true);
        await fixture.whenStable();
        vi.advanceTimersToNextFrame();
        vi.advanceTimersToNextFrame();
        await fixture.whenStable();
        const drawers = fixture.debugElement.queryAll(By.directive(UiDrawerComponent))
            .map((element) => element.injector.get(UiDrawerComponent));
        const service = TestBed.inject(UiToastService);
        const id = service.show('Результат вложенного действия', { duration: Infinity });
        await fixture.whenStable();
        const toast = requiredElement(document, '[data-ui-toast-item]');
        toast.focus();
        await fixture.whenStable();
        expect(document.activeElement).toBe(toast);

        toast.dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        }));
        await fixture.whenStable();

        expect(service.toasts().some((item) => item.id === id)).toBe(false);
        expect(drawers).toHaveLength(2);
        expect(drawers.every((drawer) => drawer.isOpen())).toBe(true);
    });

    it('still closes on a regular backdrop click', async () => {
        const fixture = TestBed.createComponent(DrawerAccessibilityHost);
        await fixture.whenStable();
        await openDrawer(fixture);
        const drawer = fixture.debugElement.query(By.directive(UiDrawerComponent)).injector.get(UiDrawerComponent);
        const background = requiredElement<HTMLElement>(fixture.nativeElement as HTMLElement, '[data-test="background"]');

        background.dispatchEvent(new MouseEvent('pointerdown', {
            button: 0,
            bubbles: true,
            cancelable: true,
        }));
        await fixture.whenStable();

        expect(drawer.isOpen()).toBe(false);
    });
});
