import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { Overlay } from '@angular/cdk/overlay';
import { firstValueFrom, timer } from 'rxjs';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectGroupComponent,
    UiSelectItemComponent,
    UiSelectLabelComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
    buildSelectPositions,
    getSelectSideFromPosition,
} from '@ui/components/select';
import type { UiSelectChangeEvent, UiSelectValue } from '@ui/components/select';
import { observeDomListeners, ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

/**
 * Combine a portal, dynamic options, and a native form for DOM interaction tests. Exercise the
 * actual component methods.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectGroupComponent,
        UiSelectItemComponent,
        UiSelectLabelComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
    ],
    template: `
        <button id="before-select">Перед полем</button>
        <form (reset)="cancelReset() ? $event.preventDefault() : null">
            <label for="tested-select">Валюта</label>
            <ui-select
                name="currency"
                [multiple]="multiple()"
                [searchable]="searchable()"
                [readonly]="readonly()"
                [disabled]="disabled()"
                [required]="required()"
                [loopFocus]="loop()"
                [(value)]="value"
                [(open)]="open"
                defaultValue="banana"
                placeholder="Основная подсказка"
                (valueChangeDetails)="onChange($event)"
            >
                <ui-select-trigger
                    id="tested-select"
                    aria-label="Выбор валюты"
                    aria-describedby="select-hint"
                >
                    <ui-select-value />
                </ui-select-trigger>
                <ui-select-content [alignItemWithTrigger]="false">
                    <ui-select-group>
                        <ui-select-label>Варианты</ui-select-label>
                        @for (item of items(); track item.value) {
                            <ui-select-item [value]="item.value" [disabled]="item.disabled">
                                {{ item.label }}
                            </ui-select-item>
                        }
                    </ui-select-group>
                </ui-select-content>
            </ui-select>
            <button type="reset" id="reset-select">Сбросить</button>
        </form>
        <p id="select-hint">Описание поля</p>
        <button id="after-select">После поля</button>
    `,
})
class SelectHost {
    readonly value = signal<UiSelectValue>(null);
    readonly open = signal(false);
    readonly multiple = signal(false);
    readonly searchable = signal(false);
    readonly readonly = signal(false);
    readonly disabled = signal(false);
    readonly loop = signal(true);
    readonly required = signal(false);
    readonly canceled = signal(false);
    readonly cancelReset = signal(false);
    readonly items = signal([
        { value: 'apple', label: 'Apple', disabled: false },
        { value: 'apricot', label: 'Apricot', disabled: false },
        { value: 'banana', label: 'Banana', disabled: false },
        { value: 'blocked', label: 'Blocked', disabled: true },
        { value: 'grape', label: 'Grape fruit', disabled: false },
    ]);

    /**
     * Allow the test consumer to reject a request before writing the model value.
     */
    onChange(details: UiSelectChangeEvent): void {
        if (this.canceled()) {
            details.cancel();
        }
    }
}

/**
 * Exercise both forms adapters with their shared string value contract.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        FormField,
        UiSelectComponent,
        UiSelectTriggerComponent,
        UiSelectValueComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
    ],
    template: `
        <ui-select [formControl]="control">
            <ui-select-trigger id="reactive"><ui-select-value /></ui-select-trigger>
            <ui-select-content>
                <ui-select-item value="a">A</ui-select-item>
                <ui-select-item value="b">B</ui-select-item>
            </ui-select-content>
        </ui-select>
        <ui-select [formField]="fields.currency">
            <ui-select-trigger id="signal"><ui-select-value /></ui-select-trigger>
            <ui-select-content>
                <ui-select-item value="a">A</ui-select-item>
                <ui-select-item value="b">B</ui-select-item>
            </ui-select-content>
        </ui-select>
    `,
})
class SelectFormsHost {
    readonly control = new FormControl<UiSelectValue>('a');
    readonly data = signal<{ currency: UiSelectValue }>({ currency: 'b' });
    readonly fields = form(this.data);
}

/** Verify that focus leaves both the button and the portal with updateOn: 'blur'. */
@Component({
    imports: [ReactiveFormsModule, UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent,
        UiSelectContentComponent, UiSelectItemComponent],
    template: `
        <ui-select [formControl]="control" [multiple]="multiple()">
            <ui-select-trigger id="blur-select"><ui-select-value /></ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false">
                <ui-select-item value="a">A</ui-select-item>
                <ui-select-item value="b">B</ui-select-item>
                <ui-select-item value="c">C</ui-select-item>
            </ui-select-content>
        </ui-select>
        <button id="after-blur-select">После поля</button>
    `,
})
class SelectBlurHost {
    readonly control = new FormControl<UiSelectValue>('a', { updateOn: 'blur' });
    readonly multiple = signal(false);
}

