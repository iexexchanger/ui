import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { ViewportRuler } from '@angular/cdk/scrolling';
import { UiButtonComponent } from '@ui/components/button';
import { constrainPopoverPosition } from '@ui/components/popover/popover-position';
import {
    UiPopoverComponent,
    UiPopoverContentComponent,
    UiPopoverDescriptionComponent,
    UiPopoverTitleComponent,
    UiPopoverTriggerDirective,
} from '@ui/components/popover';
import { observeDomListeners, ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Create a portal with multiple buttons and a dynamic ARIA association. Keep production handlers
 * and lifecycle behavior. Supply only the window geometry and ResizeObserver missing from jsdom.
 */
@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverDescriptionComponent, UiPopoverTitleComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover [disabled]="disabled()" [closeOnEscape]="escape()" [lockOutsideScroll]="lock()">
            <button id="popover-first" uiPopoverTrigger>Первая</button>
            <button id="popover-second" uiPopoverTrigger>Вторая</button>
            <div id="popover-custom" uiPopoverTrigger>Своя кнопка</div>
            <ui-popover-content [scrollStrategy]="closeOnScroll() ? 'close' : 'reposition'">
                <ui-popover-title [id]="titleId()">Заголовок</ui-popover-title>
                <ui-popover-description id="popover-hint">Описание</ui-popover-description>
                <input id="popover-input" aria-label="Имя" />
                <button id="popover-last">Готово</button>
            </ui-popover-content>
        </ui-popover>
        <button id="popover-outside">Снаружи</button>
    `,
})
class PopoverHost {
    readonly disabled = signal(false);
    readonly escape = signal(true);
    readonly closeOnScroll = signal(false);
    readonly lock = signal(false);
    readonly titleId = signal('popover-title-one');
}

/**
 * Compare a standalone initial value with an explicit closed state.
 */
@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover defaultOpen [open]="false"><button uiPopoverTrigger>Закрыта</button><ui-popover-content aria-label="Закрыта" /></ui-popover>
        <ui-popover defaultOpen><button uiPopoverTrigger>Открыта</button><ui-popover-content aria-label="Открыта" /></ui-popover>
    `,
})
class DefaultPopoverHost {}

/**
 * Reposition the open parent while the child portal has focus, as when adapting to layout or
 * display settings.
 */
@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover defaultOpen>
            <button uiPopoverTrigger>Родитель</button>
            <ui-popover-content [side]="above() ? 'top' : 'bottom'" aria-label="Родительская панель">
                <ui-popover>
                    <button id="nested-popover-trigger" uiPopoverTrigger>Ребёнок</button>
                    <ui-popover-content aria-label="Дочерняя панель">
                        <button id="nested-popover-button">Действие ребёнка</button>
                    </ui-popover-content>
                </ui-popover>
            </ui-popover-content>
        </ui-popover>
    `,
})
class NestedPopoverHost {
    readonly above = signal(false);
}

/**
 * Combine a trigger with public button options and a dynamic native type. The opening directive
 * must preserve focusability when disabled and retain the explicit button type.
 */
@Component({
    imports: [UiButtonComponent, UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover>
            <button id="popover-disabled-focusable" uiButton uiPopoverTrigger disabled focusableWhenDisabled>Недоступное действие</button>
            <ui-popover-content aria-label="Недоступная панель" />
        </ui-popover>
        <ui-popover>
            <button id="popover-native-type" uiPopoverTrigger [type]="buttonType()">Динамический тип</button>
            <ui-popover-content aria-label="Панель формы" />
        </ui-popover>
    `,
})
class ButtonPopoverHost {
    readonly buttonType = signal<'button' | 'submit' | 'reset'>('submit');
}

@Component({
    imports: [UiPopoverComponent, UiPopoverContentComponent, UiPopoverTriggerDirective],
    template: `
        <ui-popover>
            <button uiPopoverTrigger data-viewport-trigger>Открыть</button>
            <ui-popover-content side="top" [avoidCollisions]="false" initialFocus="#popover-focus-heading" aria-label="Панель">
                <h2 id="popover-focus-heading" tabindex="-1">Начало панели</h2>
                <button data-default-focus>Действие</button>
            </ui-popover-content>
        </ui-popover>
    `,
})
class FocusViewportPopoverHost {}

