import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { Overlay } from '@angular/cdk/overlay';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { FormField, form, required } from '@angular/forms/signals';
import {
    mockVirtualScrollHeight,
    mockVirtualScrollRects,
    settleVirtualScrollLayout,
} from '../../../../tests/helpers/virtual-scroll-layout';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption, UiSelectValue } from '@ui/components/select';

/**
 * Create a full data set without projected option components. The last option sits beyond the
 * initial viewport.
 *
 * @returns 5,000 enabled rows with stable values and labels.
 */
function virtualFormOptions(): readonly UiSelectOption[] {
    return Array.from({ length: 5000 }, (_, index) => ({
        value: String(index),
        label: `Вариант ${index}`,
    }));
}

/**
 * Exercise classic forms through the public data-backed Select API. Empty Content should render
 * options from items and preserve CVA and native form behavior.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <form id="virtual-cva-form">
            <ui-select
                virtualScroll
                name="choice"
                required
                [items]="items()"
                [formControl]="control"
                [multiple]="multiple()"
                [readonly]="readonly()"
            >
                <ui-select-trigger id="virtual-cva-trigger"><ui-select-value /></ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" />
            </ui-select>
        </form>
        <button id="virtual-after" type="button">Следующее поле</button>
    `,
})
class VirtualCvaSelectHost {
    readonly items = signal(virtualFormOptions());
    readonly control = new FormControl<UiSelectValue>('0');
    readonly multiple = signal(false);
    readonly readonly = signal(false);
}

/**
 * Defer the CVA write until focus leaves the composite field. Moving within the panel and
 * recreating virtual rows must keep the current blur session active.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <ui-select virtualScroll [items]="items" [formControl]="control" [multiple]="multiple()">
            <ui-select-trigger id="virtual-blur-trigger"><ui-select-value /></ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false" />
        </ui-select>
        <button id="virtual-after" type="button">Следующее поле</button>
    `,
})
class VirtualBlurSelectHost {
    readonly items = virtualFormOptions();
    readonly control = new FormControl<UiSelectValue>('0', { updateOn: 'blur' });
    readonly multiple = signal(false);
}

/**
 * Keep Signal Forms in control of the value, including explicit resets in the form handler.
 * FormField supplies the native field name because Angular AOT forbids an explicit name here.
 */
@Component({
    imports: [
        FormField,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <form id="virtual-signal-form" (reset)="fields().reset({ choice: '4998' })">
            <ui-select
                virtualScroll
                [items]="items"
                [formField]="fields.choice"
                defaultValue="4999"
            >
                <ui-select-trigger id="virtual-signal-trigger">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" />
            </ui-select>
        </form>
        <button id="virtual-after" type="button">Следующее поле</button>
    `,
})
class VirtualSignalSelectHost {
    readonly items = virtualFormOptions();
    readonly data = signal({ choice: '4999' });
    readonly fields = form(this.data, (path) => required(path.choice), { name: 'virtualSignal' });
}

/**
 * Exercise a standalone model with an external native form owner and cancelable reset. Place the
 * default value outside the initial window so reset cannot depend on mounted rows.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <div (reset)="cancelReset() ? $event.preventDefault() : null">
            <form id="virtual-native-form"></form>
        </div>
        <form id="virtual-next-form"></form>
        <ui-select
            virtualScroll
            name="choice"
            required
            defaultValue="4999"
            [items]="items"
            [form]="formId()"
            [(value)]="value"
            [(touched)]="touched"
            [(open)]="open"
        >
            <ui-select-trigger id="virtual-native-trigger"><ui-select-value /></ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false" />
        </ui-select>
    `,
})
class VirtualNativeSelectHost {
    readonly items = virtualFormOptions();
    readonly value = signal<UiSelectValue>('0');
    readonly touched = signal(false);
    readonly open = signal(false);
    readonly cancelReset = signal(false);
    readonly formId = signal('virtual-native-form');
}

/**
 * Give Angular FormGroup precedence over the virtual field's standalone defaultValue. Native reset
 * should leave an empty CVA model and a required error.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <form id="virtual-group-form" [formGroup]="group">
            <ui-select
                virtualScroll
                name="choice"
                required
                defaultValue="4999"
                [items]="items"
                formControlName="choice"
            >
                <ui-select-trigger id="virtual-group-trigger">
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" />
            </ui-select>
        </form>
    `,
})
class VirtualGroupSelectHost {
    readonly items = virtualFormOptions();
    readonly group = new FormGroup({ choice: new FormControl<UiSelectValue>('4998') });
}

/**
 * Require a DOM node without casting a nullable result.
 *
 * @param selector Selector in the document or overlay portal.
 * @returns The matching element with its expected DOM type.
 */
function virtualFormElement<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) {
        throw new Error(`No virtual form element matches ${selector}.`);
    }
    return element;
}