/**
 * Find the expected node or report a clear error without casting null.
 */
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
    const found = document.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
}

/**
 * Dispatch a cancelable key to a native element and return the event for assertions.
 */
function key(target: HTMLElement, value: string, options: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true, ...options });
    target.dispatchEvent(event);
    return event;
}

describe('Select selection and portal behavior', () => {
    afterEach(() => vi.restoreAllMocks());

    it('shows the root placeholder and links the name and description to the native button', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('#tested-select');
        expect(trigger.textContent).toContain('Основная подсказка');
        expect(trigger.getAttribute('aria-label')).toBe('Выбор валюты');
        expect(trigger.getAttribute('aria-describedby')).toBe('select-hint');
        expect(trigger.getAttribute('aria-controls')).toBeNull();
        trigger.click();
        await fixture.whenStable();
        const group = element('[role="listbox"] [role="group"]');
        expect(element(`#${group.getAttribute('aria-labelledby')}`).textContent).toBe('Варианты');
        expect(element(`#${trigger.getAttribute('aria-controls')}`).getAttribute('role')).toBe('listbox');
    });

    it('supports prefix search and repeated letters while closed and skips disabled items', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        await fixture.whenStable();
        const trigger = element('#tested-select');
        key(trigger, 'a');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('apple');
        key(trigger, 'a');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('apricot');
        expect(fixture.componentInstance.open()).toBe(false);
        key(trigger, 'b', { ctrlKey: true });
        expect(fixture.componentInstance.value()).toBe('apricot');
    });

    it('retains the selected item when opening with ArrowUp and handles Home and End', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.value.set('banana');
        await fixture.whenStable();
        key(element('#tested-select'), 'ArrowUp');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('Banana');
        key(element('[role="option"][tabindex="0"]'), 'End');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('Grape fruit');
        key(element('[role="option"][tabindex="0"]'), 'Home');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('Apple');
    });

    it('follows navigation order after reordering items with stable track keys', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        await fixture.whenStable();
        element('#tested-select').click();
        await fixture.whenStable();
        fixture.componentInstance.items.update((items) => [...items].reverse());
        await fixture.whenStable();
        key(element('[role="option"][tabindex="0"]'), 'Home');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('Grape fruit');
        key(element('[role="option"][tabindex="0"]'), 'ArrowDown');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('Banana');
    });

    it('stops arrow navigation at the boundaries with loopFocus=false', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.loop.set(false);
        await fixture.whenStable();
        element('#tested-select').click();
        await fixture.whenStable();
        key(element('[role="option"][tabindex="0"]'), 'ArrowUp');
        await fixture.whenStable();
        expect(document.activeElement?.textContent).toContain('Apple');
    });

    it('allows selection cancellation and avoids sending unchanged values to the form', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        await fixture.whenStable();
        const select = fixture.debugElement.query(By.directive(UiSelectComponent))
            .componentInstance as UiSelectComponent;
        const changes = vi.fn();
        select.registerOnChange(changes);
        fixture.componentInstance.canceled.set(true);
        select.selectValue('banana');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBeNull();
        fixture.componentInstance.canceled.set(false);
        select.selectValue('banana');
        await fixture.whenStable();
        select.selectValue('banana');
        expect(changes).toHaveBeenCalledTimes(1);
        select.selectValue('blocked');
        expect(changes).toHaveBeenCalledTimes(1);
    });

    it('keeps a readonly control focusable and prevents opening a disabled one', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('#tested-select');
        expect(trigger.disabled).toBe(false);
        expect(trigger.getAttribute('aria-readonly')).toBe('true');
        trigger.click();
        key(trigger, 'a');
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        expect(fixture.componentInstance.value()).toBeNull();
        fixture.componentInstance.readonly.set(false);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(trigger.disabled).toBe(true);
    });

    it('keeps search focused while filtering and selecting multiple values', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.multiple.set(true);
        fixture.componentInstance.searchable.set(true);
        fixture.componentInstance.value.set([]);
        await fixture.whenStable();
        element('#tested-select').click();
        await fixture.whenStable();
        const input = element<HTMLInputElement>('[data-ui-select-search-input]');
        input.value = 'ap';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        key(input, 'ArrowDown');
        key(input, 'Enter');
        await fixture.whenStable();
        expect(document.activeElement).toBe(input);
        expect(fixture.componentInstance.value()).toEqual(['apricot']);
        expect(fixture.componentInstance.open()).toBe(true);
        expect(input.getAttribute('aria-activedescendant')).not.toBeNull();
    });

    it('closes an empty result on Tab and continues focus after the trigger', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.searchable.set(true);
        await fixture.whenStable();
        element('#tested-select').click();
        await fixture.whenStable();
        const input = element<HTMLInputElement>('[data-ui-select-search-input]');
        input.value = 'нет совпадений';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        key(input, 'Tab');
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        expect(document.activeElement).toBe(element('#reset-select'));
    });

    it('retains the DOM during exit and cancels removal on a quick reopen', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        await fixture.whenStable();
        element('#tested-select').click();
        await fixture.whenStable();
        const panel = element('[data-ui-select-overlay]');
        key(element('[role="option"][tabindex="0"]'), 'Escape');
        await fixture.whenStable();
        expect(panel.isConnected).toBe(true);
        expect(panel.inert).toBe(true);
        element('#tested-select').click();
        await fixture.whenStable();
        await firstValueFrom(timer(120));
        expect(element('[data-ui-select-overlay]')).toBe(panel);
        expect(panel.inert).toBe(false);
    });

    it('updates hidden form fields in place when replacing single and multiple selections', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        const host = fixture.componentInstance;
        host.value.set('apple');
        await fixture.whenStable();
        const form = element<HTMLFormElement>('form');
        const selector = 'input[type="hidden"][name="currency"]';
        const first = element<HTMLInputElement>(selector);

        host.value.set('banana');
        await fixture.whenStable();
        expect(element(selector)).toBe(first);
        expect(new FormData(form).getAll('currency')).toEqual(['banana']);

        host.multiple.set(true);
        host.value.set(['apricot', 'banana']);
        await fixture.whenStable();
        const fields = form.querySelectorAll<HTMLInputElement>(selector);
        expect(fields).toHaveLength(2);
        expect(fields.item(0)).toBe(first);
        host.value.set(['grape', 'apple']);
        await fixture.whenStable();
        const updated = form.querySelectorAll<HTMLInputElement>(selector);
        expect(updated.item(0)).toBe(first);
        expect(updated.item(1)).toBe(fields.item(1));
        expect(new FormData(form).getAll('currency')).toEqual(['grape', 'apple']);
    });

    it('includes multiple values in FormData and excludes disabled controls', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.multiple.set(true);
        fixture.componentInstance.value.set(['apple', 'banana']);
        await fixture.whenStable();
        expect(new FormData(element<HTMLFormElement>('form')).getAll('currency')).toEqual([
            'apple',
            'banana',
        ]);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(new FormData(element<HTMLFormElement>('form')).getAll('currency')).toEqual([]);
    });

    it('restores defaultValue on native reset and respects preventDefault', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.value.set('apple');
        await fixture.whenStable();
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('banana');
        fixture.componentInstance.cancelReset.set(true);
        fixture.componentInstance.value.set('grape');
        await fixture.whenStable();
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('grape');
    });

    it('supports CVA, Signal Forms, programmatic writes, and form disabling', async () => {
        const fixture = TestBed.createComponent(SelectFormsHost);
        await fixture.whenStable();
        const selects = fixture.debugElement.queryAll(By.directive(UiSelectComponent));
        const first = selects[0]?.componentInstance as UiSelectComponent;
        const second = selects[1]?.componentInstance as UiSelectComponent;
        expect(first.value()).toBe('a');
        expect(second.value()).toBe('b');
        second.selectValue('a');
        first.selectValue('b');
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('b');
        expect(fixture.componentInstance.data().currency).toBe('a');
        fixture.componentInstance.control.disable();
        await fixture.whenStable();
        expect(element<HTMLButtonElement>('#reactive').disabled).toBe(true);
    });

    it('removes local listeners and resize observers on destroy', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        await fixture.whenStable();
        const probe = observeDomListeners(document, ['focusin']);
        ResizeObserverProbe.instances.length = 0;
        vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
        try {
            element('#tested-select').click();
            await fixture.whenStable();
            const panel = element('[data-ui-select-overlay]');
            fixture.destroy();
            expect(panel.isConnected).toBe(false);
            expect(probe.remaining()).toEqual([]);
            expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(true);
        } finally {
            probe.restore();
            vi.unstubAllGlobals();
        }
    });

    it('creates no portal during server rendering', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const created = vi.spyOn(Overlay.prototype, 'create');
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.open.set(true);
        await fixture.whenStable();
        expect(created).not.toHaveBeenCalled();
    });
    it('uses native form validation for required fields and focuses the trigger', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.required.set(true);
        await fixture.whenStable();
        const form = element<HTMLFormElement>('form');
        expect(form.checkValidity()).toBe(false);
        expect(document.activeElement).toBe(element('#tested-select'));
        fixture.componentInstance.value.set('apple');
        await fixture.whenStable();
        expect(form.checkValidity()).toBe(true);
    });

    it('treats an empty string as no selection when resetting a required field', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.required.set(true);
        fixture.componentInstance.value.set('');
        await fixture.whenStable();

        expect(element('#tested-select').textContent).toContain('Основная подсказка');
        expect(element<HTMLFormElement>('form').checkValidity()).toBe(false);
        expect(new FormData(element<HTMLFormElement>('form')).has('currency')).toBe(false);
    });

    it('preserves the search query through the exit animation', async () => {
        const fixture = TestBed.createComponent(SelectHost);
        fixture.componentInstance.searchable.set(true);
        await fixture.whenStable();
        element('#tested-select').click();
        await fixture.whenStable();
        const input = element<HTMLInputElement>('[data-ui-select-search-input]');
        input.value = 'Banana';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        key(input, 'Escape');
        await fixture.whenStable();
        expect(input.value).toBe('Banana');
        element('#tested-select').click();
        await fixture.whenStable();
        expect(element<HTMLInputElement>('[data-ui-select-search-input]').value).toBe('');
    });
});

