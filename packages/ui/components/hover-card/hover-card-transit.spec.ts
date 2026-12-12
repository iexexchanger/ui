import { Component } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiHoverCardComponent, UiHoverCardTriggerDirective } from '@ui/components/hover-card';
import { observeDomListeners } from '../../../../tools/testing/dom-resources';

/**
 * Exercise pointer transit independently of CDK portal geometry. Register the panel through the
 * same public API used by its content.
 */
@Component({
    imports: [UiHoverCardComponent, UiHoverCardTriggerDirective],
    template: `
        <ui-hover-card [openDelay]="0" [closeDelay]="10">
            <a uiHoverCardTrigger href="/profile">Профиль</a>
        </ui-hover-card>
    `,
})
class HoverTransitHost {}

/**
 * Open the card and place the panel to the right of the pointer's exit point.
 *
 * @returns The fixture, card root, and spy on the temporary document listener.
 */
async function mountTransit(): Promise<{
    fixture: ComponentFixture<HoverTransitHost>;
    card: UiHoverCardComponent;
    listeners: ReturnType<typeof observeDomListeners>;
}> {
    const fixture = TestBed.createComponent(HoverTransitHost);
    await fixture.whenStable();
    const card = fixture.debugElement
        .query(By.directive(UiHoverCardComponent))
        .injector.get(UiHoverCardComponent);
    const host: HTMLElement = fixture.nativeElement;
    const trigger = host.querySelector('a');
    if (!(trigger instanceof HTMLElement)) {
        throw new Error('Missing trigger for the card under test.');
    }
    const panel = document.createElement('div');
    vi.spyOn(panel, 'getBoundingClientRect').mockReturnValue(new DOMRect(100, 0, 100, 200));
    card.registerPanel(panel);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    card.onTriggerPointerEnter(trigger);
    await vi.advanceTimersByTimeAsync(0);
    await fixture.whenStable();
    const listeners = observeDomListeners(document, ['pointermove']);
    card.onTriggerPointerLeave(new PointerEvent('pointerleave', { clientX: 0, clientY: 50 }));
    document.dispatchEvent(new PointerEvent('pointermove', { clientX: 50, clientY: 75 }));
    await fixture.whenStable();
    return { fixture, card, listeners };
}

afterEach(() => {
    TestBed.resetTestingModule();
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('Hover Card pointer transit timeout', () => {
    it('closes the card and removes the listener when the pointer stops in the gap', async () => {
        const { fixture, card, listeners } = await mountTransit();
        try {
            expect(card.isOpen()).toBe(true);
            await vi.advanceTimersByTimeAsync(510);
            await fixture.whenStable();
            expect(card.isOpen()).toBe(false);
            expect(listeners.remaining()).toEqual([]);
        } finally {
            listeners.restore();
        }
    });

    it('cancels the transit timeout when the pointer reaches the content', async () => {
        const { fixture, card, listeners } = await mountTransit();
        try {
            card.onContentPointerEnter();
            await vi.advanceTimersByTimeAsync(510);
            await fixture.whenStable();
            expect(card.isOpen()).toBe(true);
            expect(listeners.remaining()).toEqual([]);

            card.onContentPointerLeave();
            await vi.advanceTimersByTimeAsync(10);
            await fixture.whenStable();
            expect(card.isOpen()).toBe(false);
        } finally {
            listeners.restore();
        }
    });

    it('removes the listener and timeout when the owner is destroyed', async () => {
        const { fixture, listeners } = await mountTransit();
        try {
            fixture.destroy();
            await vi.advanceTimersByTimeAsync(510);
            expect(listeners.remaining()).toEqual([]);
            expect(vi.getTimerCount()).toBe(0);
        } finally {
            listeners.restore();
        }
    });
});
