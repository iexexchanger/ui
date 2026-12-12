import { firstValueFrom, timer } from 'rxjs';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiHoverCardComponent,
    UiHoverCardTriggerDirective,
    UiHoverCardContentComponent,
} from '@ui/components/hover-card';
import { isPointerInTransit } from '@ui/core/overlay/pointer-transit';
import { observeDomListeners, ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Render two links and a shared card with short, testable delays.
 */
@Component({
    imports: [UiHoverCardComponent, UiHoverCardTriggerDirective, UiHoverCardContentComponent],
    template: `
        <ui-hover-card
            [defaultOpen]="initiallyOpen()"
            [disabled]="disabled()"
            [openDelay]="10"
            [closeDelay]="10"
        >
            <a id="hover-one" uiHoverCardTrigger href="/profile">Профиль</a>
            <a id="hover-two" uiHoverCardTrigger href="/team">Команда</a>
            <ui-hover-card-content>
                <p>Дополнительное описание</p>
                @if (showInnerLink()) {
                    <a id="hover-inner-link" href="/details" [attr.tabindex]="innerTabIndex()">Подробности</a>
                }
            </ui-hover-card-content>
        </ui-hover-card>
    `,
})
class HoverHost {
    readonly initiallyOpen = signal(false);
    readonly disabled = signal(false);
    readonly showInnerLink = signal(true);
    readonly innerTabIndex = signal<string | null>(null);
}

/**
 * Let a real timer elapse without replacing the Angular scheduler.
 */
async function delay(duration: number): Promise<void> {
    await firstValueFrom(timer(duration));
}

/**
 * Find a required element in the test document.
 */
function element(selector: string): HTMLElement {
    const result = document.querySelector<HTMLElement>(selector);
    if (!result) {
        throw new Error(`No element matches ${selector}.`);
    }
    return result;
}

/**
 * Dispatch an event for the specified pointer type without intercepting component behavior.
 */
function pointer(target: HTMLElement, type: string, pointerType = 'mouse'): void {
    target.dispatchEvent(new PointerEvent(type, { pointerType, bubbles: true, clientX: 50, clientY: 20 }));
}

/**
 * Mount the card and return its public root controller.
 */
async function mountHover() {
    const fixture = TestBed.createComponent(HoverHost);
    await fixture.whenStable();
    const card = fixture.debugElement
        .query(By.directive(UiHoverCardComponent))
        .injector.get(UiHoverCardComponent);
    return { fixture, card };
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

describe('Hover Card delays, interaction, and cleanup', () => {
    it('removes a newly added iframe from the tab order and restores its original attribute on removal', async () => {
        const fixture = TestBed.createComponent(HoverHost);
        fixture.componentInstance.initiallyOpen.set(true);
        await fixture.whenStable();
        const frame = document.createElement('iframe');
        element('.ui-hover-card-content').append(frame);
        await fixture.whenStable();
        expect(frame.getAttribute('tabindex')).toBe('-1');
        frame.remove();
        await fixture.whenStable();
        expect(frame.hasAttribute('tabindex')).toBe(false);
    });

    it('uses the root closeDelay for a card opened through defaultOpen', async () => {
        const fixture = TestBed.createComponent(HoverHost);
        fixture.componentInstance.initiallyOpen.set(true);
        await fixture.whenStable();
        const card = fixture.debugElement
            .query(By.directive(UiHoverCardComponent))
            .injector.get(UiHoverCardComponent);
        expect(card.isOpen()).toBe(true);

        pointer(element('.ui-hover-card-content'), 'pointerenter');
        pointer(element('.ui-hover-card-content'), 'pointerleave');
        await delay(25);
        await fixture.whenStable();
        expect(card.isOpen()).toBe(false);
    });

    it('handles a new hover before the previous close renders', async () => {
        const { fixture, card } = await mountHover();
        card.onTriggerFocus(element('#hover-one'), 0);
        await delay(5);
        await fixture.whenStable();
        card.forceClose();
        pointer(element('#hover-one'), 'pointerenter');
        await fixture.whenStable();
        await delay(25);
        await fixture.whenStable();
        expect(card.isOpen()).toBe(true);
    });

    it('releases removed content and restores its original tabindex', async () => {
        const { fixture, card } = await mountHover();
        card.onTriggerFocus(element('#hover-one'), 0);
        await delay(5);
        await fixture.whenStable();
        const link = element('#hover-inner-link');
        expect(link.tabIndex).toBe(-1);

        fixture.componentInstance.showInnerLink.set(false);
        await fixture.whenStable();
        expect(link.isConnected).toBe(false);
        expect(link.getAttribute('tabindex')).toBeNull();
        expect(card.isOpen()).toBe(true);
    });

    it('keeps a hidden link out of the tab order when the app updates its attributes', async () => {
        const { fixture, card } = await mountHover();
        card.onTriggerFocus(element('#hover-one'), 0);
        await delay(5);
        await fixture.whenStable();
        const link = element('#hover-inner-link');
        fixture.componentInstance.innerTabIndex.set('0');
        await fixture.whenStable();
        expect(link.tabIndex).toBe(-1);

        card.forceClose();
        await fixture.whenStable();
        expect(link.getAttribute('tabindex')).toBe('0');
    });

    it('cancels pending opening when the pointer leaves quickly', async () => {
        const { fixture, card } = await mountHover();
        pointer(element('#hover-one'), 'pointerenter');
        pointer(element('#hover-one'), 'pointerleave');
        await delay(30);
        await fixture.whenStable();
        expect(card.isOpen()).toBe(false);
        expect(document.querySelector('.ui-hover-card-content')).toBeNull();
    });

    it('ignores touch and preserves link semantics', async () => {
        const { fixture, card } = await mountHover();
        const trigger = element('#hover-one');
        pointer(trigger, 'pointerenter', 'touch');
        await delay(30);
        await fixture.whenStable();
        expect(card.isOpen()).toBe(false);
        expect(trigger.getAttribute('href')).toBe('/profile');
        expect(trigger.hasAttribute('aria-expanded')).toBe(false);
        expect(trigger.hasAttribute('role')).toBe(false);
    });

    it('keeps focus on the link and card content out of the tab order', async () => {
        const { fixture, card } = await mountHover();
        const trigger = element('#hover-one');
        trigger.focus();
        card.onTriggerFocus(trigger, 0);
        await delay(5);
        await fixture.whenStable();
        expect(card.isOpen()).toBe(true);
        expect(document.activeElement).toBe(trigger);
        expect(element('.ui-hover-card-content').getAttribute('aria-hidden')).toBe('true');
        expect(element('#hover-inner-link').tabIndex).toBe(-1);
    });

    it('moves a single open panel between registered links', async () => {
        const { fixture, card } = await mountHover();
        pointer(element('#hover-one'), 'pointerenter');
        await delay(20);
        await fixture.whenStable();
        const panel = element('.ui-hover-card-content');
        pointer(element('#hover-two'), 'pointerenter');
        await fixture.whenStable();
        expect(card.getTriggerElement()).toBe(element('#hover-two'));
        expect(element('.ui-hover-card-content')).toBe(panel);
    });

    it('preserves the DOM until exit completes and cancels exit on renewed hover', async () => {
        const { fixture, card } = await mountHover();
        pointer(element('#hover-one'), 'pointerenter');
        await delay(20);
        await fixture.whenStable();
        const panel = element('.ui-hover-card-content');
        card.forceClose();
        await fixture.whenStable();
        expect(panel.getAttribute('data-state')).toBe('closed');
        expect(panel.inert).toBe(true);
        pointer(element('#hover-one'), 'pointerenter');
        await delay(20);
        await fixture.whenStable();
        expect(element('.ui-hover-card-content')).toBe(panel);
        expect(panel.inert).toBe(false);
        card.forceClose();
        await fixture.whenStable();
        await delay(130);
        expect(document.querySelector('.ui-hover-card-content')).toBeNull();
    });

    it('cancels a pending card on Escape before it appears', async () => {
        const { fixture, card } = await mountHover();
        const trigger = element('#hover-one');
        pointer(trigger, 'pointerenter');
        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await delay(20);
        await fixture.whenStable();
        expect(card.isOpen()).toBe(false);
    });

    it('removes the transit listener, timers, and resize observers on destroy', async () => {
        const { fixture } = await mountHover();
        const listeners = observeDomListeners(document, ['pointermove', 'pointerup', 'pointercancel']);
        pointer(element('#hover-one'), 'pointerenter');
        await delay(20);
        await fixture.whenStable();
        pointer(element('#hover-one'), 'pointerleave');
        fixture.destroy();
        expect(listeners.remaining()).toEqual([]);
        expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(true);
        expect(document.querySelector('.ui-hover-card-content')).toBeNull();
        listeners.restore();
    });

    it('cancels delayed opening before panel creation when disabled', async () => {
        const { fixture, card } = await mountHover();
        pointer(element('#hover-one'), 'pointerenter');
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        await delay(20);
        expect(card.isOpen()).toBe(false);
    });

    it('allows diagonal movement toward the panel but rejects movement away', () => {
        const target = new DOMRect(100, 0, 100, 200);
        expect(isPointerInTransit({ x: 0, y: 50 }, { x: 50, y: 75 }, target)).toBe(true);
        expect(isPointerInTransit({ x: 0, y: 50 }, { x: -10, y: 50 }, target)).toBe(false);
    });
});
