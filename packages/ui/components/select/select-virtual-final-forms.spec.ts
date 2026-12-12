import {
    mockVirtualScrollHeight,
    mockVirtualScrollRects,
    settleVirtualScrollLayout,
} from '../../../../tests/helpers/virtual-scroll-layout';
import { Component, PLATFORM_ID, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { Overlay } from '@angular/cdk/overlay';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    FormField,
    disabled,
    form,
    readonly as formReadonly,
    required,
} from '@angular/forms/signals';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectOption, UiSelectValue } from '@ui/components/select';

const options: readonly UiSelectOption[] = Array.from({ length: 5000 }, (_, index) => ({
    value: String(index),
    label: `Вариант ${index}`,
}));

/**
 * Rebind one Select to a different field and native form. Metadata and the name should follow the
 * current FormField without retaining the old model.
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
        <form id="final-first-form" (reset)="firstFields().reset({ choice: '1' })"></form>
        <form id="final-second-form" (reset)="secondFields().reset({ choice: '2' })"></form>
        <ui-select
            virtualScroll
            defaultOpen
            [items]="items"
            [formField]="activeField()"
            [form]="owner()"
        >
            <ui-select-trigger id="final-signal-trigger"><ui-select-value /></ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false" />
        </ui-select>
        <button id="final-after" type="button">После поля</button>
    `,
})
class FinalSignalSelectHost {
    readonly items = options;
    readonly firstData = signal({ choice: '4999' });
    readonly secondData = signal({ choice: '4998' });
    readonly locked = signal(false);
    readonly readOnly = signal(false);
    readonly firstFields = form(this.firstData, (path) => required(path.choice), { name: 'first' });
    readonly secondFields = form(
        this.secondData,
        (path) => {
            required(path.choice);
            disabled(path.choice, () => this.locked());
            formReadonly(path.choice, () => this.readOnly());
        },
        { name: 'second' },
    );
    readonly useSecond = signal(false);
    readonly activeField = computed(() =>
        this.useSecond() ? this.secondFields.choice : this.firstFields.choice,
    );
    readonly owner = signal('final-first-form');
}

/**
 * Reset a pending blur update with the virtual list open. The programmatic reset should retain
 * control of the model as rows unmount and render again.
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
        <form id="final-blur-form">
            <ui-select
                virtualScroll
                [name]="name()"
                [items]="items"
                [formControl]="control"
                [multiple]="multiple()"
            >
                <ui-select-trigger id="final-blur-trigger"><ui-select-value /></ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false" />
            </ui-select>
        </form>
        <button id="final-after" type="button">После поля</button>
    `,
})
class FinalBlurSelectHost {
    readonly items = options;
    readonly name = signal('choice');
    readonly control = new FormControl<UiSelectValue>('0', { updateOn: 'blur' });
    readonly multiple = signal(false);
}

/**
 * Find a required DOM element in the document or a mounted portal.
 *
 * @param selector Selector for a native form element or open list element.
 * @returns The matching element of the expected native type.
 */
function finalElement<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error(`No verification element matches ${selector}.`);
    return element;
}

/**
 * Wait for Angular, the CDK frame, and subsequent confirmation that the row is visible.
 *
 * @param fixture Consumer hosting the virtual Select under test.
 */
async function settleFinalForm<T>(fixture: ComponentFixture<T>): Promise<void> {
    await settleVirtualScrollLayout(fixture);
}

const savedHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'clientHeight');
const savedWidth = Object.getOwnPropertyDescriptor(Element.prototype, 'clientWidth');
const savedScroll = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'scrollTo');

