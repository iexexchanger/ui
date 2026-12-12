import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiDialogComponent, UiDialogContentComponent, UiDialogTitleComponent, UiDialogTriggerDirective } from '@ui/components/dialog';

@Component({
    imports: [UiDialogComponent, UiDialogContentComponent, UiDialogTitleComponent, UiDialogTriggerDirective],
    template: `
        <div style="transform: translateX(0); contain: paint; overflow: hidden">
            <ui-dialog [(open)]="open">
                <button uiDialogTrigger data-dialog-trigger>Открыть</button>
                <ui-dialog-content [closeOnOutsideClick]="outside()">
                    <ui-dialog-title>Настройки</ui-dialog-title>
                    <input data-dialog-editor (keydown)="cancelEscape($event)" />
                    <button data-dialog-action>Сохранить</button>
                </ui-dialog-content>
            </ui-dialog>
        </div>
    `,
})
class DialogLifecycleHost {
    readonly open = signal(true);
    readonly cancel = signal(false);
    readonly outside = signal(true);

    cancelEscape(event: KeyboardEvent): void {
        if (this.cancel() && event.key === 'Escape') {
            event.preventDefault();
        }
    }
}

function element<T extends HTMLElement>(selector: string): T {
    const found = document.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
}

describe('Dialog portal lifecycle', () => {
    afterEach(() => vi.restoreAllMocks());

    /**
     * Lazy content can read portal state through the end of the exit animation, including when the
     * dialog reopens mid-animation.
     */
    it('exposes mounted as read-only and keeps it set until the portal is removed', async () => {
        const fixture = TestBed.createComponent(DialogLifecycleHost);
        await fixture.whenStable();
        const content = fixture.debugElement.query(By.directive(UiDialogContentComponent))
            .injector.get(UiDialogContentComponent);
        expect(typeof content.mounted).toBe('function');
        expect('set' in content.mounted).toBe(false);
        expect(content.mounted()).toBe(true);

        fixture.componentInstance.open.set(false);
        await fixture.whenStable();
        expect(content.mounted()).toBe(true);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        expect(content.mounted()).toBe(true);
        fixture.componentInstance.open.set(false);
        await fixture.whenStable();
        await vi.waitFor(() => expect(content.mounted()).toBe(false));
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('moves modal content outside transformed or contained ancestors and removes the portal with its owner', async () => {
        const fixture = TestBed.createComponent(DialogLifecycleHost);
        await fixture.whenStable();
        const panel = element<HTMLElement>('[role="dialog"]');
        expect(fixture.nativeElement.contains(panel)).toBe(false);
        expect(panel.closest('.cdk-overlay-container')).not.toBeNull();
        const dialog = fixture.debugElement.query(By.directive(UiDialogComponent)).injector.get(UiDialogComponent);
        expect(dialog.contains(element('[data-dialog-action]'))).toBe(true);
        fixture.destroy();
        expect(document.querySelector('[role="dialog"]')).toBeNull();
    });

    it('ignores canceled Escape events and Escape during IME composition', async () => {
        const fixture = TestBed.createComponent(DialogLifecycleHost);
        fixture.componentInstance.cancel.set(true);
        await fixture.whenStable();
        const editor = element<HTMLInputElement>('[data-dialog-editor]');
        editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.open()).toBe(true);
        fixture.componentInstance.cancel.set(false);
        editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.open()).toBe(true);
        editor.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.open()).toBe(false);
        await fixture.whenStable();
        expect(element<HTMLElement>('[role="dialog"]').hasAttribute('inert')).toBe(true);
    });

    it('disables and reenables outside dismissal without reopening', async () => {
        const fixture = TestBed.createComponent(DialogLifecycleHost);
        await fixture.whenStable();
        fixture.componentInstance.outside.set(false);
        await fixture.whenStable();
        document.body.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.open()).toBe(true);
        fixture.componentInstance.outside.set(true);
        await fixture.whenStable();
        document.body.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('enables outside dismissal after opening with closeOnOutsideClick=false', async () => {
        const fixture = TestBed.createComponent(DialogLifecycleHost);
        fixture.componentInstance.outside.set(false);
        await fixture.whenStable();
        document.body.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.open()).toBe(true);
        fixture.componentInstance.outside.set(true);
        await fixture.whenStable();
        document.body.dispatchEvent(new PointerEvent('pointerdown', { button: 0, bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('ignores a scheduled opening frame after the dialog closes', () => {
        const frames = new Map<number, FrameRequestCallback>();
        let id = 0;
        vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
            frames.set(++id, callback);
            return id;
        });
        vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((key) => { frames.delete(key); });
        const fixture = TestBed.createComponent(DialogLifecycleHost);
        fixture.detectChanges();
        TestBed.tick();
        expect(frames.size).toBeGreaterThan(0);
        fixture.debugElement.query(By.directive(UiDialogComponent)).injector.get(UiDialogComponent).closeDialog();
        TestBed.tick();
        for (const callback of [...frames.values()]) {
            callback(1);
        }
        fixture.detectChanges();
        expect(fixture.componentInstance.open()).toBe(false);
        expect(element<HTMLElement>('[role="dialog"]').getAttribute('data-state')).toBe('closed');
        expect(document.activeElement).not.toBe(element('[data-dialog-action]'));
    });

    it('reuses the portal when reopening during the exit animation', async () => {
        const fixture = TestBed.createComponent(DialogLifecycleHost);
        await fixture.whenStable();
        const panel = element<HTMLElement>('[role="dialog"]');
        fixture.componentInstance.open.set(false);
        await fixture.whenStable();
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        expect(element('[role="dialog"]')).toBe(panel);
        expect(panel.hasAttribute('inert')).toBe(false);
    });
});
