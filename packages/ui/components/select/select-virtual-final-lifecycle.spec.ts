import {
    mockVirtualScrollHeight,
    mockVirtualScrollRects,
    settleVirtualScrollLayout,
} from '../../../../tests/helpers/virtual-scroll-layout';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption } from '@ui/components/select';

/**
 * Check focus ownership while a distant option waits to mount. Open search manually and keep the
 * real CDK and portal in use.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <ui-select virtualScroll searchable [items]="items">
            <ui-select-trigger id="final-lifecycle-trigger" aria-label="Виртуальные варианты">
                <ui-select-value />
            </ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false" [searchAutoFocus]="false" />
        </ui-select>
    `,
})
class VirtualFocusLifecycleHost {
    readonly items: readonly UiSelectOption[] = Array.from({ length: 5000 }, (_, index) => ({
        value: String(index),
        label: `Вариант ${index}`,
    }));
}

/**
 * Find a required native target in the document or open portal.
 *
 * @typeParam T Native type of the expected element.
 * @param selector Selector for a unique element in the fixture.
 * @returns The matching document element.
 */
function focusTarget<T extends HTMLElement>(selector: string): T {
    const target = document.querySelector<T>(selector);
    if (!target) throw new Error(`No focus target matches ${selector}.`);
    return target;
}

/**
 * Wait for CDK scroll processing and a separate DOM geometry check.
 *
 * @param fixture Fixture after the user action.
 */
async function settleFocus(fixture: ComponentFixture<VirtualFocusLifecycleHost>): Promise<void> {
    await settleVirtualScrollLayout(fixture);
}

/**
 * Send a cancelable key to the current interaction target.
 *
 * @param target Native listbox or search input.
 * @param key Browser key name.
 * @param shiftKey Whether Tab navigates backward.
 */
function focusKey(target: HTMLElement, key: string, shiftKey = false): void {
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key, shiftKey, bubbles: true, cancelable: true }),
    );
}

/**
 * Open a portal and wait for the stable listbox to receive initial focus.
 *
 * @returns The fixture and two eligible focus targets in the popup.
 */
async function openFocusScene(): Promise<{
    fixture: ComponentFixture<VirtualFocusLifecycleHost>;
    list: HTMLElement;
    search: HTMLInputElement;
}> {
    const fixture = TestBed.createComponent(VirtualFocusLifecycleHost);
    await settleFocus(fixture);
    focusTarget<HTMLButtonElement>('#final-lifecycle-trigger').click();
    await settleFocus(fixture);
    const list = focusTarget<HTMLElement>('[role="listbox"]');
    const search = focusTarget<HTMLInputElement>('[data-ui-select-search-input]');
    expect(document.activeElement).toBe(list);
    return { fixture, list, search };
}

/**
 * Check that the logical ARIA target is already mounted in the CDK window.
 *
 * @param owner Search input or stable listbox with an active descendant.
 * @param label Full label of the expected option.
 */
function expectFocusedOption(owner: HTMLElement, label: string): void {
    const id = owner.getAttribute('aria-activedescendant');
    expect(id).toBeTruthy();
    const option = id ? document.getElementById(id) : null;
    expect(option?.getAttribute('role')).toBe('option');
    expect(option?.textContent?.trim()).toBe(label);
    expect(document.activeElement).toBe(owner);
}

const nativeClientHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')?.get;

/**
 * Supply the layout missing in jsdom and leave range calculations to CDK.
 *
 * @returns A 20rem list height or the native height of any other element.
 */