/**
 * Find a required node and fail if the portal is missing.
 */
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
    const found = document.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
}

/**
 * Dispatch a cancelable, bubbling keyboard event.
 */
function key(target: HTMLElement, value: string, type = 'keydown', shiftKey = false): KeyboardEvent {
    const event = new KeyboardEvent(type, { key: value, bubbles: true, cancelable: true, shiftKey });
    target.dispatchEvent(event);
    return event;
}

/**
 * Mount the component and open it with its own button after the first render.
 */
async function openPopover() {
    const fixture = TestBed.createComponent(PopoverHost);
    await fixture.whenStable();
    const root = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
    element('#popover-first').click();
    await fixture.whenStable();
    return { fixture, root, panel: element('[data-slot="popover-content"]') };
}

beforeEach(() => {
    ResizeObserverProbe.instances.length = 0;
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
    // Supply visible layout data for the shared focus helper because jsdom lacks geometry. Keep
    // actual attributes and handlers.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
        length: 1,
        0: new DOMRect(0, 0, 100, 40),
        item: (index: number): DOMRect | null => index === 0 ? new DOMRect(0, 0, 100, 40) : null,
        *[Symbol.iterator](): ArrayIterator<DOMRect> {
            yield new DOMRect(0, 0, 100, 40);
        },
    });
});

afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Popover native activation, focus, and portal', () => {
    it('keeps static labels off the content hosts and names the open panel', async () => {
        const fixture = TestBed.createComponent(DefaultPopoverHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;

        expect(element('[role="dialog"]').getAttribute('aria-label')).toBe('Открыта');
        expect(root.querySelectorAll('ui-popover-content')).toHaveLength(2);
        expect(root.querySelector('ui-popover-content[aria-label]')).toBeNull();
    });

    it('sets native type=button and associates the title with the accessible dialog', async () => {
        const { panel } = await openPopover();
        expect(element<HTMLButtonElement>('#popover-first').type).toBe('button');
        expect(panel.getAttribute('role')).toBe('dialog');
        expect(panel.getAttribute('aria-labelledby')).toBe('popover-title-one');
        expect(panel.getAttribute('aria-describedby')).toBe('popover-hint');
        expect(document.activeElement).toBe(element('#popover-input'));
    });

    it('updates the title ID on an open panel', async () => {
        const { fixture, panel } = await openPopover();
        fixture.componentInstance.titleId.set('popover-title-two');
        await fixture.whenStable();
        expect(panel.getAttribute('aria-labelledby')).toBe('popover-title-two');
        expect(element('#popover-title-two').getAttribute('role')).toBe('heading');
        expect(document.getElementById('popover-title-one')).toBeNull();
    });

    it('switches the anchor to another button without removing the panel', async () => {
        const { fixture, root, panel } = await openPopover();
        const second = element('#popover-second');
        second.focus();
        second.click();
        await fixture.whenStable();
        expect(root.isOpen()).toBe(true);
        expect(element('[data-slot="popover-content"]')).toBe(panel);
        expect(root.getTriggerElement()).toBe(second);
        expect(second.getAttribute('aria-expanded')).toBe('true');
        expect(element('#popover-first').getAttribute('aria-expanded')).toBe('false');
    });

    it('closes on Escape, restores focus, and retains the DOM for the exit animation', async () => {
        const { fixture, root, panel } = await openPopover();
        const event = key(element('#popover-input'), 'Escape');
        await fixture.whenStable();
        expect(event.defaultPrevented).toBe(true);
        expect(root.isOpen()).toBe(false);
        expect(document.activeElement).toBe(element('#popover-first'));
        expect(panel.isConnected).toBe(true);
        expect(panel.hasAttribute('inert')).toBe(true);
        expect(panel.hasAttribute('data-closed')).toBe(true);
        await vi.waitFor(() => expect(panel.isConnected).toBe(false));
    });

    it('ignores stale exit timers after the panel reopens', async () => {
        const { fixture, root, panel } = await openPopover();
        root.closePopover();
        await fixture.whenStable();
        root.openPopover();
        await fixture.whenStable();
        const reopenedAt = performance.now();
        await vi.waitUntil(() => performance.now() - reopenedAt >= 180);
        expect(root.isOpen()).toBe(true);
        expect(element('[data-slot="popover-content"]')).toBe(panel);
        expect(panel.hasAttribute('inert')).toBe(false);
    });

    it('keeps the panel open when Escape dismissal is disabled', async () => {
        const { fixture, root } = await openPopover();
        fixture.componentInstance.escape.set(false);
        await fixture.whenStable();
        key(element('#popover-input'), 'Escape');
        await fixture.whenStable();
        expect(root.isOpen()).toBe(true);
    });

    it('returns focus to the active button on Shift+Tab from the first field', async () => {
        const { fixture, root } = await openPopover();
        const event = key(element('#popover-input'), 'Tab', 'keydown', true);
        await fixture.whenStable();
        expect(event.defaultPrevented).toBe(true);
        expect(root.isOpen()).toBe(false);
        expect(document.activeElement).toBe(element('#popover-first'));
    });

    it('closes when focus moves outside without reclaiming focus', async () => {
        const { fixture, root } = await openPopover();
        element('#popover-outside').focus();
        await fixture.whenStable();
        expect(root.isOpen()).toBe(false);
        expect(document.activeElement).toBe(element('#popover-outside'));
    });

    it('keeps the open model and portal in sync when regular scrolling closes the panel', async () => {
        const { fixture, root } = await openPopover();
        fixture.componentInstance.closeOnScroll.set(true);
        await fixture.whenStable();
        document.dispatchEvent(new Event('scroll'));
        await fixture.whenStable();
        expect(root.isOpen()).toBe(false);
    });

    it('closes when disabled and stays closed when reenabled', async () => {
        const { fixture, root } = await openPopover();
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(root.open()).toBe(false);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        expect(root.isOpen()).toBe(false);
    });

    it('activates a custom trigger once on Space release', async () => {
        const fixture = TestBed.createComponent(PopoverHost);
        await fixture.whenStable();
        const trigger = element('#popover-custom');
        const root = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
        trigger.focus();
        key(trigger, ' ');
        expect(root.isOpen()).toBe(false);
        key(trigger, ' ', 'keyup');
        await fixture.whenStable();
        expect(root.isOpen()).toBe(true);
        expect(trigger.getAttribute('role')).toBe('button');
    });

    it('keeps the panel open when Enter repeats', async () => {
        const fixture = TestBed.createComponent(PopoverHost);
        await fixture.whenStable();
        const trigger = element('#popover-custom');
        const root = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);

        trigger.focus();
        trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
        trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', repeat: true, bubbles: true, cancelable: true}));
        await fixture.whenStable();

        expect(root.isOpen()).toBe(true);
    });

    it('preserves internal horizontal scrolling and zoom while locking external scrolling', async () => {
        const { fixture, panel } = await openPopover();
        fixture.componentInstance.lock.set(true);
        await fixture.whenStable();
        const scroller = document.createElement('div');
        scroller.style.overflowX = 'auto';
        Object.defineProperties(scroller, {
            clientWidth: { value: 100 },
            scrollWidth: { value: 400 },
        });
        panel.appendChild(scroller);
        const inside = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: 40 });
        scroller.dispatchEvent(inside);
        expect(inside.defaultPrevented).toBe(false);
        scroller.scrollLeft = 300;
        const edge = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaX: 40 });
        scroller.dispatchEvent(edge);
        expect(edge.defaultPrevented).toBe(true);
        const zoom = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 40, ctrlKey: true });
        document.body.dispatchEvent(zoom);
        expect(zoom.defaultPrevented).toBe(false);
    });

    it('preserves geometry without rewriting the offset when toggling scroll lock', async () => {
        const { fixture, panel } = await openPopover();
        const pane = panel.closest<HTMLElement>('.cdk-overlay-pane');
        if (!pane) throw new Error('Expected the panel to be attached to the portal.');
        const initial = pane.style.translate;
        // jsdom does not reflect CSS translate in DOMRect. Simulate the offset a browser would
        // apply when remeasuring the open panel.
        vi.spyOn(pane, 'getBoundingClientRect').mockImplementation(() => {
            const [x, y] = pane.style.translate.split(' ').map(Number.parseFloat);
            return new DOMRect(x, y, 100, 50);
        });
        const translations = vi.spyOn(pane.style, 'translate', 'set');
        fixture.componentInstance.lock.set(true);
        await fixture.whenStable();
        expect(pane.style.translate).toBe(initial);
        expect(translations).not.toHaveBeenCalled();
        const outside = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 20 });
        document.body.dispatchEvent(outside);
        expect(outside.defaultPrevented).toBe(true);
        fixture.componentInstance.lock.set(false);
        await fixture.whenStable();
        const unlocked = new WheelEvent('wheel', { bubbles: true, cancelable: true, deltaY: 20 });
        document.body.dispatchEvent(unlocked);
        expect(unlocked.defaultPrevented).toBe(false);
        expect(translations).not.toHaveBeenCalled();
    });

    it('prioritizes explicit open=false over defaultOpen', async () => {
        const fixture = TestBed.createComponent(DefaultPopoverHost);
        await fixture.whenStable();
        const roots = fixture.debugElement.queryAll(By.directive(UiPopoverComponent)).map((item) => item.injector.get(UiPopoverComponent));
        expect(roots.map((root) => root.isOpen())).toEqual([false, true]);
    });

    it('detaches listeners from the original visual viewport when the document closes', async () => {
        const previous = Object.getOwnPropertyDescriptor(window, 'visualViewport');
        const original = Object.assign(new EventTarget(), {
            width: 1280, height: 840, offsetTop: 0, offsetLeft: 0,
        });
        Object.defineProperty(window, 'visualViewport', { configurable: true, value: original });
        const listeners = observeDomListeners(original, ['resize', 'scroll']);
        try {
            const { fixture } = await openPopover();
            expect(listeners.remaining().length).toBeGreaterThan(0);
            Object.defineProperty(window, 'visualViewport', { configurable: true, value: null });
            fixture.destroy();
            expect(listeners.remaining()).toEqual([]);
        } finally {
            listeners.restore();
            if (previous) {
                Object.defineProperty(window, 'visualViewport', previous);
            } else {
                Reflect.deleteProperty(window, 'visualViewport');
            }
        }
    });

    it.each(['open', 'closing'] as const)('releases listeners and observers on destroy for %s', async (phase) => {
        // The app-wide CDK service outlives individual panels. Establish its persistent
        // subscription before tracking component resources.
        TestBed.inject(ViewportRuler);
        const doc = observeDomListeners(document, ['focusin', 'scroll', 'wheel', 'touchstart', 'touchmove']);
        const view = observeDomListeners(window, ['resize']);
        try {
            const { fixture, root, panel } = await openPopover();
            fixture.componentInstance.lock.set(true);
            await fixture.whenStable();
            if (phase === 'closing') {
                root.closePopover();
                await fixture.whenStable();
            }
            fixture.destroy();
            expect(panel.isConnected).toBe(false);
            expect(doc.remaining()).toEqual([]);
            expect(view.remaining()).toEqual([]);
            expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(true);
        } finally {
            doc.restore();
            view.restore();
        }
    });
});