describe('Select fallback placement in RTL', () => {
    it.each(['top', 'bottom'] as const)(
        'preserves center alignment and the physical side of lateral fallback positions for %s',
        (side) => {
            const positions = buildSelectPositions(side, 'center', 4, 'rtl');

            expect(positions[0]).toMatchObject({ originX: 'center', overlayX: 'center' });
            expect(positions[2]).toMatchObject({ originX: 'start', overlayX: 'end', offsetX: 4 });
            expect(positions[3]).toMatchObject({ originX: 'end', overlayX: 'start', offsetX: -4 });
            expect(getSelectSideFromPosition(positions[2], side, 'rtl')).toBe('right');
            expect(getSelectSideFromPosition(positions[3], side, 'rtl')).toBe('left');
        },
    );

    it('maps the logical side while preserving top and bottom fallback positions', () => {
        const positions = buildSelectPositions('inline-start', 'center', 4, 'rtl');

        expect(getSelectSideFromPosition(positions[0], 'inline-start', 'rtl')).toBe('right');
        expect(positions[2]).toMatchObject({ originX: 'center', overlayX: 'center' });
        expect(getSelectSideFromPosition(positions[2], 'inline-start', 'rtl')).toBe('bottom');
        expect(getSelectSideFromPosition(null, 'inline-start', 'rtl')).toBe('right');
    });

    it.each([
        ['inline-start', 'right'],
        ['inline-end', 'left'],
        ['right', 'right'],
    ] as const)('keeps the %s fallback side in RTL when centers coincide', (fallback, expected) => {
        const side = getSelectSideFromPosition({
            originX: 'center', overlayX: 'center', originY: 'center', overlayY: 'center',
        }, fallback, 'rtl');

        expect(side).toBe(expected);
    });
});

