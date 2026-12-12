import {
    mockVirtualScrollHeight,
    mockVirtualScrollRects,
    settleVirtualScrollLayout,
} from '../../../../tests/helpers/virtual-scroll-layout';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectChangeEvent, UiSelectOption, UiSelectValue } from '@ui/components/select';

/**
 * Create a data source whose last items fall outside the initial window. Use string values as in a
 * regular Select.
 *
 * @returns 5,000 options in observable data order.
 */
function keyboardOptions(): readonly UiSelectOption[] {
    return Array.from({ length: 5000 }, (_, index) => ({
        value: String(index),
        label: `Вариант ${index}`,
    }));
}

/**
 * Use only public data, models, and an empty Content in virtual Select. Check focus, input, ARIA,
 * and cancellation in the overlay DOM. Omit projected UiSelectItem instances so they cannot mask
 * missing virtual rendering.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <button id="virtual-keyboard-before">Перед выбором</button>
        <ui-select
            virtualScroll
            [items]="options()"
            [searchable]="searchable()"
            [multiple]="multiple()"
            [loopFocus]="loop()"
            [(open)]="opened"
            [(value)]="value"
            (valueChangeDetails)="guardSelection($event)"
        >
            <ui-select-trigger id="virtual-keyboard-trigger" aria-label="Виртуальные варианты">
                <ui-select-value />
            </ui-select-trigger>
            <ui-select-content
                [alignItemWithTrigger]="false"
                [searchAutoFocus]="searchAutoFocus()"
            />
        </ui-select>
        <button id="virtual-keyboard-after">После выбора</button>
    `,
})
class VirtualKeyboardHost {
    readonly options = signal(keyboardOptions());
    readonly value = signal<UiSelectValue>(null);
    readonly opened = signal(false);
    readonly searchable = signal(false);
    readonly searchAutoFocus = signal(true);
    readonly multiple = signal(false);
    readonly loop = signal(true);
    readonly cancelSelection = signal(false);
    readonly changeRequests = signal(0);

    /**
     * Observe the public request and reject it before the model changes if canceled.
     *
     * @param details Cancelable user change to Select.
     */
    guardSelection(details: UiSelectChangeEvent): void {
        this.changeRequests.update((count) => count + 1);
        if (this.cancelSelection()) {
            details.cancel();
        }
    }
}

/**
 * Find a required native element in the document or its portals.
 *
 * @param selector Selector for the element under test.
 * @returns The matching HTML element.
 * @throws If the public part of the virtual Select is unmounted.
 */
function virtualKeyboardElement<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) {
        throw new Error(`No virtual Select element matches ${selector}.`);
    }
    return element;
}

/**
 * Find a mounted option by its visible label without reading the private registry.
 *
 * @param label Full label of the logical option.
 * @returns The option button in the current virtual window.
 * @throws If navigation did not mount the requested option.
 */
function virtualKeyboardOption(label: string): HTMLButtonElement {
    const option = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]')).find(
        (element) => element.textContent?.trim() === label,
    );
    if (!option) {
        throw new Error(`No option in the virtual window has the label ${label}.`);
    }
    return option;
}

/**
 * Dispatch a cancelable keyboard event to the trigger, search field, or list.
 *
 * @param target Native target of the current interaction.
 * @param key Key name.
 * @param options Additional IME and modifier flags.
 * @returns The dispatched event for checking the browser's default action.
 */
function virtualKeyboardKey(
    target: HTMLElement,
    key: string,
    options: KeyboardEventInit = {},
): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...options,
    });
    target.dispatchEvent(event);
    return event;
}

/**
 * Require a nonempty, bounded window of rows. An empty DOM cannot demonstrate virtualization of
 * 5,000 options.
 */
function expectMountedVirtualWindow(): void {
    const count = document.querySelectorAll('[role="option"]').length;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThan(100);
}

/**
 * Supply only the native scrollTo behavior missing in jsdom. Replace the shared no-op with
 * scrollTop updates and scroll events. CDK still computes the virtual range and mounts rows.
 *
 * @param optionsOrX Native scroll options or horizontal coordinate.
 * @param y Vertical coordinate for the numeric scrollTo overload.
 */
function scrollVirtualElement(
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
    const changed = this.scrollTop !== top || this.scrollLeft !== left;
    this.scrollTop = top;
    this.scrollLeft = left;
    if (changed) {
        queueMicrotask(() => {
            if (this.isConnected) {
                this.dispatchEvent(new Event('scroll'));
            }
        });
    }
}

const nativeClientHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight')?.get;

/**
 * Supply layout only for the virtual viewport in jsdom. Use 20rem at a 16 px base, capped by the
 * CSS height for short search results. Leave row ranges, scroll offsets, and view creation to CDK.
 *
 * @returns Viewport height or the unchanged native height of another element.
 */
function virtualClientHeight(this: HTMLElement): number {
    if (this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT' && this.getAttribute('role') === 'listbox') {
        const pixels = this.style.height.match(/,\s*([\d.]+)px\)/)?.[1];
        return pixels ? Math.min(320, Number(pixels)) : 320;
    }
    const height: unknown = nativeClientHeight?.call(this);
    return typeof height === 'number' ? height : 0;
}

/**
 * Wait for Angular, the CDK frame after scrolling, and the visibility confirmation frame. Use
 * whenStable for the notified zoneless view so a manual detectChanges call cannot mask a missing
 * notification.
 *
 * @param fixture Virtual Select owner after the user action.
 */
async function settleVirtualKeyboard(
    fixture: ComponentFixture<VirtualKeyboardHost>,
): Promise<void> {
    await settleVirtualScrollLayout(fixture);
}

/**
 * Open the component with a regular press and wait for the zoneless render.
 *
 * @param fixture Owner fixture with the test options already set.
 * @returns The actual listbox that receives navigation keys.
 */
async function openVirtualKeyboard(
    fixture: ComponentFixture<VirtualKeyboardHost>,
): Promise<HTMLElement> {
    await settleVirtualKeyboard(fixture);
    virtualKeyboardElement<HTMLButtonElement>('#virtual-keyboard-trigger').click();
    await settleVirtualKeyboard(fixture);
    return virtualKeyboardElement('[role="listbox"]');
}

/**
 * Verify the accessible association with the active option in the current virtual window. The
 * stable viewport or search input keeps DOM focus because CDK may remove the row on manual scroll.
 *
 * @param owner Focused listbox or combobox input.
 * @param label Label of the expected logical option.
 */
function expectMountedActiveDescendant(owner: HTMLElement, label: string): void {
    const id = owner.getAttribute('aria-activedescendant');
    expect(id).toBeTruthy();
    const option = id ? document.getElementById(id) : null;
    expect(option).toBe(virtualKeyboardOption(label));
    expect(option?.getAttribute('role')).toBe('option');
    expect(document.activeElement).toBe(owner);
}

