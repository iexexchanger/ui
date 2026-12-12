import {
    mockVirtualScrollHeight,
    mockVirtualScrollRects,
    settleVirtualScrollLayout,
} from '../../../../tests/helpers/virtual-scroll-layout';
import { ChangeDetectionStrategy, Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiSelectComponent } from '@ui/components/select/select.component';
import { UiSelectContentComponent } from '@ui/components/select/select-content.component';
import { UiSelectTriggerComponent } from '@ui/components/select/select-trigger.component';
import { UiSelectVirtualViewportComponent } from '@ui/components/select/select-virtual-viewport.component';
import type { UiSelectOption } from '@ui/components/select/select.types';
import type { UiListDensity } from '@ui/utils/list-density';

/**
 * Exercise a data-backed Select without a portal or network requests. Keep the full array in the
 * model and render only the visible rows in the viewport.
 */
@Component({
    imports: [UiSelectComponent, UiSelectVirtualViewportComponent],
    template: `
        <input aria-label="Внешний поиск" />
        <ui-select virtualScroll defaultOpen [items]="items()" [density]="density()">
            <ui-select-virtual-viewport (scrolled)="scrollEvents = scrollEvents + 1" />
        </ui-select>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class VirtualViewportHost {
    readonly density = signal<UiListDensity>('default');
    readonly items = signal<readonly UiSelectOption[]>(
        Array.from({ length: 1000 }, (_, index) => ({
            value: `option-${index}`,
            label: `Вариант ${index}`,
        })),
    );
    scrollEvents = 0;
}

/**
 * Wait for CDK range processing and confirmation that the row is visible in the next frame. Use
 * Angular stability for both phases without relying on timed delays.
 *
 * @typeParam T Owner type of the Angular view under test.
 * @param fixture Fixture after the user action.
 */
async function settleViewport<T>(fixture: ComponentFixture<T>): Promise<void> {
    await settleVirtualScrollLayout(fixture);
}

/**
 * Return the viewport's public components and DOM targets.
 */
function viewportContext(fixture: ComponentFixture<VirtualViewportHost>): {
    readonly select: UiSelectComponent;
    readonly controller: UiSelectVirtualViewportComponent;
    readonly viewport: HTMLElement;
    readonly search: HTMLInputElement;
} {
    const select: UiSelectComponent = fixture.debugElement.query(
        By.directive(UiSelectComponent),
    ).componentInstance;
    const controller: UiSelectVirtualViewportComponent = fixture.debugElement.query(
        By.directive(UiSelectVirtualViewportComponent),
    ).componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    const viewport = root.querySelector<HTMLElement>('cdk-virtual-scroll-viewport');
    const search = root.querySelector('input');
    if (!viewport || !search) throw new Error('Missing viewport test targets.');
    return { select, controller, viewport, search };
}

const clientHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight');
const clientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
const scrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');

beforeEach(() => {
    mockVirtualScrollHeight();
    mockVirtualScrollRects();
    // jsdom cannot measure geometry or fire scroll after scrollTo. Supply only these browser
    // behaviors, leaving the CDK strategy and Angular views intact.
    Object.defineProperty(Element.prototype, 'clientHeight', {
        configurable: true,
        get(this: Element): number {
            return this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT'
                ? 240
                : (clientHeight?.get?.call(this) ?? 0);
        },
    });
    Object.defineProperty(Element.prototype, 'clientWidth', {
        configurable: true,
        get(this: Element): number {
            return this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT'
                ? 320
                : (clientWidth?.get?.call(this) ?? 0);
        },
    });
    Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
        configurable: true,
        writable: true,
        value(this: HTMLElement, options: ScrollToOptions | number, y?: number): void {
            if (typeof options === 'number') this.scrollTop = y ?? 0;
            else this.scrollTop = options.top ?? this.scrollTop;
            this.dispatchEvent(new Event('scroll'));
        },
    });
});

afterEach(() => {
    if (clientHeight) Object.defineProperty(Element.prototype, 'clientHeight', clientHeight);
    if (clientWidth) Object.defineProperty(Element.prototype, 'clientWidth', clientWidth);
    if (scrollTo) Object.defineProperty(HTMLElement.prototype, 'scrollTo', scrollTo);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
});

/**
 * Open a full portal where CDK mounts after the initial view render.
 */
@Component({
    imports: [UiSelectComponent, UiSelectContentComponent, UiSelectTriggerComponent],
    template: `
        <ui-select virtualScroll [items]="items" [value]="selected()">
            <ui-select-trigger>Открыть</ui-select-trigger>
            <ui-select-content />
        </ui-select>
    `,
})
class VirtualViewportPortalHost {
    readonly selected = signal<string | null>(null);
    readonly items: readonly UiSelectOption[] = Array.from({ length: 5000 }, (_, index) => ({
        value: `${index}`,
        label: `Пункт ${index}`,
    }));
}

describe('Select virtual viewport DOM bounds and semantics', () => {
    it.each([null, '4500'])(
        'mounts the selected %s and focuses the stable listbox when the portal first opens',
        async (selected) => {
            const fixture = TestBed.createComponent(VirtualViewportPortalHost);
            fixture.componentInstance.selected.set(selected);
            await settleViewport(fixture);
            const root: HTMLElement = fixture.nativeElement;
            root.querySelector('ui-select-trigger button')?.dispatchEvent(
                new MouseEvent('click', { bubbles: true }),
            );
            await settleViewport(fixture);
            const viewport = document.querySelector<HTMLElement>('cdk-virtual-scroll-viewport');
            expect(viewport).not.toBeNull();
            expect(document.activeElement).toBe(viewport);
            expect(viewport?.textContent).toContain(`Пункт ${selected ?? '0'}`);
        },
    );

    it('mounts a subset of the array while preserving the full ARIA set size and item position', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const root: HTMLElement = fixture.nativeElement;
        const options = root.querySelectorAll('[role="option"]');
        expect(options.length).toBeGreaterThan(0);
        expect(options.length).toBeLessThan(40);
        expect(options[0]?.getAttribute('aria-posinset')).toBe('1');
        expect(options[0]?.getAttribute('aria-setsize')).toBe('1000');
        expect(root.querySelector('[role="listbox"]')?.getAttribute('tabindex')).toBe('-1');
    });

    it('keeps the initial CDK range empty on the server', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelectorAll('[role="option"]')).toHaveLength(0);
        expect(root.querySelectorAll('[role="listbox"]')).toHaveLength(1);
    });

    it('mounts the last option before focus and keeps the window size bounded', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, viewport, search } = viewportContext(fixture);
        const last = select.getVirtualOptions().at(-1);
        if (!last) throw new Error('Missing last option.');
        search.focus();
        controller.scrollToItem(last.id, true);
        await settleViewport(fixture);
        const option = document.getElementById(last.id);
        expect(option?.getAttribute('aria-posinset')).toBe('1000');
        expect(option?.getAttribute('aria-setsize')).toBe('1000');
        expect(document.activeElement).toBe(viewport);
        expect(viewport.querySelectorAll('[role="option"]').length).toBeLessThan(40);
    });

    it('preserves a pending focus=true request when syncing the same option with focus=false', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, viewport, search } = viewportContext(fixture);
        const last = select.getVirtualOptions().at(-1);
        if (!last) throw new Error('Missing last option.');
        search.focus();
        controller.scrollToItem(last.id, true);
        controller.scrollToItem(last.id, false);
        await settleViewport(fixture);
        expect(document.activeElement).toBe(viewport);
    });

    it('skips redundant native focus calls while navigating a focused viewport', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, viewport } = viewportContext(fixture);
        const last = select.getVirtualOptions().at(-1);
        if (!last) throw new Error('Missing last option.');
        viewport.focus();
        const nativeFocus = vi.spyOn(viewport, 'focus');

        select.setHighlightedItem(last.id);
        controller.scrollToItem(last.id, true);
        await settleViewport(fixture);

        expect(viewport.getAttribute('aria-activedescendant')).toBe(last.id);
        expect(document.activeElement).toBe(viewport);
        expect(nativeFocus).not.toHaveBeenCalled();
    });

    it('keeps a visible row in place and preserves external focus', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, viewport, search } = viewportContext(fixture);
        const option = select.getVirtualOptions()[1];
        if (!option) throw new Error('The second option is not visible.');
        const before = viewport.scrollTop;
        search.focus();
        controller.scrollToItem(option.id, false);
        await settleViewport(fixture);
        expect(viewport.scrollTop).toBe(before);
        expect(document.activeElement).toBe(search);
    });

    it('shows the row above the scroll button and scrolls to the maximum offset for the last option', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const root: HTMLElement = fixture.nativeElement;
        root.setAttribute('data-ui-select-overlay', 'true');
        for (const direction of ['up', 'down']) {
            const affordance = document.createElement('div');
            affordance.setAttribute('data-slot', `select-scroll-${direction}-button`);
            affordance.style.height = '24px';
            root.appendChild(affordance);
        }
        const { select, controller, viewport } = viewportContext(fixture);
        const sixth = select.getVirtualOptions()[5];
        const last = select.getVirtualOptions().at(-1);
        if (!sixth || !last) throw new Error('Missing test options.');
        controller.scrollToItem(sixth.id, false);
        await settleViewport(fixture);
        expect(viewport.scrollTop).toBe(12);
        controller.scrollToItem(last.id, false);
        await settleViewport(fixture);
        expect(viewport.scrollTop).toBe(1000 * 38 - 240);
    });

    it('keeps focus in place with focus=false and replaces stale requests with newer ones', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, viewport, search } = viewportContext(fixture);
        const options = select.getVirtualOptions();
        const first = options[0];
        const last = options.at(-1);
        if (!first || !last) throw new Error('Too few options for this scenario.');
        search.focus();
        controller.scrollToItem(last.id, true);
        controller.scrollToItem(first.id, false);
        await settleViewport(fixture);
        expect(document.activeElement).toBe(search);
        expect(viewport.contains(document.getElementById(first.id))).toBe(true);
        expect(document.getElementById(last.id)).toBeNull();
    });

    it('cancels pending focus when an option disappears and updates the total result count', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, viewport, search } = viewportContext(fixture);
        const last = select.getVirtualOptions().at(-1);
        if (!last) throw new Error('Missing last option.');
        search.focus();
        controller.scrollToItem(last.id, true);
        fixture.componentInstance.items.set([{ value: 'only', label: 'Единственный результат' }]);
        await settleViewport(fixture);
        expect(document.activeElement).toBe(search);
        expect(viewport.querySelectorAll('[role="option"]')).toHaveLength(1);
        expect(viewport.querySelector('[role="option"]')?.getAttribute('aria-setsize')).toBe('1');
    });

    it('keeps listbox focus during manual scrolling and clears ARIA references to cached detached nodes', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { viewport } = viewportContext(fixture);
        viewport.focus();
        viewport.scrollTo({ top: 500 * 38 });
        await settleViewport(fixture);
        expect(document.activeElement).toBe(viewport);
        const activeId = viewport.getAttribute('aria-activedescendant');
        expect(activeId === null || viewport.contains(document.getElementById(activeId))).toBe(
            true,
        );
        expect(viewport.querySelectorAll('[role="option"]').length).toBeLessThan(40);
    });

    it('keeps the active option visible as row density increases', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, viewport } = viewportContext(fixture);
        const option = select.getVirtualOptions()[5];
        if (!option) throw new Error('Missing sixth option.');
        viewport.focus();
        select.setHighlightedItem(option.id);
        await settleViewport(fixture);
        expect(viewport.scrollTop).toBe(0);
        fixture.componentInstance.density.set('comfortable');
        await settleViewport(fixture);
        expect(viewport.scrollTop).toBe(48);
        expect(document.activeElement).toBe(viewport);
    });

    it('retains the previous visible end after a native clamp before geometry updates', async () => {
        let viewportHeight = 240;
        Object.defineProperty(Element.prototype, 'clientHeight', {
            configurable: true,
            /**
             * Simulate a CSS height change before ResizeObserver fires and CDK updates itemSize.
             * The CDK strategy still calculates the range and renders rows.
             */
            get(this: Element): number {
                return this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT'
                    ? viewportHeight
                    : (clientHeight?.get?.call(this) ?? 0);
            },
        });
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, viewport } = viewportContext(fixture);
        const last = select.getVirtualOptions().at(-1);
        if (!last) throw new Error('Missing last option.');
        select.setHighlightedItem(last.id);
        controller.scrollToItem(last.id, true);
        await settleViewport(fixture);
        expect(viewport.scrollTop).toBe(1000 * 38 - 240);

        // Increasing rem expands the viewport before CDK adjusts its spacer. The browser clamps the
        // old offset to the end of the previous content.
        viewportHeight = 360;
        viewport.scrollTop = 1000 * 38 - viewportHeight;
        viewport.dispatchEvent(new Event('scroll'));
        fixture.componentInstance.density.set('comfortable');
        await settleViewport(fixture);

        expect(viewport.scrollTop).toBe(1000 * 48 - viewportHeight);
        expect(viewport.getAttribute('aria-activedescendant')).toBe(last.id);
        expect(document.activeElement).toBe(viewport);
    });

    it('keeps End pending until ResizeObserver reports the new CSS layout instead of accepting a stale row', async () => {
        let viewportHeight = 240;
        let notifyResize = (): void => {};
        /**
         * Delay only the browser's resize notification. CDK can mount the old range between native
         * clamping and the next CSS measurement.
         */
        class DeferredResizeObserver implements ResizeObserver {
            /**
             * Allow explicit notification delivery after the intermediate render.
             */
            constructor(callback: ResizeObserverCallback) {
                notifyResize = (): void => callback([], this);
            }
            /**
             * The target already has controlled dimensions in the jsdom layout fixture.
             */
            observe(): void {}
            /**
             * Release test DOM references when observation ends.
             */
            unobserve(): void {}
            /**
             * Disable deferred delivery after viewport teardown.
             */
            disconnect(): void {
                notifyResize = (): void => {};
            }
        }
        vi.stubGlobal('ResizeObserver', DeferredResizeObserver);
        Object.defineProperty(Element.prototype, 'clientHeight', {
            configurable: true,
            /**
             * Return the updated height before ResizeObserver fires.
             */
            get(this: Element): number {
                return this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT'
                    ? viewportHeight
                    : (clientHeight?.get?.call(this) ?? 0);
            },
        });
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, viewport } = viewportContext(fixture);
        const root: HTMLElement = fixture.nativeElement;
        const probe = root.querySelector<HTMLElement>('.ui-select-virtual-row-probe');
        if (!probe) throw new Error('Missing target for measuring CSS row height.');
        const last = select.getVirtualOptions().at(-1);
        if (!last) throw new Error('Missing last option.');
        let deferNativeScroll = true;
        // Deliver native scroll after the rem change, as a browser would.
        vi.spyOn(viewport, 'scrollTo').mockImplementation(
            (options: ScrollToOptions | number, y?: number): void => {
                viewport.scrollTop =
                    typeof options === 'number' ? (y ?? 0) : (options.top ?? viewport.scrollTop);
                if (!deferNativeScroll) viewport.dispatchEvent(new Event('scroll'));
            },
        );
        viewport.focus();
        select.setHighlightedItem(last.id);
        controller.scrollToItem(last.id, true);
        await fixture.whenStable();
        expect(viewport.scrollTop).toBe(1000 * 38 - 240);

        viewportHeight = 360;
        probe.style.height = '57px';
        viewport.scrollTop = 1000 * 38 - viewportHeight;
        deferNativeScroll = false;
        viewport.dispatchEvent(new Event('scroll'));
        await settleViewport(fixture);
        notifyResize();
        await settleViewport(fixture);

        expect(viewport.scrollTop).toBe(1000 * 57 - viewportHeight);
        expect(viewport.getAttribute('aria-activedescendant')).toBe(last.id);
        expect(document.activeElement).toBe(viewport);
    });

    it('avoids returning to the old highlight when density changes after manual scrolling', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { viewport } = viewportContext(fixture);
        viewport.focus();
        viewport.scrollTo({ top: 500 * 38 });
        await settleViewport(fixture);
        fixture.componentInstance.density.set('comfortable');
        await settleViewport(fixture);
        expect(viewport.scrollTop).toBe(500 * 38);
        expect(document.activeElement).toBe(viewport);
    });

    it('updates row spacing on density changes and notifies the scroll buttons', async () => {
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { viewport } = viewportContext(fixture);
        const before = fixture.componentInstance.scrollEvents;
        fixture.componentInstance.density.set('comfortable');
        await settleViewport(fixture);
        const row = viewport.querySelector<HTMLElement>('.ui-select-virtual-row');
        expect(row?.style.height).toBe('48px');
        expect(fixture.componentInstance.scrollEvents).toBeGreaterThan(before);
    });

    it('disconnects ResizeObserver and prevents focus after teardown', async () => {
        const disconnect = vi.fn();
        /**
         * Replace only the resize event source and preserve the observer lifecycle.
         */
        class TestResizeObserver implements ResizeObserver {
            /**
             * Register a test target without browser geometry.
             */
            observe(): void {}
            /**
             * Detach a single test target.
             */
            unobserve(): void {}
            /**
             * Track full observer cleanup.
             */
            disconnect(): void {
                disconnect();
            }
        }
        vi.stubGlobal('ResizeObserver', TestResizeObserver);
        const fixture = TestBed.createComponent(VirtualViewportHost);
        await settleViewport(fixture);
        const { select, controller, search } = viewportContext(fixture);
        const last = select.getVirtualOptions().at(-1);
        if (!last) throw new Error('Missing last option.');
        search.focus();
        controller.scrollToItem(last.id, true);
        fixture.destroy();
        await settleViewport(fixture);
        expect(disconnect).toHaveBeenCalledTimes(1);
        expect(document.activeElement).not.toBe(document.getElementById(last.id));
    });
});