describe('Select edit completion in Angular Forms', () => {
    it('commits each new value only after focus leaves the composite field', async () => {
        const fixture = TestBed.createComponent(SelectBlurHost);
        await fixture.whenStable();
        const control = fixture.componentInstance.control;
        const trigger = element<HTMLButtonElement>('#blur-select');
        trigger.focus();
        trigger.click();
        await fixture.whenStable();
        const b = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]'))
            .find((candidate) => candidate.textContent?.trim() === 'B');
        if (!b) throw new Error('Missing item B.');
        b.click();
        await fixture.whenStable();
        expect(control.value).toBe('a');
        expect(control.touched).toBe(false);
        expect(document.activeElement).toBe(trigger);
        element<HTMLButtonElement>('#after-blur-select').focus();
        await fixture.whenStable();
        expect(control.value).toBe('b');
        expect(control.touched).toBe(true);

        trigger.focus();
        trigger.click();
        await fixture.whenStable();
        const c = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]'))
            .find((candidate) => candidate.textContent?.trim() === 'C');
        if (!c) throw new Error('Missing item C.');
        c.click();
        await fixture.whenStable();
        expect(control.value).toBe('b');
        element<HTMLButtonElement>('#after-blur-select').focus();
        await fixture.whenStable();
        expect(control.value).toBe('c');
    });

    it('reports blur again after FormControl.reset()', async () => {
        const fixture = TestBed.createComponent(SelectBlurHost);
        await fixture.whenStable();
        const control = fixture.componentInstance.control;
        const trigger = element<HTMLButtonElement>('#blur-select');
        trigger.focus();
        element<HTMLButtonElement>('#after-blur-select').focus();
        await fixture.whenStable();
        expect(control.touched).toBe(true);
        control.reset('a');
        await fixture.whenStable();
        expect(control.touched).toBe(false);
        trigger.focus();
        element<HTMLButtonElement>('#after-blur-select').focus();
        await fixture.whenStable();
        expect(control.touched).toBe(true);
    });

    it('keeps multiselect editing active after a single selection', async () => {
        const fixture = TestBed.createComponent(SelectBlurHost);
        fixture.componentInstance.multiple.set(true);
        fixture.componentInstance.control.setValue(['a']);
        await fixture.whenStable();
        element<HTMLButtonElement>('#blur-select').click();
        await fixture.whenStable();
        const b = Array.from(document.querySelectorAll<HTMLButtonElement>('[role="option"]'))
            .find((candidate) => candidate.textContent?.trim() === 'B');
        if (!b) throw new Error('Missing item B.');
        b.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toEqual(['a']);
        expect(fixture.componentInstance.control.touched).toBe(false);
        element<HTMLButtonElement>('#after-blur-select').focus();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toEqual(['a', 'b']);
    });
});