function focusViewportHeight(this: HTMLElement): number {
    if (this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT') return 320;
    const height: unknown = nativeClientHeight?.call(this);
    return typeof height === 'number' ? height : 0;
}

/**
 * Simulate native scroll offset updates and scroll events in jsdom. CDK still creates views and
 * computes the virtual range.
 *
 * @param optionsOrX Scroll options or horizontal coordinate.
 * @param y Vertical coordinate for the numeric overload.
 */
function focusViewportScroll(
    this: HTMLElement,
    optionsOrX?: ScrollToOptions | number,
    y?: number,
): void {
    const top =
        typeof optionsOrX === 'number'
            ? (y ?? this.scrollTop)
            : (optionsOrX?.top ?? this.scrollTop);
    const left =
        typeof optionsOrX === 'number' ? optionsOrX : (optionsOrX?.left ?? this.scrollLeft);
    const changed = top !== this.scrollTop || left !== this.scrollLeft;
    this.scrollTop = top;
    this.scrollLeft = left;
    if (changed) {
        queueMicrotask(() => {
            if (this.isConnected) this.dispatchEvent(new Event('scroll'));
        });
    }
}

/**
 * Pause future frames only after the initial portal settles. Each delivery runs the current queue
 * and the Angular render it schedules. Leave the confirmation frame pending for the next explicit
 * action.
 *
 * @param fixture Open, stable fixture.
 * @returns Browser frame queue and a helper to run exactly one scheduling phase.
 */
function controlFocusFrames(fixture: ComponentFixture<VirtualFocusLifecycleHost>): {
    readonly pending: () => number;
    readonly deliver: () => Promise<void>;
} {
    const frames = new Map<number, FrameRequestCallback>();
    let nextId = 0;
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation((callback) => {
        const id = ++nextId;
        frames.set(id, callback);
        return id;
    });
    vi.spyOn(window, 'cancelAnimationFrame').mockImplementation((id) => {
        frames.delete(id);
    });
    return {
        pending: (): number => frames.size,
        /**
         * Run previously scheduled callbacks without advancing to newly requested frames.
         */
        deliver: async (): Promise<void> => {
            const callbacks = [...frames.values()];
            frames.clear();
            for (const callback of callbacks) callback(performance.now());
            await fixture.whenStable();
        },
    };
}

describe('Virtual Select latest focus intent', () => {
    beforeEach(() => {
        mockVirtualScrollHeight();
        mockVirtualScrollRects();
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
            focusViewportHeight,
        );
        vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(focusViewportScroll);
    });

    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('mounts a distant option on End and keeps focus on the viewport', async () => {
        const { fixture, list } = await openFocusScene();
        focusKey(list, 'End');
        await settleFocus(fixture);
        expectFocusedOption(list, 'Вариант 4999');
    });

    it('moves focus from manual search to the viewport on Tab after mounting', async () => {
        const { fixture, list, search } = await openFocusScene();
        focusKey(list, 'Tab', true);
        await settleFocus(fixture);
        expect(document.activeElement).toBe(search);
        focusKey(search, 'Tab');
        await settleFocus(fixture);
        expectFocusedOption(list, 'Вариант 0');
    });

    it('prioritizes a later explicit search focus over a pending End', async () => {
        const { fixture, list, search } = await openFocusScene();
        focusKey(list, 'End');
        search.focus();
        await settleFocus(fixture);
        expectFocusedOption(search, 'Вариант 4999');
    });

    it.each(['wheel', 'touchstart'] as const)(
        'cancels a pending End on manual %s input before geometry confirmation',
        async (intent) => {
            const { fixture, list } = await openFocusScene();
            const frames = controlFocusFrames(fixture);
            focusKey(list, 'End');
            await fixture.whenStable();
            await frames.deliver();
            expect(frames.pending()).toBeGreaterThan(0);

            list.dispatchEvent(
                intent === 'wheel'
                    ? new WheelEvent('wheel', { deltaY: -320, bubbles: true })
                    : new Event('touchstart', { bubbles: true }),
            );
            list.scrollTop = 0;
            list.dispatchEvent(new Event('scroll'));
            await fixture.whenStable();
            // CDK updates the window after manual scrolling. The next frame must not restore the
            // old End target or focus a recycled row.
            await frames.deliver();
            await frames.deliver();
            expect(list.scrollTop).toBe(0);
            expect(document.activeElement).toBe(list);
            expect(list.getAttribute('aria-activedescendant')).toBeNull();
        },
    );

    it.each(['close', 'destroy'] as const)(
        '%s cancels pending stabilization without a late scroll or focus change',
        async (action) => {
            const { fixture, list } = await openFocusScene();
            const frames = controlFocusFrames(fixture);
            focusKey(list, 'End');
            await fixture.whenStable();
            await frames.deliver();
            expect(frames.pending()).toBeGreaterThan(0);
            // The jsdom scrollTo prototype stub may retain calls from opening. Start tracking this
            // assertion just before cleanup.
            const scroll = vi.spyOn(list, 'scrollTo').mockClear();
            const focus = vi.spyOn(list, 'focus').mockClear();

            if (action === 'close') {
                focusKey(list, 'Escape');
                await fixture.whenStable();
            } else {
                fixture.destroy();
            }
            await frames.deliver();
            await frames.deliver();
            expect(scroll).not.toHaveBeenCalled();
            expect(focus).not.toHaveBeenCalled();
            expect(document.activeElement).not.toBe(list);
            if (action === 'close') {
                expect(focusTarget('#final-lifecycle-trigger').getAttribute('aria-expanded')).toBe(
                    'false',
                );
            } else {
                expect(frames.pending()).toBe(0);
            }
        },
    );
});