describe('Virtual Select form edge cases', () => {
    beforeEach(() => {
        mockVirtualScrollHeight();
        mockVirtualScrollRects();
        Object.defineProperty(Element.prototype, 'clientHeight', {
            configurable: true,
            /**
             * Supply only the CDK viewport geometry missing in jsdom.
             */
            get(this: Element): number {
                return this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT'
                    ? 240
                    : (savedHeight?.get?.call(this) ?? 0);
            },
        });
        Object.defineProperty(Element.prototype, 'clientWidth', {
            configurable: true,
            /**
             * Leave other elements at their original dimensions.
             */
            get(this: Element): number {
                return this.tagName === 'CDK-VIRTUAL-SCROLL-VIEWPORT'
                    ? 320
                    : (savedWidth?.get?.call(this) ?? 0);
            },
        });
        Object.defineProperty(HTMLElement.prototype, 'scrollTo', {
            configurable: true,
            writable: true,
            /**
             * Store the scroll offset and dispatch the native event missing in jsdom.
             */
            value(this: HTMLElement, options: ScrollToOptions | number, y?: number): void {
                this.scrollTop =
                    typeof options === 'number' ? (y ?? 0) : (options.top ?? this.scrollTop);
                this.dispatchEvent(new Event('scroll'));
            },
        });
    });

    afterEach(() => {
        if (savedHeight) Object.defineProperty(Element.prototype, 'clientHeight', savedHeight);
        if (savedWidth) Object.defineProperty(Element.prototype, 'clientWidth', savedWidth);
        if (savedScroll) Object.defineProperty(HTMLElement.prototype, 'scrollTo', savedScroll);
        vi.restoreAllMocks();
    });

    it('moves the generated name and FormData to the new FormField and ignores resets from the old model', async () => {
        const fixture = TestBed.createComponent(FinalSignalSelectHost);
        await settleFinalForm(fixture);
        const host = fixture.componentInstance;
        const firstForm = finalElement<HTMLFormElement>('#final-first-form');
        const secondForm = finalElement<HTMLFormElement>('#final-second-form');
        expect([...new FormData(firstForm)]).toEqual([['first.choice', '4999']]);

        host.useSecond.set(true);
        host.owner.set('final-second-form');
        await settleFinalForm(fixture);
        expect([...new FormData(firstForm)]).toEqual([]);
        expect([...new FormData(secondForm)]).toEqual([['second.choice', '4998']]);
        expect(finalElement<HTMLElement>('#final-signal-trigger').textContent).toContain(
            'Вариант 4998',
        );
        firstForm.reset();
        await settleFinalForm(fixture);
        expect(host.firstData().choice).toBe('1');
        expect(host.secondData().choice).toBe('4998');
        expect([...new FormData(secondForm)]).toEqual([['second.choice', '4998']]);
        secondForm.reset();
        await settleFinalForm(fixture);
        expect(host.secondData().choice).toBe('2');
        expect([...new FormData(secondForm)]).toEqual([['second.choice', '2']]);
    });

    it('preserves explicit name overrides and disables serialization for an explicit empty string', async () => {
        const fixture = TestBed.createComponent(FinalBlurSelectHost);
        fixture.componentInstance.control.setValue('4999');
        await settleFinalForm(fixture);
        const nativeForm = finalElement<HTMLFormElement>('#final-blur-form');
        fixture.componentInstance.name.set('override');
        await settleFinalForm(fixture);
        expect([...new FormData(nativeForm)]).toEqual([['override', '4999']]);
        fixture.componentInstance.name.set('');
        await settleFinalForm(fixture);
        expect([...new FormData(nativeForm)]).toEqual([]);
    });

    it('rebinds Signal Forms required, readonly, and disabled states without losing the model', async () => {
        const fixture = TestBed.createComponent(FinalSignalSelectHost);
        const host = fixture.componentInstance;
        host.useSecond.set(true);
        host.owner.set('final-second-form');
        await settleFinalForm(fixture);
        const nativeForm = finalElement<HTMLFormElement>('#final-second-form');
        const trigger = finalElement<HTMLButtonElement>('#final-signal-trigger');
        host.locked.set(true);
        await settleFinalForm(fixture);
        expect(trigger.disabled).toBe(true);
        expect([...new FormData(nativeForm)]).toEqual([]);
        // The DOM persists until the exit animation finishes. Check that the interactive session
        // has already ended.
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.querySelector('[data-ui-select-overlay][data-state="open"]')).toBeNull();

        host.locked.set(false);
        host.readOnly.set(true);
        await settleFinalForm(fixture);
        trigger.click();
        await settleFinalForm(fixture);
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(document.querySelector('[data-ui-select-overlay][data-state="open"]')).toBeNull();
        expect([...new FormData(nativeForm)]).toEqual([['second.choice', '4998']]);
        host.readOnly.set(false);
        host.secondData.set({ choice: '' });
        await settleFinalForm(fixture);
        expect(nativeForm.checkValidity()).toBe(false);
        expect(host.secondFields.choice().invalid()).toBe(true);
    });

    it.each([false, true])(
        'cancels a pending updateOn blur change on reset with multiple=%s',
        async (multiple) => {
            const fixture = TestBed.createComponent(FinalBlurSelectHost);
            const host = fixture.componentInstance;
            host.multiple.set(multiple);
            host.control.setValue(multiple ? ['0'] : '0');
            await settleFinalForm(fixture);
            const trigger = finalElement<HTMLButtonElement>('#final-blur-trigger');
            trigger.focus();
            trigger.click();
            await settleFinalForm(fixture);
            const list = finalElement<HTMLElement>('[role="listbox"]');
            list.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
            );
            await settleFinalForm(fixture);
            const last = document.querySelector<HTMLButtonElement>(
                '[role="option"][aria-posinset="5000"]',
            );
            if (!last) throw new Error('End did not render the last option.');
            last.click();
            await settleFinalForm(fixture);
            expect(host.control.value).toEqual(multiple ? ['0'] : '0');
            host.control.reset(multiple ? ['4998'] : '4998');
            await settleFinalForm(fixture);
            finalElement<HTMLButtonElement>('#final-after').focus();
            await settleFinalForm(fixture);
            expect(host.control.value).toEqual(multiple ? ['4998'] : '4998');
            expect(
                new FormData(finalElement<HTMLFormElement>('#final-blur-form')).getAll('choice'),
            ).toEqual(['4998']);
        },
    );

    it('preserves defaultOpen and automatic names during SSR without a portal and keeps two form instances isolated', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const create = vi.spyOn(Overlay.prototype, 'create');
        const first = TestBed.createComponent(FinalSignalSelectHost);
        await first.whenStable();
        const firstInput = first.nativeElement.querySelector('input[type="hidden"]');
        if (!(firstInput instanceof HTMLInputElement))
            throw new Error('Server rendering did not produce the hidden value.');
        expect(firstInput.name).toBe('first.choice');
        expect(firstInput.value).toBe('4999');
        const firstSelect: UiSelectComponent = first.debugElement.query(
            By.directive(UiSelectComponent),
        ).componentInstance;
        expect(firstSelect.open()).toBe(true);
        first.destroy();

        const second = TestBed.createComponent(FinalSignalSelectHost);
        second.componentInstance.useSecond.set(true);
        second.componentInstance.owner.set('final-second-form');
        await second.whenStable();
        const secondInput = second.nativeElement.querySelector('input[type="hidden"]');
        if (!(secondInput instanceof HTMLInputElement))
            throw new Error('The second server render did not produce the hidden value.');
        expect(secondInput.name).toBe('second.choice');
        expect(secondInput.value).toBe('4998');
        expect(create).not.toHaveBeenCalled();
        expect(document.querySelector('[role="listbox"]')).toBeNull();
    });
});