/**
 * Dispatch a cancelable keyboard event to the control.
 *
 * @param target Trigger, search input, or option that currently has focus.
 * @param key Key handled through the public DOM API.
 */
function virtualFormKey(target: HTMLElement, key: string): void {
    target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
}

/**
 * Find a mounted row by accessible text without reading the internal registry.
 *
 * @param value String value of the expected data option.
 * @returns The native option button in the current virtual window.
 */
function virtualFormOption(value: string): HTMLButtonElement {
    const option = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]')).find(
        (candidate) => candidate.textContent?.trim() === `Вариант ${value}`,
    );
    if (!option) {
        throw new Error(`Virtual option ${value} is not mounted.`);
    }
    return option;
}

/**
 * Wait for Angular, the CDK frame, and the visibility check after render. Use explicit frame
 * boundaries to handle row recreation without arbitrary delays.
 *
 * @param fixture Test consumer for any supported forms API.
 */
async function settleVirtualForm<T>(fixture: ComponentFixture<T>): Promise<void> {
    await settleVirtualScrollLayout(fixture);
}

const originalClientHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight');
const originalClientWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
const originalScrollTo = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');

describe('Select forms with 5,000 virtual options', () => {
    beforeEach(() => {
        mockVirtualScrollHeight();
        mockVirtualScrollRects();
        // jsdom cannot measure CSS or fire scroll from scrollTo. Supply only browser behavior and
        // keep CDK, registration, focus, forms, and Angular views intact.
        Object.defineProperty(Element.prototype, 'clientHeight', {
            configurable: true,
            /**
             * Give the viewport a measurable height while preserving jsdom behavior on other nodes.
             */
            get(this: Element): number {
                return this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT'
                    ? 240
                    : (originalClientHeight?.get?.call(this) ?? 0);
            },
        });
        Object.defineProperty(Element.prototype, 'clientWidth', {
            configurable: true,
            /**
             * Supply a nonzero CDK width without changing trigger or portal dimensions.
             */
            get(this: Element): number {
                return this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT'
                    ? 320
                    : (originalClientWidth?.get?.call(this) ?? 0);
            },
        });
        Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
            configurable: true,
            writable: true,
            /**
             * Update the scroll offset and notify the CDK strategy through a browser event. Both
             * native overloads use the same scrolling behavior.
             */
            value(this: HTMLElement, options: ScrollToOptions | number, y?: number): void {
                this.scrollTop =
                    typeof options === 'number' ? (y ?? 0) : (options.top ?? this.scrollTop);
                this.dispatchEvent(new Event('scroll'));
            },
        });
    });

    afterEach(() => {
        if (originalClientHeight) {
            Object.defineProperty(Element.prototype, 'clientHeight', originalClientHeight);
        }
        if (originalClientWidth) {
            Object.defineProperty(Element.prototype, 'clientWidth', originalClientWidth);
        }
        if (originalScrollTo) {
            Object.defineProperty(HTMLElement.prototype, 'scrollTo', originalScrollTo);
        }
        vi.restoreAllMocks();
    });

    it('renders a bounded window from items and selects the last option with End', async () => {
        const fixture = TestBed.createComponent(VirtualCvaSelectHost);
        await settleVirtualForm(fixture);
        const trigger = virtualFormElement<HTMLButtonElement>('#virtual-cva-trigger');

        trigger.click();
        await settleVirtualForm(fixture);

        const options = document.querySelectorAll('[role="option"]');
        expect(options.length).toBeGreaterThan(0);
        expect(options.length).toBeLessThan(100);

        const list = virtualFormElement<HTMLElement>('[role="listbox"]');
        virtualFormKey(list, 'End');
        await settleVirtualForm(fixture);
        const last = Array.from(
            document.querySelectorAll<HTMLButtonElement>('[role="option"]'),
        ).find((option) => option.textContent?.trim() === 'Вариант 4999');
        expect(last).toBeDefined();
        if (!last) {
            throw new Error('End did not mount the last logical option.');
        }
        virtualFormKey(last, 'Enter');
        await settleVirtualForm(fixture);

        expect(fixture.componentInstance.control.value).toBe('4999');
        expect(trigger.textContent).toContain('Вариант 4999');
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-cva-form')).get('choice'),
        ).toBe('4999');
    });

    it('shows the initial offscreen CVA value and retains it across windows without change or touched events', async () => {
        const fixture = TestBed.createComponent(VirtualCvaSelectHost);
        const control = fixture.componentInstance.control;
        control.setValue('4999');
        const changed = vi.fn();
        const subscription = control.valueChanges.subscribe(changed);
        await settleVirtualForm(fixture);
        const trigger = virtualFormElement<HTMLButtonElement>('#virtual-cva-trigger');
        const nativeForm = virtualFormElement<HTMLFormElement>('#virtual-cva-form');
        expect(trigger.textContent).toContain('Вариант 4999');
        expect(nativeForm.checkValidity()).toBe(true);
        expect(new FormData(nativeForm).get('choice')).toBe('4999');

        trigger.click();
        await settleVirtualForm(fixture);
        expect(virtualFormOption('4999').getAttribute('aria-selected')).toBe('true');
        virtualFormKey(virtualFormElement<HTMLElement>('[role="listbox"]'), 'Home');
        await settleVirtualForm(fixture);

        expect(virtualFormOption('0')).toBeDefined();
        expect(document.querySelectorAll('[role="option"]').length).toBeLessThan(100);
        expect(trigger.textContent).toContain('Вариант 4999');
        expect(new FormData(nativeForm).get('choice')).toBe('4999');
        expect(control.value).toBe('4999');
        expect(control.pristine).toBe(true);
        expect(control.touched).toBe(false);
        expect(changed).not.toHaveBeenCalled();
        subscription.unsubscribe();
    });

    it('updates an offscreen value and label programmatically without user CVA events', async () => {
        const fixture = TestBed.createComponent(VirtualCvaSelectHost);
        await settleVirtualForm(fixture);
        const control = fixture.componentInstance.control;
        const changed = vi.fn();
        const subscription = control.valueChanges.subscribe(changed);

        control.setValue('4999');
        await settleVirtualForm(fixture);
        fixture.componentInstance.items.update((items) =>
            items.map((item) =>
                item.value === '4999' ? { ...item, label: 'Обновлённый последний вариант' } : item,
            ),
        );
        await settleVirtualForm(fixture);

        expect(virtualFormElement<HTMLElement>('#virtual-cva-trigger').textContent).toContain(
            'Обновлённый последний вариант',
        );
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-cva-form')).get('choice'),
        ).toBe('4999');
        expect(changed).toHaveBeenCalledExactlyOnceWith('4999');
        expect(control.pristine).toBe(true);
        expect(control.touched).toBe(false);
        subscription.unsubscribe();
    });

    it('preserves an unknown model value after offscreen data removal without reporting a form change', async () => {
        const fixture = TestBed.createComponent(VirtualCvaSelectHost);
        const control = fixture.componentInstance.control;
        control.setValue('4999');
        const changed = vi.fn();
        const subscription = control.valueChanges.subscribe(changed);
        await settleVirtualForm(fixture);

        fixture.componentInstance.items.update((items) =>
            items.filter((item) => item.value !== '4999'),
        );
        await settleVirtualForm(fixture);

        expect(control.value).toBe('4999');
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-cva-form')).get('choice'),
        ).toBe('4999');
        expect(changed).not.toHaveBeenCalled();
        expect(control.touched).toBe(false);
        subscription.unsubscribe();
    });

    it('respects disabled CVA and readonly states for offscreen values while preserving native serialization', async () => {
        const fixture = TestBed.createComponent(VirtualCvaSelectHost);
        const control = fixture.componentInstance.control;
        control.setValue('4999');
        await settleVirtualForm(fixture);
        const trigger = virtualFormElement<HTMLButtonElement>('#virtual-cva-trigger');
        const nativeForm = virtualFormElement<HTMLFormElement>('#virtual-cva-form');

        control.disable();
        await settleVirtualForm(fixture);
        expect(trigger.disabled).toBe(true);
        expect(new FormData(nativeForm).has('choice')).toBe(false);
        control.enable();
        fixture.componentInstance.readonly.set(true);
        await settleVirtualForm(fixture);
        trigger.click();
        await settleVirtualForm(fixture);

        expect(document.querySelector('[role="listbox"]')).toBeNull();
        expect(new FormData(nativeForm).get('choice')).toBe('4999');
        expect(control.value).toBe('4999');
    });

    it('keeps multiselect FormData order and selections outside the current window', async () => {
        const fixture = TestBed.createComponent(VirtualCvaSelectHost);
        const host = fixture.componentInstance;
        host.multiple.set(true);
        host.control.setValue(['7', '4998']);
        await settleVirtualForm(fixture);
        virtualFormElement<HTMLButtonElement>('#virtual-cva-trigger').click();
        await settleVirtualForm(fixture);

        virtualFormKey(virtualFormElement<HTMLElement>('[role="listbox"]'), 'End');
        await settleVirtualForm(fixture);
        virtualFormOption('4999').click();
        await settleVirtualForm(fixture);
        expect(host.control.value).toEqual(['7', '4998', '4999']);
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-cva-form')).getAll('choice'),
        ).toEqual(['7', '4998', '4999']);
        expect(host.control.touched).toBe(false);

        virtualFormKey(virtualFormElement<HTMLElement>('[role="listbox"]'), 'Home');
        await settleVirtualForm(fixture);
        expect(virtualFormOption('0')).toBeDefined();
        expect(host.control.value).toEqual(['7', '4998', '4999']);
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-cva-form')).getAll('choice'),
        ).toEqual(['7', '4998', '4999']);
    });

    it('writes a selection near the end to Signal Forms and reports touched only after focus leaves the field', async () => {
        const fixture = TestBed.createComponent(VirtualSignalSelectHost);
        await settleVirtualForm(fixture);
        const host = fixture.componentInstance;
        const trigger = virtualFormElement<HTMLButtonElement>('#virtual-signal-trigger');
        expect(trigger.textContent).toContain('Вариант 4999');
        expect(host.fields.choice().touched()).toBe(false);
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-signal-form')).get(
                'virtualSignal.choice',
            ),
        ).toBe('4999');
        trigger.click();
        await settleVirtualForm(fixture);

        virtualFormKey(virtualFormElement<HTMLElement>('[role="listbox"]'), 'Home');
        await settleVirtualForm(fixture);
        virtualFormOption('0').click();
        await settleVirtualForm(fixture);
        expect(host.data().choice).toBe('0');
        expect(host.fields.choice().dirty()).toBe(true);
        expect(host.fields.choice().touched()).toBe(false);
        virtualFormElement<HTMLButtonElement>('#virtual-after').focus();
        await settleVirtualForm(fixture);

        expect(host.fields.choice().touched()).toBe(true);
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-signal-form')).get(
                'virtualSignal.choice',
            ),
        ).toBe('0');
    });

    it('updates offscreen Signal Forms values externally and prioritizes an explicit form reset', async () => {
        const fixture = TestBed.createComponent(VirtualSignalSelectHost);
        await settleVirtualForm(fixture);
        const host = fixture.componentInstance;
        host.data.set({ choice: '4997' });
        await settleVirtualForm(fixture);
        expect(virtualFormElement<HTMLElement>('#virtual-signal-trigger').textContent).toContain(
            'Вариант 4997',
        );
        expect(host.fields.choice().dirty()).toBe(false);
        expect(host.fields.choice().touched()).toBe(false);

        virtualFormElement<HTMLFormElement>('#virtual-signal-form').reset();
        await settleVirtualForm(fixture);

        expect(host.data().choice).toBe('4998');
        expect(virtualFormElement<HTMLElement>('#virtual-signal-trigger').textContent).toContain(
            'Вариант 4998',
        );
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-signal-form')).get(
                'virtualSignal.choice',
            ),
        ).toBe('4998');
    });

    it('resets a standalone model to an offscreen defaultValue and respects ancestor reset cancellation', async () => {
        const fixture = TestBed.createComponent(VirtualNativeSelectHost);
        await settleVirtualForm(fixture);
        const host = fixture.componentInstance;
        const nativeForm = virtualFormElement<HTMLFormElement>('#virtual-native-form');
        host.touched.set(true);
        host.open.set(true);
        await settleVirtualForm(fixture);
        expect(document.querySelectorAll('[role="option"]').length).toBeGreaterThan(0);
        nativeForm.reset();
        await settleVirtualForm(fixture);

        expect(host.value()).toBe('4999');
        expect(host.touched()).toBe(false);
        expect(host.open()).toBe(false);
        expect(nativeForm.checkValidity()).toBe(true);
        expect(new FormData(nativeForm).get('choice')).toBe('4999');
        expect(virtualFormElement<HTMLElement>('#virtual-native-trigger').textContent).toContain(
            'Вариант 4999',
        );

        host.value.set('4998');
        host.touched.set(true);
        host.cancelReset.set(true);
        await settleVirtualForm(fixture);
        nativeForm.reset();
        await settleVirtualForm(fixture);
        expect(host.value()).toBe('4998');
        expect(host.touched()).toBe(true);
        expect(new FormData(nativeForm).get('choice')).toBe('4998');
    });

    it('checks the current external form after reset and a form binding change in the same turn', async () => {
        const fixture = TestBed.createComponent(VirtualNativeSelectHost);
        await settleVirtualForm(fixture);
        const host = fixture.componentInstance;
        const oldForm = virtualFormElement<HTMLFormElement>('#virtual-native-form');
        const nextForm = virtualFormElement<HTMLFormElement>('#virtual-next-form');
        oldForm.reset();
        host.formId.set('virtual-next-form');
        await settleVirtualForm(fixture);

        expect(host.value()).toBe('0');
        expect(new FormData(oldForm).has('choice')).toBe(false);
        expect(new FormData(nextForm).get('choice')).toBe('0');
        nextForm.reset();
        await settleVirtualForm(fixture);
        expect(host.value()).toBe('4999');
        expect(new FormData(nextForm).get('choice')).toBe('4999');
    });

    it('keeps an empty FormGroup reset from being overwritten by an offscreen defaultValue', async () => {
        const fixture = TestBed.createComponent(VirtualGroupSelectHost);
        await settleVirtualForm(fixture);
        const nativeForm = virtualFormElement<HTMLFormElement>('#virtual-group-form');

        nativeForm.reset();
        await settleVirtualForm(fixture);

        expect(fixture.componentInstance.group.controls.choice.value).toBeNull();
        expect(new FormData(nativeForm).has('choice')).toBe(false);
        expect(nativeForm.checkValidity()).toBe(false);
    });

    it('commits updateOn blur only on external focus after End and selection beyond the first window', async () => {
        const fixture = TestBed.createComponent(VirtualBlurSelectHost);
        await settleVirtualForm(fixture);
        const control = fixture.componentInstance.control;
        const changed = vi.fn();
        const subscription = control.valueChanges.subscribe(changed);
        const trigger = virtualFormElement<HTMLButtonElement>('#virtual-blur-trigger');
        trigger.focus();
        trigger.click();
        await settleVirtualForm(fixture);
        virtualFormKey(virtualFormElement<HTMLElement>('[role="listbox"]'), 'End');
        await settleVirtualForm(fixture);
        expect(control.touched).toBe(false);
        virtualFormOption('4999').click();
        await settleVirtualForm(fixture);

        expect(trigger.textContent).toContain('Вариант 4999');
        expect(document.activeElement).toBe(trigger);
        expect(control.value).toBe('0');
        expect(control.touched).toBe(false);
        expect(changed).not.toHaveBeenCalled();
        virtualFormElement<HTMLButtonElement>('#virtual-after').focus();
        await settleVirtualForm(fixture);
        expect(control.value).toBe('4999');
        expect(control.touched).toBe(true);
        expect(changed).toHaveBeenCalledExactlyOnceWith('4999');

        control.reset('0');
        await settleVirtualForm(fixture);
        changed.mockClear();
        trigger.focus();
        trigger.click();
        await settleVirtualForm(fixture);
        virtualFormKey(virtualFormElement<HTMLElement>('[role="listbox"]'), 'End');
        await settleVirtualForm(fixture);
        virtualFormOption('4999').click();
        await settleVirtualForm(fixture);
        expect(control.touched).toBe(false);
        virtualFormElement<HTMLButtonElement>('#virtual-after').focus();
        await settleVirtualForm(fixture);
        expect(control.value).toBe('4999');
        expect(changed).toHaveBeenCalledExactlyOnceWith('4999');
        subscription.unsubscribe();
    });

    it('retains pending multiselect values across windows until focus actually leaves', async () => {
        const fixture = TestBed.createComponent(VirtualBlurSelectHost);
        const host = fixture.componentInstance;
        host.multiple.set(true);
        host.control.setValue(['7']);
        await settleVirtualForm(fixture);
        const trigger = virtualFormElement<HTMLButtonElement>('#virtual-blur-trigger');
        trigger.focus();
        trigger.click();
        await settleVirtualForm(fixture);
        virtualFormKey(virtualFormElement<HTMLElement>('[role="listbox"]'), 'End');
        await settleVirtualForm(fixture);
        virtualFormOption('4999').click();
        await settleVirtualForm(fixture);
        virtualFormKey(virtualFormElement<HTMLElement>('[role="listbox"]'), 'Home');
        await settleVirtualForm(fixture);

        expect(virtualFormOption('0')).toBeDefined();
        expect(trigger.textContent).toContain('Вариант 4999');
        expect(host.control.value).toEqual(['7']);
        expect(host.control.touched).toBe(false);
        virtualFormElement<HTMLButtonElement>('#virtual-after').focus();
        await settleVirtualForm(fixture);
        expect(host.control.value).toEqual(['7', '4999']);
        expect(host.control.touched).toBe(true);
    });

    it('preserves the offscreen label and FormData during SSR without creating a portal', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const createOverlay = vi.spyOn(Overlay.prototype, 'create');
        const fixture = TestBed.createComponent(VirtualNativeSelectHost);
        fixture.componentInstance.value.set('4999');
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();

        expect(createOverlay).not.toHaveBeenCalled();
        expect(document.querySelector('[role="listbox"]')).toBeNull();
        expect(virtualFormElement<HTMLElement>('#virtual-native-trigger').textContent).toContain(
            'Вариант 4999',
        );
        expect(
            new FormData(virtualFormElement<HTMLFormElement>('#virtual-native-form')).get('choice'),
        ).toBe('4999');
    });
});
