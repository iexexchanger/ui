import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Overlay } from '@angular/cdk/overlay';
import { firstValueFrom, timer } from 'rxjs';
import {
    UiTooltipComponent,
    UiTooltipProviderComponent,
    UiTooltipTriggerDirective,
    UiTooltipContentComponent,
    buildTooltipPositions,
    getTooltipSideFromPosition,
} from '@ui/components/tooltip';
import type { UiTooltipSide } from '@ui/components/tooltip';
import { observeDomListeners, ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Render two triggers for one tooltip with dynamic inputs and a CDK portal.
 */
@Component({
    imports: [UiTooltipComponent, UiTooltipTriggerDirective, UiTooltipContentComponent],
    template: `
        <ui-tooltip
            [open]="controlled()"
            (openChange)="changes.push($event)"
            [defaultOpen]="initial()"
            [disabled]="disabled()"
            [delay]="delay()"
            [closeDelay]="closeDelay()"
            [disableHoverablePopup]="!hoverable()"
            [triggerId]="triggerId()"
            #tooltip="uiTooltip"
        >
            @if (showFirst()) {
                <button
                    id="tooltip-first"
                    uiTooltipTrigger
                    [closeOnClick]="closeOnClick()"
                    [tooltipDisabled]="triggerDisabled()"
                    aria-label="Первое действие"
                    aria-describedby="existing-description"
                >
                    Первая
                </button>
            }
            <button id="tooltip-second" uiTooltipTrigger>Вторая</button>
            <ui-tooltip-content [side]="side()" [alignOffset]="alignOffset()" [showArrow]="arrow()">
                <p>{{ text() }}</p>
                @if (innerLink()) {
                    <a id="tooltip-inner-link" href="/details" [attr.tabindex]="innerTabIndex()">
                        Подробности
                    </a>
                }
            </ui-tooltip-content>
        </ui-tooltip>
        <button id="tooltip-detached" uiTooltipTrigger [tooltip]="tooltip">Внешняя</button>
        <button id="tooltip-outside">За пределами</button>
    `,
})
class TooltipHost {
    readonly controlled = signal<boolean | null>(null);
    readonly initial = signal(false);
    readonly disabled = signal(false);
    readonly delay = signal(15);
    readonly closeDelay = signal(10);
    readonly hoverable = signal(true);
    readonly side = signal<UiTooltipSide>('top');
    readonly alignOffset = signal(0);
    readonly arrow = signal(true);
    readonly showFirst = signal(true);
    readonly closeOnClick = signal(true);
    readonly triggerDisabled = signal(false);
    readonly triggerId = signal<string | null | undefined>(undefined);
    readonly text = signal('Пояснение действия');
    readonly innerLink = signal(false);
    readonly innerTabIndex = signal<string | null>(null);
    readonly changes: boolean[] = [];
}

/**
 * Check the shared delay and dismissal of the previous tooltip under the same Provider.
 */
@Component({
    imports: [
        UiTooltipProviderComponent,
        UiTooltipComponent,
        UiTooltipTriggerDirective,
        UiTooltipContentComponent,
    ],
    template: `
        <ui-tooltip-provider [delay]="30" [timeout]="50">
            <ui-tooltip>
                <button uiTooltipTrigger id="group-first">Первый</button>
                <ui-tooltip-content>Первый</ui-tooltip-content>
            </ui-tooltip>
            <ui-tooltip>
                <button uiTooltipTrigger id="group-second">Второй</button>
                <ui-tooltip-content>Второй</ui-tooltip-content>
            </ui-tooltip>
        </ui-tooltip-provider>
    `,
})
class GroupHost {}

/**
 * Replace a focusable button with an explicit focus target for a disabled control.
 */
@Component({
    imports: [UiTooltipComponent, UiTooltipTriggerDirective, UiTooltipContentComponent],
    template: `
        <ui-tooltip>
            @if (disabled()) {
                <span uiTooltipTrigger tabindex="0"><button disabled>Недоступно</button></span>
            } @else {
                <button uiTooltipTrigger aria-describedby="existing-description">Доступно</button>
            }
            <ui-tooltip-content>Пояснение</ui-tooltip-content>
        </ui-tooltip>
    `,
})
class ConditionalTriggerHost {
    readonly disabled = signal(false);
}

/**
 * Let a deferred interaction finish while keeping the Angular scheduler intact.
 */
async function wait(duration: number): Promise<void> {
    await firstValueFrom(timer(duration));
}

/**
 * Find a required DOM element or report the fixture error immediately.
 */
function element(selector: string): HTMLElement {
    const result = document.querySelector<HTMLElement>(selector);
    if (!result) {
        throw new Error(`No element matches ${selector}.`);
    }
    return result;
}

/**
 * Dispatch a mouse or touch pointer event through the DOM.
 */
function pointer(selector: string, type: string, pointerType = 'mouse', buttons = 0): void {
    element(selector).dispatchEvent(
        new PointerEvent(type, {
            pointerType,
            buttons,
            bubbles: true,
            cancelable: true,
            clientX: 20,
            clientY: 20,
        }),
    );
}

/**
 * Mount the public composition and return the root for state checks.
 */
async function mountTooltip() {
    const fixture = TestBed.createComponent(TooltipHost);
    await fixture.whenStable();
    const tooltip = fixture.debugElement
        .query(By.directive(UiTooltipComponent))
        .injector.get(UiTooltipComponent);
    return { fixture, tooltip };
}

beforeEach(() => {
    ResizeObserverProbe.instances.length = 0;
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
});

afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Tooltip states, keyboard, Provider, and cleanup', () => {
    it('preserves an explicit tabindex=-1 set by the app after closing', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.innerLink.set(true);
        fixture.componentInstance.innerTabIndex.set('2');
        element('#tooltip-first').focus();
        await fixture.whenStable();
        const link = element('#tooltip-inner-link');
        expect(link.tabIndex).toBe(-1);

        fixture.componentInstance.innerTabIndex.set('-1');
        await fixture.whenStable();
        tooltip.forceClose();
        await fixture.whenStable();
        expect(link.getAttribute('tabindex')).toBe('-1');
    });

    it('opens immediately on keyboard interaction and preserves the button\'s accessible name', async () => {
        const { fixture, tooltip } = await mountTooltip();
        element('#tooltip-first').focus();
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
        expect(element('#tooltip-first').getAttribute('aria-label')).toBe('Первое действие');
        expect(element('#tooltip-first').getAttribute('aria-describedby')).toBe('existing-description');
        expect(element('[data-ui-tooltip-overlay]').getAttribute('aria-hidden')).toBe('true');
        expect(element('[data-ui-tooltip-overlay]').getAttribute('role')).toBeNull();
        expect(document.activeElement).toBe(element('#tooltip-first'));
    });

    it('applies the mouse hover delay and cancels opening if the pointer leaves early', async () => {
        const { fixture, tooltip } = await mountTooltip();
        pointer('#tooltip-first', 'pointerenter');
        expect(tooltip.isOpen()).toBe(false);
        pointer('#tooltip-first', 'pointerleave');
        await wait(30);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
        pointer('#tooltip-first', 'pointerenter');
        await wait(30);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
    });

    it.each(['touch', 'pen'])('ignores %s pointer events and the subsequent focus', async (type) => {
        const { fixture, tooltip } = await mountTooltip();
        pointer('#tooltip-first', 'pointerenter', type);
        pointer('#tooltip-first', 'pointerdown', type);
        element('#tooltip-first').focus();
        element('#tooltip-first').click();
        await wait(30);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it.each(['click', 'pointercancel', 'pointerleave'])(
        'allows keyboard focus after %s without a previous focusout',
        async (event) => {
            const { fixture, tooltip } = await mountTooltip();
            const trigger = element('#tooltip-first');
            pointer('#tooltip-first', 'pointerdown');
            if (event === 'click') {
                trigger.click();
            } else {
                pointer('#tooltip-first', event);
            }
            await fixture.whenStable();
            expect(tooltip.isOpen()).toBe(false);
            document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
            trigger.focus();
            await fixture.whenStable();
            expect(tooltip.isOpen()).toBe(true);
        },
    );

    it('stays closed during a drag with the mouse button held', async () => {
        const { fixture, tooltip } = await mountTooltip();
        pointer('#tooltip-first', 'pointerenter', 'mouse', 1);
        await wait(30);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it('cancels pending opening on press while preserving the native action', async () => {
        const { fixture, tooltip } = await mountTooltip();
        const click = vi.fn();
        element('#tooltip-first').addEventListener('click', click);
        pointer('#tooltip-first', 'pointerenter');
        pointer('#tooltip-first', 'pointerdown');
        element('#tooltip-first').focus();
        element('#tooltip-first').click();
        await wait(30);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
        expect(click).toHaveBeenCalledOnce();
        element('#tooltip-first').removeEventListener('click', click);
    });

    it('cancels a pending hover on press even when open panels should stay visible', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.closeOnClick.set(false);
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerenter');
        pointer('#tooltip-first', 'pointerdown');
        element('#tooltip-first').click();
        await wait(30);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
        expect(fixture.componentInstance.changes).toEqual([]);
    });

    it('ignores a disabled trigger while a shared panel belongs to another trigger', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.triggerDisabled.set(true);
        await fixture.whenStable();
        element('#tooltip-second').focus();
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
        pointer('#tooltip-first', 'pointerdown');
        element('#tooltip-first').click();
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
        expect(tooltip.getTriggerElement()).toBe(element('#tooltip-second'));
    });

    it('preserves a programmatic opening when popup hover is disabled', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.hoverable.set(false);
        fixture.componentInstance.controlled.set(true);
        await fixture.whenStable();
        await wait(30);
        expect(tooltip.isOpen()).toBe(true);
        expect(fixture.componentInstance.changes).toEqual([]);
    });

    it('keeps the tooltip open after a press with closeOnClick=false', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.closeOnClick.set(false);
        await fixture.whenStable();
        element('#tooltip-first').focus();
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerdown');
        element('#tooltip-first').click();
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
    });

    it('dismisses only the top tooltip on Escape and keeps the button focused', async () => {
        const { fixture, tooltip } = await mountTooltip();
        element('#tooltip-first').focus();
        await fixture.whenStable();
        const ancestor = vi.fn();
        fixture.nativeElement.addEventListener('keydown', ancestor);
        const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        element('#tooltip-first').dispatchEvent(event);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
        expect(event.defaultPrevented).toBe(true);
        expect(ancestor).not.toHaveBeenCalled();
        fixture.nativeElement.removeEventListener('keydown', ancestor);
        expect(document.activeElement).toBe(element('#tooltip-first'));
    });

    it('cancels the timer for a hidden tooltip on Escape', async () => {
        const { fixture, tooltip } = await mountTooltip();
        pointer('#tooltip-first', 'pointerenter');
        element('#tooltip-first').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
        );
        await wait(30);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it('keeps the tooltip open as the pointer enters its text and removes the transit listener', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.delay.set(0);
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerenter');
        await fixture.whenStable();
        const probe = observeDomListeners(document, ['pointermove']);
        pointer('#tooltip-first', 'pointerleave');
        expect(tooltip.isOpen()).toBe(true);
        expect(probe.remaining()).toHaveLength(1);
        pointer('[data-ui-tooltip-overlay]', 'pointerenter');
        expect(probe.remaining()).toEqual([]);
        await wait(25);
        expect(tooltip.isOpen()).toBe(true);
        tooltip.onContentPointerLeave();
        await wait(25);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
        probe.restore();
    });

    it('ends the safe pointer transition on sideways movement', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.delay.set(0);
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerenter');
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerleave');
        document.dispatchEvent(
            new PointerEvent('pointermove', { clientX: 500, clientY: 500, pointerType: 'mouse' }),
        );
        await wait(25);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it('closes immediately with disableHoverablePopup without waiting for the pointer to reach the content', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.hoverable.set(false);
        fixture.componentInstance.delay.set(0);
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerenter');
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerleave');
        await wait(25);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it('keeps the portal through exit and reuses it on quick reopen', async () => {
        const { fixture, tooltip } = await mountTooltip();
        tooltip.onTriggerFocus();
        await fixture.whenStable();
        const panel = element('[data-ui-tooltip-overlay]');
        tooltip.forceClose();
        await fixture.whenStable();
        expect(panel.isConnected).toBe(true);
        expect(panel.getAttribute('data-state')).toBe('closed');
        expect(panel.inert).toBe(true);
        tooltip.onTriggerFocus();
        await fixture.whenStable();
        expect(element('[data-ui-tooltip-overlay]')).toBe(panel);
        expect(panel.inert).toBe(false);
        tooltip.forceClose();
        await fixture.whenStable();
        await wait(180);
        expect(document.querySelector('[data-ui-tooltip-overlay]')).toBeNull();
    });

    it('removes the portal immediately with reduced motion and skips the animation timer', async () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn(() => ({ matches: true })),
        );
        const { fixture, tooltip } = await mountTooltip();
        tooltip.onTriggerFocus();
        await fixture.whenStable();
        tooltip.forceClose();
        await fixture.whenStable();
        expect(document.querySelector('[data-ui-tooltip-overlay]')).toBeNull();
    });

    it('moves one panel between internal and external triggers', async () => {
        const { fixture, tooltip } = await mountTooltip();
        element('#tooltip-first').focus();
        await fixture.whenStable();
        const panel = element('[data-ui-tooltip-overlay]');
        element('#tooltip-second').focus();
        await fixture.whenStable();
        expect(tooltip.getTriggerElement()).toBe(element('#tooltip-second'));
        expect(element('#tooltip-first').hasAttribute('data-popup-open')).toBe(false);
        expect(element('#tooltip-second').hasAttribute('data-popup-open')).toBe(true);
        element('#tooltip-detached').focus();
        await fixture.whenStable();
        expect(tooltip.getTriggerElement()).toBe(element('#tooltip-detached'));
        expect(element('[data-ui-tooltip-overlay]')).toBe(panel);
        expect(document.querySelectorAll('[data-ui-tooltip-overlay]')).toHaveLength(1);
    });

    it('reports intent in controlled mode and waits for the external open value to change', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.controlled.set(false);
        await fixture.whenStable();
        element('#tooltip-first').focus();
        await fixture.whenStable();
        expect(fixture.componentInstance.changes).toEqual([true]);
        expect(tooltip.isOpen()).toBe(false);
        fixture.componentInstance.controlled.set(true);
        fixture.componentInstance.triggerId.set('tooltip-second');
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
        expect(tooltip.getTriggerElement()).toBe(element('#tooltip-second'));
        tooltip.forceClose();
        expect(tooltip.isOpen()).toBe(true);
        expect(fixture.componentInstance.changes.at(-1)).toBe(false);
        fixture.componentInstance.controlled.set(false);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it('applies defaultOpen only once and preserves subsequent actions', async () => {
        const fixture = TestBed.createComponent(TooltipHost);
        fixture.componentInstance.initial.set(true);
        await fixture.whenStable();
        const tooltip = fixture.debugElement
            .query(By.directive(UiTooltipComponent))
            .injector.get(UiTooltipComponent);
        expect(tooltip.isOpen()).toBe(true);
        tooltip.forceClose();
        fixture.componentInstance.initial.set(false);
        await fixture.whenStable();
        fixture.componentInstance.initial.set(true);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it('cancels the timer when disabled and stays closed when reenabled', async () => {
        const { fixture, tooltip } = await mountTooltip();
        pointer('#tooltip-first', 'pointerenter');
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        await wait(30);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
        element('#tooltip-first').focus();
        await fixture.whenStable();
        fixture.componentInstance.triggerDisabled.set(true);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it('closes the panel and releases the observed node when the active trigger is removed', async () => {
        const { fixture, tooltip } = await mountTooltip();
        const first = element('#tooltip-first');
        first.focus();
        await fixture.whenStable();
        fixture.componentInstance.showFirst.set(false);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
        expect(tooltip.getTriggerElement()).not.toBe(first);
        expect(ResizeObserverProbe.instances.every((observer) => !observer.targets.has(first))).toBe(true);
    });

    it('retains a single observer and portal after changes to size and side', async () => {
        const { fixture, tooltip } = await mountTooltip();
        tooltip.onTriggerFocus();
        await fixture.whenStable();
        const panel = element('[data-ui-tooltip-overlay]');
        const count = ResizeObserverProbe.instances.length;
        fixture.componentInstance.side.set('inline-end');
        fixture.componentInstance.alignOffset.set(5);
        fixture.componentInstance.text.set('Обновлённое содержимое');
        fixture.componentInstance.arrow.set(false);
        await fixture.whenStable();
        expect(element('[data-ui-tooltip-overlay]')).toBe(panel);
        expect(ResizeObserverProbe.instances).toHaveLength(count);
        expect(panel.textContent).toContain('Обновлённое содержимое');
        expect(panel.querySelector('[data-slot="tooltip-arrow"]')).toBeNull();
    });

    it('releases listeners, observers, and the portal on teardown during pointer transit', async () => {
        const { fixture, tooltip } = await mountTooltip();
        const probe = observeDomListeners(document, ['pointermove']);
        tooltip.onTriggerFocus();
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerleave');
        fixture.destroy();
        expect(probe.remaining()).toEqual([]);
        expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(true);
        expect(document.querySelector('[data-ui-tooltip-overlay]')).toBeNull();
        expect(tooltip.getTriggerElement()).toBeNull();
        probe.restore();
    });

    it('cancels delayed opening on teardown', async () => {
        const { fixture } = await mountTooltip();
        pointer('#tooltip-first', 'pointerenter');
        fixture.destroy();
        await wait(30);
        expect(document.querySelector('[data-ui-tooltip-overlay]')).toBeNull();
    });

    it('creates no CDK Overlay on the server even with defaultOpen', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const create = vi.spyOn(Overlay.prototype, 'create');
        const fixture = TestBed.createComponent(TooltipHost);
        fixture.componentInstance.initial.set(true);
        await fixture.whenStable();
        expect(create).not.toHaveBeenCalled();
    });

    it('uses the Provider\'s shorter delay for a neighboring tooltip and closes the previous one', async () => {
        const fixture = TestBed.createComponent(GroupHost);
        await fixture.whenStable();
        const roots = fixture.debugElement
            .queryAll(By.directive(UiTooltipComponent))
            .map((node) => node.injector.get(UiTooltipComponent));
        pointer('#group-first', 'pointerenter');
        expect(roots[0]?.isOpen()).toBe(false);
        await wait(45);
        await fixture.whenStable();
        expect(roots[0]?.isOpen()).toBe(true);
        pointer('#group-second', 'pointerenter');
        expect(roots[1]?.isOpen()).toBe(true);
        expect(roots[0]?.isOpen()).toBe(false);
        roots[1]?.forceClose();
        await fixture.whenStable();
        pointer('#group-first', 'pointerenter');
        expect(roots[0]?.isOpen()).toBe(true);
        roots[0]?.forceClose();
        await fixture.whenStable();
        await wait(65);
        pointer('#group-second', 'pointerenter');
        expect(roots[1]?.isOpen()).toBe(false);
    });

    it('keeps dynamic links out of the tab order and restores their latest values on removal', async () => {
        const { fixture, tooltip } = await mountTooltip();
        tooltip.onTriggerFocus();
        await fixture.whenStable();
        fixture.componentInstance.innerLink.set(true);
        await fixture.whenStable();
        const link = element('#tooltip-inner-link');
        expect(link.tabIndex).toBe(-1);
        fixture.componentInstance.innerTabIndex.set('2');
        await fixture.whenStable();
        expect(link.tabIndex).toBe(-1);
        fixture.componentInstance.innerLink.set(false);
        await fixture.whenStable();
        expect(link.tabIndex).toBe(2);
        expect(link.isConnected).toBe(false);
        fixture.destroy();
    });

    it('cancels pending opening when only the trigger is disabled', async () => {
        const { fixture, tooltip } = await mountTooltip();
        pointer('#tooltip-first', 'pointerenter');
        fixture.componentInstance.triggerDisabled.set(true);
        await fixture.whenStable();
        await wait(30);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(false);
    });

    it('reports selection of the first trigger when external triggerId=null', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.controlled.set(false);
        fixture.componentInstance.triggerId.set(null);
        await fixture.whenStable();
        const selected = vi.fn();
        const subscription = tooltip.triggerIdChange.subscribe(selected);
        element('#tooltip-first').focus();
        await fixture.whenStable();
        expect(selected).toHaveBeenCalledWith('tooltip-first');
        subscription.unsubscribe();
    });

    it('starts the hover delay when the pointer stops moving', async () => {
        const { fixture, tooltip } = await mountTooltip();
        fixture.componentInstance.delay.set(80);
        await fixture.whenStable();
        pointer('#tooltip-first', 'pointerenter');
        await wait(35);
        pointer('#tooltip-first', 'pointermove');
        await wait(55);
        expect(tooltip.isOpen()).toBe(false);
        await wait(40);
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
    });

    it('keeps public fallback positions on the same physical side in RTL', () => {
        const [position] = buildTooltipPositions('inline-start', 'center', 4, 'rtl');
        expect(position?.originX).toBe('start');
        expect(position?.overlayX).toBe('end');
        expect(position?.offsetX).toBe(4);
        expect(getTooltipSideFromPosition(position, 'top', 'rtl')).toBe('right');
        expect(getTooltipSideFromPosition(null, 'inline-end', 'rtl')).toBe('left');
    });

    it('preserves one tab stop and the consumer\'s description when replacing a native trigger', async () => {
        const fixture = TestBed.createComponent(ConditionalTriggerHost);
        await fixture.whenStable();
        const tooltip = fixture.debugElement
            .query(By.directive(UiTooltipComponent))
            .injector.get(UiTooltipComponent);
        const button = element('button[uiTooltipTrigger]');
        button.focus();
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
        expect(tooltip.getTriggerElement()).toBe(button);
        expect(button.getAttribute('aria-describedby')).toBe('existing-description');
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const wrapper = element('span[uiTooltipTrigger]');
        expect(wrapper.tabIndex).toBe(0);
        expect(tooltip.getTriggerElement()).toBe(wrapper);
        wrapper.focus();
        await fixture.whenStable();
        expect(tooltip.isOpen()).toBe(true);
    });
});
