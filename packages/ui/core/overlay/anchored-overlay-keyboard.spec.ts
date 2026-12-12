import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiCascadeSelectComponent } from '@ui/components/cascade-select';
import type { UiCascadeSelectItem } from '@ui/components/cascade-select';
import { UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective } from '@ui/components/popover';

/**
 * Opens Cascade Select over a Popover in independent CDK portals. Disable outside dismissal on the
 * parent to isolate keyboard routing while the child remains mounted for its exit animation.
 */
@Component({
    imports: [UiCascadeSelectComponent, UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover defaultOpen [closeOnInteractOutside]="false">
            <button uiPopoverTrigger>Открыть родительскую панель</button>
            <ui-popover-content [autoFocus]="false">
                <ui-cascade-select [items]="items" />
                <button id="parent-action">Действие родительской панели</button>
            </ui-popover-content>
        </ui-popover>
    `,
})
class AnchoredKeyboardHost {
    readonly items: readonly UiCascadeSelectItem[] = [
        { value: 'country', label: 'Страна', children: [{ value: 'city', label: 'Город' }] },
    ];
}

/**
 * Finds a required control wherever its portal mounts.
 * @param selector Button or field selector in the test document.
 * @returns Focusable target for a real keyboard event.
 * @throws If the control has not rendered.
 */
function element(selector: string): HTMLElement {
    const target = document.querySelector<HTMLElement>(selector);
    if (!target) {
        throw new Error(`Missing component part: ${selector}`);
    }
    return target;
}

/**
 * Sends Escape through Angular listeners and the global CDK dispatcher.
 * @param target Event target inside either portal.
 */
function escape(target: HTMLElement): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
}

afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
});

describe('UiAnchoredOverlay keyboard handling during exit animations', () => {
    it('passes a second Escape to the parent before removing the closing child panel', async () => {
        const fixture = TestBed.createComponent(AnchoredKeyboardHost);
        await fixture.whenStable();
        const parent = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
        const trigger = element('ui-cascade-select button[aria-haspopup="dialog"]');
        trigger.click();
        await fixture.whenStable();
        expect(parent.isOpen()).toBe(true);
        const panelId = trigger.getAttribute('aria-controls');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });

        escape(element('.ui-cascade-panel input'));
        await fixture.whenStable();
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.getElementById(panelId ?? '')).not.toBeNull();
        expect(parent.isOpen()).toBe(true);
        escape(trigger);
        await fixture.whenStable();

        expect(parent.isOpen()).toBe(false);
    });

    it('resumes keyboard handling on the same portal when reopened during exit', async () => {
        const fixture = TestBed.createComponent(AnchoredKeyboardHost);
        await fixture.whenStable();
        const parent = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
        const trigger = element('ui-cascade-select button[aria-haspopup="dialog"]');
        trigger.click();
        await fixture.whenStable();
        const panel = element('.ui-cascade-panel');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        escape(element('.ui-cascade-panel input'));
        await fixture.whenStable();
        trigger.click();
        await fixture.whenStable();
        expect(element('.ui-cascade-panel')).toBe(panel);
        expect(trigger.getAttribute('aria-expanded')).toBe('true');

        escape(element('#parent-action'));
        await fixture.whenStable();

        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(parent.isOpen()).toBe(true);
    });
});
