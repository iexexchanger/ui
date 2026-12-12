import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective } from '@ui/components/popover';
import { UiToasterComponent, UiToastService } from '@ui/components/toast';

/**
 * Keep a CDK Popover open as the keyboard moves focus to a global notification. This models a form
 * popup that remains open above a Drawer.
 */
@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective, UiToasterComponent],
    template: `
        <ui-toaster />
        <ui-popover defaultOpen [closeOnInteractOutside]="false">
            <button uiPopoverTrigger>Параметры</button>
            <ui-popover-content [autoFocus]="false"><input aria-label="Параметр формы" /></ui-popover-content>
        </ui-popover>
    `,
})
class ToastOverlayKeyboardHost {}

/**
 * Find the notification that should receive keyboard input independently of the CDK popup.
 *
 * @returns The card's focusable element.
 * @throws If Angular has not yet created the notification queue.
 */
function toastCard(): HTMLElement {
    const card = document.querySelector<HTMLElement>('[data-ui-toast-item]');
    if (!card) {
        throw new Error('Missing notification card.');
    }
    return card;
}

afterEach(() => TestBed.resetTestingModule());

describe('Toaster keyboard priority over an open CDK popup', () => {
    it('dismisses the notification on Escape and leaves the form popup open', async () => {
        const fixture = TestBed.createComponent(ToastOverlayKeyboardHost);
        await fixture.whenStable();
        const popover = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
        const service = TestBed.inject(UiToastService);
        const id = service.show('Операция завершена', { duration: Infinity });
        await fixture.whenStable();
        toastCard().focus();
        await fixture.whenStable();

        toastCard().dispatchEvent(new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        }));
        await fixture.whenStable();

        expect(service.toasts().some((toast) => toast.id === id)).toBe(false);
        expect(popover.isOpen()).toBe(true);
    });
});