describe('Popover updates to nested overlays', () => {
    it('ignores IME input and modified shortcuts for opening and closing', async () => {
        const fixture = TestBed.createComponent(PopoverHost);
        await fixture.whenStable();
        const trigger = element('#popover-first');
        for (const options of [{ isComposing: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
            const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true, ...options });
            trigger.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
            await fixture.whenStable();
            expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
        }
        trigger.click();
        await fixture.whenStable();
        const root = fixture.debugElement.query(By.directive(UiPopoverComponent)).injector.get(UiPopoverComponent);
        for (const options of [{ isComposing: true }, { ctrlKey: true }, { altKey: true }, { metaKey: true }]) {
            const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...options });
            element('#popover-input').dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
            expect(root.isOpen()).toBe(true);
        }
    });

    it('supports explicit initial focus on an accessible title with tabindex=-1', async () => {
        // jsdom does not compute layout. Let the production helper evaluate hidden, inert, and
        // disabled states.
        vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue({
            length: 1,
            0: new DOMRect(0, 0, 100, 40),
            item: () => new DOMRect(0, 0, 100, 40),
            *[Symbol.iterator](): ArrayIterator<DOMRect> { yield new DOMRect(0, 0, 100, 40); },
        });
        const fixture = TestBed.createComponent(FocusViewportPopoverHost);
        await fixture.whenStable();
        element('[data-viewport-trigger]').click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(element('#popover-focus-heading'));
    });

    it('caps available height at the screen height when the anchor is below the viewport', async () => {
        const fixture = TestBed.createComponent(FocusViewportPopoverHost);
        await fixture.whenStable();
        const trigger = element('[data-viewport-trigger]');
        vi.spyOn(trigger, 'getBoundingClientRect').mockReturnValue(new DOMRect(20, window.innerHeight + 1000, 80, 40));
        trigger.click();
        await fixture.whenStable();
        const height = Number.parseFloat(element('[data-slot="popover-content"]').style.getPropertyValue('--available-height'));
        expect(height).toBeGreaterThan(0);
        expect(height).toBeLessThanOrEqual(window.innerHeight - 16);
    });

    it('keeps a focusable disabled button focused without opening the panel', async () => {
        const fixture = TestBed.createComponent(ButtonPopoverHost);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('#popover-disabled-focusable');
        expect(trigger.disabled).toBe(false);
        expect(trigger.getAttribute('aria-disabled')).toBe('true');
        trigger.focus();
        expect(document.activeElement).toBe(trigger);
        trigger.click();
        key(trigger, 'ArrowDown');
        await fixture.whenStable();
        expect(document.querySelector('[data-slot="popover-content"]')).toBeNull();
    });

    it('preserves the button\'s dynamic native type', async () => {
        const fixture = TestBed.createComponent(ButtonPopoverHost);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('#popover-native-type');
        expect(trigger.type).toBe('submit');
        fixture.componentInstance.buttonType.set('reset');
        await fixture.whenStable();
        expect(trigger.type).toBe('reset');
    });

    it('preserves Escape handling and child panel focus when the parent switches sides', async () => {
        const fixture = TestBed.createComponent(NestedPopoverHost);
        await fixture.whenStable();
        element<HTMLButtonElement>('#nested-popover-trigger').click();
        await fixture.whenStable();
        const roots = fixture.debugElement.queryAll(By.directive(UiPopoverComponent))
            .map((item) => item.injector.get(UiPopoverComponent));
        expect(roots.map((root) => root.isOpen())).toEqual([true, true]);

        fixture.componentInstance.above.set(true);
        await fixture.whenStable();
        const child = element<HTMLButtonElement>('#nested-popover-button');
        expect(document.activeElement).toBe(child);
        key(child, 'Escape');
        await fixture.whenStable();

        expect(roots.map((root) => root.isOpen())).toEqual([true, false]);
        expect(document.activeElement).toBe(element('#nested-popover-trigger'));
    });
});

describe('Popover final viewport margins', () => {
    it('keeps an 8 px left margin for a 288 px panel on a narrow screen', () => {
        expect(constrainPopoverPosition(
            { left: 1, top: 100, width: 288, height: 200 },
            { left: 0, top: 0, width: 305, height: 812 },
            8,
        )).toEqual({ x: 7, y: 0 });
    });

    it('accounts for visual viewport offset and shrinkage from the onscreen keyboard', () => {
        expect(constrainPopoverPosition(
            { left: 240, top: 420, width: 288, height: 200 },
            { left: 10, top: 100, width: 390, height: 400 },
            8,
        )).toEqual({ x: -136, y: -128 });
    });

    it('keeps a fitting panel in place and aligns an oversized one to the start edge', () => {
        const viewport = { left: 0, top: 0, width: 320, height: 600 };
        expect(constrainPopoverPosition({ left: 16, top: 50, width: 200, height: 100 }, viewport, 8)).toEqual({ x: 0, y: 0 });
        expect(constrainPopoverPosition({ left: -20, top: -50, width: 500, height: 900 }, viewport, 8)).toEqual({ x: 28, y: 58 });
    });
});