describe('Select keyboard interaction across 5,000 virtual options', () => {
    beforeEach(() => {
        mockVirtualScrollHeight();
        mockVirtualScrollRects();
        vi.spyOn(HTMLElement.prototype, 'scrollTo').mockImplementation(scrollVirtualElement);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(
            virtualClientHeight,
        );
    });
    afterEach(() => vi.restoreAllMocks());

    it('renders a bounded window and links the listbox to its trigger', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        const list = await openVirtualKeyboard(fixture);

        expectMountedVirtualWindow();
        expect(list.getAttribute('aria-labelledby')).toBe('virtual-keyboard-trigger');
        expect(virtualKeyboardOption('Вариант 0').getAttribute('aria-posinset')).toBe('1');
        expect(virtualKeyboardOption('Вариант 0').getAttribute('aria-setsize')).toBe('5000');
        expect(virtualKeyboardOption('Вариант 0').tabIndex).toBe(-1);
        expectMountedActiveDescendant(list, 'Вариант 0');
    });

    it.each(['empty', 'disabled'] as const)(
        'keeps viewport focus and allows tabbing out when no options are available for %s',
        async (state) => {
            const fixture = TestBed.createComponent(VirtualKeyboardHost);
            fixture.componentInstance.options.update((options) =>
                state === 'empty' ? [] : options.map((option) => ({ ...option, disabled: true })),
            );
            const list = await openVirtualKeyboard(fixture);

            expect(document.activeElement).toBe(list);
            expect(list.getAttribute('aria-activedescendant')).toBeNull();
            expect(fixture.componentInstance.opened()).toBe(true);
            if (state === 'empty') {
                expect(document.querySelector('[role="option"]')).toBeNull();
            } else {
                expectMountedVirtualWindow();
                expect(
                    Array.from(list.querySelectorAll<HTMLButtonElement>('[role="option"]')).every(
                        (option) => option.disabled,
                    ),
                ).toBe(true);
            }

            virtualKeyboardKey(list, 'Tab');
            await settleVirtualKeyboard(fixture);

            expect(document.activeElement).toBe(virtualKeyboardElement('#virtual-keyboard-after'));
            expect(fixture.componentInstance.opened()).toBe(false);
            expect(fixture.componentInstance.value()).toBeNull();
            expect(fixture.componentInstance.changeRequests()).toBe(0);
        },
    );

    it('mounts the last option on End and returns to the first on Home while preserving viewport focus', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        const list = await openVirtualKeyboard(fixture);
        virtualKeyboardKey(list, 'End');
        await settleVirtualKeyboard(fixture);
        const last = virtualKeyboardOption('Вариант 4999');
        expectMountedActiveDescendant(list, 'Вариант 4999');
        expect(last.getAttribute('aria-posinset')).toBe('5000');
        expect(last.getAttribute('aria-setsize')).toBe('5000');
        expectMountedVirtualWindow();

        virtualKeyboardKey(list, 'Home');
        await settleVirtualKeyboard(fixture);

        const first = virtualKeyboardOption('Вариант 0');
        expectMountedActiveDescendant(list, 'Вариант 0');
        expect(first.getAttribute('aria-posinset')).toBe('1');
        expectMountedVirtualWindow();
    });

    it('opens at selected item 4500 and displays its label before the first mount', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.value.set('4500');
        await settleVirtualKeyboard(fixture);
        expect(virtualKeyboardElement('#virtual-keyboard-trigger').textContent).toContain(
            'Вариант 4500',
        );
        expect(document.querySelector('[role="option"]')).toBeNull();

        const list = await openVirtualKeyboard(fixture);

        const selected = virtualKeyboardOption('Вариант 4500');
        expect(selected.getAttribute('aria-selected')).toBe('true');
        expect(selected.getAttribute('aria-posinset')).toBe('4501');
        expectMountedActiveDescendant(list, 'Вариант 4500');
        expectMountedVirtualWindow();
    });

    it.each(['ArrowDown', 'ArrowUp', 'Enter', ' '])(
        'opens with %j and keeps search autofocus at selected item 4500',
        async (key) => {
            const fixture = TestBed.createComponent(VirtualKeyboardHost);
            fixture.componentInstance.searchable.set(true);
            fixture.componentInstance.value.set('4500');
            await settleVirtualKeyboard(fixture);
            const trigger = virtualKeyboardElement<HTMLButtonElement>('#virtual-keyboard-trigger');
            trigger.focus();

            virtualKeyboardKey(trigger, key);
            await settleVirtualKeyboard(fixture);

            const search = virtualKeyboardElement<HTMLInputElement>(
                '[data-ui-select-search-input]',
            );
            expectMountedActiveDescendant(search, 'Вариант 4500');
            expectMountedVirtualWindow();
            expect(fixture.componentInstance.opened()).toBe(true);
            expect(fixture.componentInstance.value()).toBe('4500');
            expect(fixture.componentInstance.changeRequests()).toBe(0);
        },
    );

    it('preserves viewport focus on keyboard open with manual search', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.searchable.set(true);
        fixture.componentInstance.searchAutoFocus.set(false);
        fixture.componentInstance.value.set('4500');
        await settleVirtualKeyboard(fixture);
        const trigger = virtualKeyboardElement<HTMLButtonElement>('#virtual-keyboard-trigger');
        trigger.focus();

        virtualKeyboardKey(trigger, 'ArrowDown');
        await settleVirtualKeyboard(fixture);

        const list = virtualKeyboardElement('[role="listbox"]');
        expectMountedActiveDescendant(list, 'Вариант 4500');
        expect(fixture.componentInstance.value()).toBe('4500');
    });

    it('mounts a distant result on closed multiselect typeahead while keeping search autofocus', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.searchable.set(true);
        fixture.componentInstance.multiple.set(true);
        fixture.componentInstance.value.set([]);
        fixture.componentInstance.options.update((options) =>
            options.map((option) =>
                option.value === '4999' ? { ...option, label: 'Zebra target' } : option,
            ),
        );
        await settleVirtualKeyboard(fixture);
        const trigger = virtualKeyboardElement<HTMLButtonElement>('#virtual-keyboard-trigger');
        trigger.focus();

        virtualKeyboardKey(trigger, 'z');
        await settleVirtualKeyboard(fixture);

        const search = virtualKeyboardElement<HTMLInputElement>('[data-ui-select-search-input]');
        expectMountedActiveDescendant(search, 'Zebra target');
        expectMountedVirtualWindow();
        expect(fixture.componentInstance.opened()).toBe(true);
        expect(fixture.componentInstance.value()).toEqual([]);
        expect(fixture.componentInstance.changeRequests()).toBe(0);
        virtualKeyboardKey(search, 'Enter');
        await settleVirtualKeyboard(fixture);
        expect(fixture.componentInstance.value()).toEqual(['4999']);
        expect(document.activeElement).toBe(search);
    });

    it('searches the full data set and preserves an existing active descendant when clearing the filter', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.searchable.set(true);
        await openVirtualKeyboard(fixture);
        const search = virtualKeyboardElement<HTMLInputElement>('[data-ui-select-search-input]');

        search.value = 'Вариант 4999';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await settleVirtualKeyboard(fixture);

        expect(document.querySelectorAll('[role="option"]')).toHaveLength(1);
        expectMountedActiveDescendant(search, 'Вариант 4999');
        expect(virtualKeyboardOption('Вариант 4999').getAttribute('aria-posinset')).toBe('1');
        expect(virtualKeyboardOption('Вариант 4999').getAttribute('aria-setsize')).toBe('1');

        search.value = 'Нет такого варианта';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await settleVirtualKeyboard(fixture);
        expect(document.querySelector('[role="option"]')).toBeNull();
        expect(search.getAttribute('aria-activedescendant')).toBeNull();

        search.value = '';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await settleVirtualKeyboard(fixture);
        expectMountedVirtualWindow();
        expectMountedActiveDescendant(search, 'Вариант 0');
    });

    it('skips disabled options at the ends of the data set but counts them in ARIA positions', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.options.update((options) =>
            options.map((option) => ({
                ...option,
                disabled: option.value === '0' || option.value === '4999',
            })),
        );
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();
        expectMountedActiveDescendant(list, 'Вариант 1');
        expect(virtualKeyboardOption('Вариант 1').getAttribute('aria-posinset')).toBe('2');

        virtualKeyboardKey(list, 'End');
        await settleVirtualKeyboard(fixture);

        const lastEnabled = virtualKeyboardOption('Вариант 4998');
        expectMountedActiveDescendant(list, 'Вариант 4998');
        expect(lastEnabled.getAttribute('aria-posinset')).toBe('4999');
        expect(lastEnabled.getAttribute('aria-setsize')).toBe('5000');
        virtualKeyboardKey(list, 'Enter');
        await settleVirtualKeyboard(fixture);
        expect(fixture.componentInstance.value()).toBe('4998');
    });

    it('stops at both ends with loopFocus=false even beyond the initial window', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.loop.set(false);
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();
        virtualKeyboardKey(list, 'ArrowUp');
        await settleVirtualKeyboard(fixture);
        expectMountedActiveDescendant(list, 'Вариант 0');
        virtualKeyboardKey(list, 'End');
        await settleVirtualKeyboard(fixture);
        virtualKeyboardKey(list, 'ArrowDown');
        await settleVirtualKeyboard(fixture);
        expectMountedActiveDescendant(list, 'Вариант 4999');
    });

    it('wraps between the first and last logical options during regular navigation', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();

        virtualKeyboardKey(list, 'ArrowUp');
        await settleVirtualKeyboard(fixture);
        expectMountedActiveDescendant(list, 'Вариант 4999');
        virtualKeyboardKey(list, 'ArrowDown');
        await settleVirtualKeyboard(fixture);
        expectMountedActiveDescendant(list, 'Вариант 0');
    });

    it('keeps the value, open state, and focus when selection of the last item is canceled', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.value.set('0');
        fixture.componentInstance.cancelSelection.set(true);
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();
        virtualKeyboardKey(list, 'End');
        await settleVirtualKeyboard(fixture);
        virtualKeyboardKey(list, 'Enter');
        await settleVirtualKeyboard(fixture);

        expect(fixture.componentInstance.value()).toBe('0');
        expect(fixture.componentInstance.changeRequests()).toBe(1);
        expect(fixture.componentInstance.opened()).toBe(true);
        expectMountedActiveDescendant(list, 'Вариант 4999');
        fixture.componentInstance.cancelSelection.set(false);
        await settleVirtualKeyboard(fixture);
        virtualKeyboardKey(list, 'Enter');
        await settleVirtualKeyboard(fixture);
        expect(fixture.componentInstance.value()).toBe('4999');
        expect(fixture.componentInstance.opened()).toBe(false);
        expect(document.activeElement).toBe(virtualKeyboardElement('#virtual-keyboard-trigger'));
    });

    it('toggles choices across windows in multiselect mode without closing or losing earlier selections', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.multiple.set(true);
        fixture.componentInstance.value.set([]);
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();

        virtualKeyboardKey(list, 'End');
        await settleVirtualKeyboard(fixture);
        virtualKeyboardKey(list, 'Enter');
        await settleVirtualKeyboard(fixture);
        expect(fixture.componentInstance.value()).toEqual(['4999']);
        expect(fixture.componentInstance.opened()).toBe(true);
        virtualKeyboardKey(list, 'Home');
        await settleVirtualKeyboard(fixture);
        virtualKeyboardKey(list, 'Enter');
        await settleVirtualKeyboard(fixture);
        expect(fixture.componentInstance.value()).toEqual(['4999', '0']);
        virtualKeyboardKey(list, 'End');
        await settleVirtualKeyboard(fixture);
        const last = virtualKeyboardOption('Вариант 4999');
        expect(last.getAttribute('aria-selected')).toBe('true');
        virtualKeyboardKey(list, 'Enter');
        await settleVirtualKeyboard(fixture);
        expect(fixture.componentInstance.value()).toEqual(['0']);
        expect(fixture.componentInstance.opened()).toBe(true);
    });

    it.each([
        { label: 'Control', options: { ctrlKey: true } },
        { label: 'Meta', options: { metaKey: true } },
        { label: 'Alt', options: { altKey: true } },
        { label: 'IME', options: { isComposing: true } },
        { label: 'IME keyCode 229', options: { keyCode: 229 } },
    ])('preserves virtual selection and highlight on $label in the search field', async ({ options }) => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.searchable.set(true);
        fixture.componentInstance.value.set('0');
        await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();
        const search = virtualKeyboardElement<HTMLInputElement>('[data-ui-select-search-input]');
        virtualKeyboardKey(search, 'ArrowDown');
        await settleVirtualKeyboard(fixture);
        expectMountedActiveDescendant(search, 'Вариант 1');
        const activeId = search.getAttribute('aria-activedescendant');

        const arrow = virtualKeyboardKey(search, 'ArrowDown', options);
        const enter = virtualKeyboardKey(search, 'Enter', options);
        await settleVirtualKeyboard(fixture);

        expect(fixture.componentInstance.value()).toBe('0');
        expect(fixture.componentInstance.changeRequests()).toBe(0);
        expect(fixture.componentInstance.opened()).toBe(true);
        expect(arrow.defaultPrevented).toBe(false);
        expect(enter.defaultPrevented).toBe(false);
        expect(search.getAttribute('aria-activedescendant')).toBe(activeId);
        expectMountedActiveDescendant(search, 'Вариант 1');
    });

    it('searches the full data set for a distant option and skips disabled matches during closed typeahead', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.options.update((options) =>
            options.map((option) => {
                if (option.value === '4998') {
                    return { ...option, label: 'Zebra blocked', disabled: true };
                }
                return option.value === '4999' ? { ...option, label: 'Zebra target' } : option;
            }),
        );
        await settleVirtualKeyboard(fixture);

        virtualKeyboardKey(virtualKeyboardElement('#virtual-keyboard-trigger'), 'z');
        await settleVirtualKeyboard(fixture);

        expect(fixture.componentInstance.value()).toBe('4999');
        expect(fixture.componentInstance.opened()).toBe(false);
        expect(document.querySelector('[role="option"]')).toBeNull();
        expect(virtualKeyboardElement('#virtual-keyboard-trigger').textContent).toContain(
            'Zebra target',
        );
    });

    it('mounts a distant typeahead match before focusing it in an open list', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.options.update((options) =>
            options.map((option) =>
                option.value === '4999' ? { ...option, label: 'Zebra target' } : option,
            ),
        );
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();

        virtualKeyboardKey(list, 'z');
        await settleVirtualKeyboard(fixture);

        expectMountedActiveDescendant(list, 'Zebra target');
        expectMountedVirtualWindow();
        virtualKeyboardKey(list, 'Enter');
        await settleVirtualKeyboard(fixture);
        expect(fixture.componentInstance.value()).toBe('4999');
    });

    it('updates logical order after reordering data while keeping value IDs stable across recycled windows', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();
        const originalId = virtualKeyboardOption('Вариант 0').id;

        fixture.componentInstance.options.update((options) => [...options].reverse());
        await settleVirtualKeyboard(fixture);
        virtualKeyboardKey(list, 'Home');
        await settleVirtualKeyboard(fixture);
        const first = virtualKeyboardOption('Вариант 4999');
        expectMountedActiveDescendant(list, 'Вариант 4999');
        expect(first.getAttribute('aria-posinset')).toBe('1');
        virtualKeyboardKey(list, 'End');
        await settleVirtualKeyboard(fixture);

        const last = virtualKeyboardOption('Вариант 0');
        expectMountedActiveDescendant(list, 'Вариант 0');
        expect(last.id).toBe(originalId);
        expect(last.getAttribute('aria-posinset')).toBe('5000');
        expectMountedVirtualWindow();
    });

    it('supports internal Shift+Tab and external Tab from the selected item\'s window with manual search', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        fixture.componentInstance.searchable.set(true);
        fixture.componentInstance.searchAutoFocus.set(false);
        fixture.componentInstance.value.set('4500');
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();
        const search = virtualKeyboardElement<HTMLInputElement>('[data-ui-select-search-input]');
        expectMountedActiveDescendant(list, 'Вариант 4500');

        virtualKeyboardKey(list, 'Tab', { shiftKey: true });
        await settleVirtualKeyboard(fixture);
        expect(document.activeElement).toBe(search);
        expect(fixture.componentInstance.opened()).toBe(true);
        virtualKeyboardKey(search, 'Tab');
        await settleVirtualKeyboard(fixture);
        expectMountedActiveDescendant(list, 'Вариант 4500');
        virtualKeyboardKey(list, 'Tab');
        await settleVirtualKeyboard(fixture);
        expect(document.activeElement).toBe(virtualKeyboardElement('#virtual-keyboard-after'));
        expect(fixture.componentInstance.opened()).toBe(false);
    });

    it('respects the latest focus request after a quick End followed by Home and a window update', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();

        virtualKeyboardKey(list, 'End');
        virtualKeyboardKey(list, 'Home');
        await settleVirtualKeyboard(fixture);

        expectMountedActiveDescendant(list, 'Вариант 0');
        expectMountedVirtualWindow();
    });

    it.each([false, true])(
        'clears stale active descendants on manual scroll and allows keyboard navigation to resume with searchable=%s',
        async (searchable) => {
            const fixture = TestBed.createComponent(VirtualKeyboardHost);
            fixture.componentInstance.searchable.set(searchable);
            const list = await openVirtualKeyboard(fixture);
            const owner = searchable
                ? virtualKeyboardElement<HTMLInputElement>('[data-ui-select-search-input]')
                : list;
            expectMountedVirtualWindow();
            expectMountedActiveDescendant(owner, 'Вариант 0');

            list.scrollTop = 120000;
            list.dispatchEvent(new Event('scroll'));
            // CDK batches native scroll events with animationFrameScheduler. Advance that frame
            // explicitly, then wait for the Angular render it schedules.
            await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
            await settleVirtualKeyboard(fixture);

            expectMountedVirtualWindow();
            const firstVisible = list.querySelector<HTMLElement>('[role="option"]');
            expect(Number(firstVisible?.getAttribute('aria-posinset'))).toBeGreaterThan(2000);
            expect(
                Array.from(list.querySelectorAll('[role="option"]')).some(
                    (option) => option.textContent?.trim() === 'Вариант 0',
                ),
            ).toBe(false);
            expect(owner.getAttribute('aria-activedescendant')).toBeNull();
            expect(document.activeElement).toBe(owner);
            expect(fixture.componentInstance.opened()).toBe(true);

            virtualKeyboardKey(owner, 'ArrowDown');
            await settleVirtualKeyboard(fixture);
            expectMountedActiveDescendant(owner, 'Вариант 1');
        },
    );

    it('cancels pending focus on a virtual row when closing before End completes', async () => {
        const fixture = TestBed.createComponent(VirtualKeyboardHost);
        const list = await openVirtualKeyboard(fixture);
        expectMountedVirtualWindow();

        virtualKeyboardKey(list, 'End');
        virtualKeyboardKey(list, 'Escape');
        await settleVirtualKeyboard(fixture);

        expect(fixture.componentInstance.opened()).toBe(false);
        expect(document.activeElement).toBe(virtualKeyboardElement('#virtual-keyboard-trigger'));
        expect(fixture.componentInstance.value()).toBeNull();
    });
});
