import { Component, signal } from '@angular/core';
import { EventPhase } from '@angular/core/primitives/event-dispatch';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiTabsComponent,
    UiTabsListComponent,
    UiTabsTriggerComponent,
    UiTabsContentComponent,
    tabsListVariants,
} from '@ui/components/tabs';
import type { UiTabsChangeEvent, UiTabsListVariant, UiTabsOrientation, UiTabsValue } from '@ui/components/tabs';

/**
 * Vary the tab list and exercise every value control mode. Test native and custom triggers in the
 * same Angular template.
 */
@Component({
    imports: [UiTabsComponent, UiTabsListComponent, UiTabsTriggerComponent, UiTabsContentComponent],
    template: `
        <ui-tabs [value]="controlled()" [defaultValue]="initial()" [orientation]="orientation()"
            [disabled]="disabled()" [attr.dir]="rtl() ? 'rtl' : 'ltr'" [style.direction]="rtl() ? 'rtl' : 'ltr'"
            (valueChange)="changes.push($event)" (valueChangeDetails)="onDetails($event)">
            <ui-tabs-list aria-label="Разделы" [activateOnFocus]="automatic()" [loopFocus]="loop()" [variant]="variant()">
                @for (item of items(); track item.id) {
                    <button uiTabsTrigger [value]="item.value" [disabled]="blocked() === item.value"
                        [attr.data-test]="item.id">{{ item.label }}</button>
                }
                @if (custom()) {
                    <a uiTabsTrigger value="custom" data-test="custom" (click)="onCustomClick($event)">Другая</a>
                }
            </ui-tabs-list>
            @for (item of items(); track item.id) {
                <ui-tabs-content [value]="item.value" [keepMounted]="keep()" [attr.data-panel]="item.id">
                    <ng-template><input [attr.aria-label]="item.label" value="Начальное" /></ng-template>
                </ui-tabs-content>
            }
        </ui-tabs>
        <button id="outside" type="button">Вне вкладок</button>
    `,
})
class TabsTestHost {
    readonly items = signal([
        { id: 'a', value: 'Первая', label: 'Первая' },
        { id: 'b', value: 'Вторая', label: 'Вторая' },
        { id: 'c', value: 'Третья', label: 'Третья' },
    ]);
    readonly controlled = signal<UiTabsValue | undefined>(undefined);
    readonly initial = signal<UiTabsValue | undefined>('Первая');
    readonly orientation = signal<UiTabsOrientation>('horizontal');
    readonly blocked = signal<string | null>(null);
    readonly disabled = signal(false);
    readonly automatic = signal(false);
    readonly loop = signal(true);
    readonly keep = signal(false);
    readonly custom = signal(false);
    readonly cancelClick = signal(false);
    readonly rtl = signal(false);
    readonly variant = signal<UiTabsListVariant>('default');
    readonly changes: UiTabsValue[] = [];
    readonly details: UiTabsChangeEvent[] = [];
    cancel = false;

    /**
     * Cancel the event explicitly so the Angular handler never returns false on a regular press.
     */
    onCustomClick(event: MouseEvent): void {
        if (this.cancelClick()) {
            event.preventDefault();
        }
    }

    /**
     * Record event reasons and reject user requests when the scenario requires it.
     */
    onDetails(event: UiTabsChangeEvent): void {
        this.details.push(event);
        if (this.cancel) {
            event.cancel();
        }
    }
}

/**
 * Test an external form and its reset cycle through the public tabs API.
 */
@Component({
    imports: [ReactiveFormsModule, UiTabsComponent, UiTabsListComponent, UiTabsTriggerComponent, UiTabsContentComponent],
    template: `
        <ui-tabs [formControl]="control">
            <ui-tabs-list><button uiTabsTrigger value="one">Один</button><button uiTabsTrigger value="two">Два</button></ui-tabs-list>
            <ui-tabs-content value="one">Первая панель</ui-tabs-content>
            <ui-tabs-content value="two">Вторая панель</ui-tabs-content>
        </ui-tabs>
        <button id="outside">Снаружи</button>
    `,
})
class TabsFormHost {
    readonly control = new FormControl<string | null>('one');
}

/**
 * Check isolation of identical values across nested tab sets and distinguish numbers from strings.
 */
@Component({
    imports: [UiTabsComponent, UiTabsListComponent, UiTabsTriggerComponent, UiTabsContentComponent],
    template: `
        <ui-tabs [defaultValue]="1">
            <ui-tabs-list><button uiTabsTrigger [value]="1">Число</button><button uiTabsTrigger value="1">Строка</button></ui-tabs-list>
            <ui-tabs-content [value]="1">
                <ui-tabs defaultValue="1">
                    <ui-tabs-list variant="line"><button uiTabsTrigger value="1">Внутри</button></ui-tabs-list>
                    <ui-tabs-content value="1">Вложенная панель</ui-tabs-content>
                </ui-tabs>
            </ui-tabs-content>
            <ui-tabs-content value="1">Строковая панель</ui-tabs-content>
        </ui-tabs>
    `,
})
class NestedTabsHost {}

/**
 * Find a required element and retain its precise DOM type.
 */
function element<T extends HTMLElement = HTMLElement>(fixture: ComponentFixture<unknown>, selector: string): T {
    const result = (fixture.nativeElement as HTMLElement).querySelector<T>(selector);
    if (!result) {
        throw new Error(`No Tabs element matches ${selector}.`);
    }
    return result;
}

/**
 * Dispatch a key through the DOM to exercise the component's registered handlers.
 */
function key(element: HTMLElement, key: string, type: 'keydown' | 'keyup' = 'keydown'): KeyboardEvent {
    const event = new KeyboardEvent(type, { key, bubbles: true, cancelable: true });
    element.dispatchEvent(event);
    return event;
}

/**
 * Find the root in the mounted fixture without an unsafe cast of injector.get.
 */
function tabs(fixture: ComponentFixture<unknown>): UiTabsComponent {
    return fixture.debugElement.query(By.directive(UiTabsComponent)).injector.get(UiTabsComponent);
}

describe('Tabs selection, keyboard, and lifecycle', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('links Russian values with unique IDs without emitting the initial defaultValue', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        await fixture.whenStable();
        const ids = new Set<string>();
        for (const id of ['a', 'b', 'c']) {
            const trigger = element(fixture, `[data-test="${id}"]`);
            const panel = element(fixture, `[data-panel="${id}"]`);
            expect(trigger.getAttribute('aria-controls')).toBe(panel.id);
            expect(panel.getAttribute('aria-labelledby')).toBe(trigger.id);
            ids.add(trigger.id);
            ids.add(panel.id);
        }
        expect(ids.size).toBe(6);
        expect(fixture.componentInstance.changes).toEqual([]);
        expect(element(fixture, '[data-test="a"]').getAttribute('aria-selected')).toBe('true');
    });

    it('moves only focus on arrow keys by default and skips disabled tabs', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.blocked.set('Вторая');
        await fixture.whenStable();
        const first = element(fixture, '[data-test="a"]');
        first.focus();
        expect(key(first, 'ArrowRight').defaultPrevented).toBe(true);
        await fixture.whenStable();
        expect(document.activeElement).toBe(element(fixture, '[data-test="c"]'));
        expect(tabs(fixture).selectedValue()).toBe('Первая');
        expect(element(fixture, '[data-test="c"]').tabIndex).toBe(0);
        expect(element(fixture, '[data-test="a"]').tabIndex).toBe(-1);
    });

    it('supports automatic activation, Home, End, and disabled wraparound', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.automatic.set(true);
        fixture.componentInstance.loop.set(false);
        await fixture.whenStable();
        const first = element(fixture, '[data-test="a"]');
        first.focus();
        key(first, 'End');
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Третья');
        const last = element(fixture, '[data-test="c"]');
        key(last, 'ArrowRight');
        expect(document.activeElement).toBe(last);
        key(last, 'Home');
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Первая');
    });

    it('wraps focus and restores the selected tab as the entry point when focus leaves', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        await fixture.whenStable();
        const first = element(fixture, '[data-test="a"]');
        first.focus();
        key(first, 'ArrowLeft');
        await fixture.whenStable();
        expect(document.activeElement).toBe(element(fixture, '[data-test="c"]'));
        element(fixture, '#outside').focus();
        await fixture.whenStable();
        expect(first.tabIndex).toBe(0);
    });

    it('mirrors horizontal arrows in RTL and preserves vertical navigation', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.rtl.set(true);
        await fixture.whenStable();
        const first = element(fixture, '[data-test="a"]');
        first.focus();
        key(first, 'ArrowLeft');
        expect(document.activeElement).toBe(element(fixture, '[data-test="b"]'));
        fixture.componentInstance.orientation.set('vertical');
        await fixture.whenStable();
        const second = element(fixture, '[data-test="b"]');
        expect(key(second, 'ArrowLeft').defaultPrevented).toBe(false);
        key(second, 'ArrowDown');
        expect(document.activeElement).toBe(element(fixture, '[data-test="c"]'));
        expect(element(fixture, '[role="tablist"]').getAttribute('aria-orientation')).toBe('vertical');
    });

    it('waits for controlled value confirmation and preserves explicit null', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.controlled.set('Первая');
        await fixture.whenStable();
        element(fixture, '[data-test="b"]').click();
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Первая');
        expect(fixture.componentInstance.changes).toEqual(['Вторая']);
        fixture.componentInstance.controlled.set(null);
        await fixture.whenStable();
        expect((fixture.nativeElement as HTMLElement).querySelector('[aria-selected="true"]')).toBeNull();
        expect((fixture.nativeElement as HTMLElement).querySelectorAll('[role="tab"][tabindex="0"]')).toHaveLength(1);
    });

    it('cancels the user event before the value changes', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.cancel = true;
        await fixture.whenStable();
        element(fixture, '[data-test="b"]').click();
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Первая');
        expect(fixture.componentInstance.changes).toEqual([]);
        expect(fixture.componentInstance.details[0]?.isCanceled).toBe(true);
    });

    it('restores selection after disabling, removing, or temporarily clearing tabs', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.cancel = true;
        await fixture.whenStable();
        fixture.componentInstance.blocked.set('Первая');
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Вторая');
        expect(fixture.componentInstance.details.at(-1)?.reason).toBe('disabled');
        fixture.componentInstance.items.update((items) => items.filter((item) => item.id !== 'b'));
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Третья');
        expect(fixture.componentInstance.details.at(-1)?.reason).toBe('missing');
        fixture.componentInstance.items.set([]);
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBeNull();
        fixture.componentInstance.items.set([{ id: 'd', value: 'Новая', label: 'Новая' }]);
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Новая');
    });

    it('selects the first enabled tab without a defaultValue and respects an explicit empty selection', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.initial.set(undefined);
        fixture.componentInstance.blocked.set('Первая');
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Вторая');
        expect(fixture.componentInstance.details[0]?.reason).toBe('initial');
        tabs(fixture).select(null);
        fixture.componentInstance.initial.set('Третья');
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBeNull();
    });

    it('tracks DOM reordering and value changes without recreating the trigger', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        await fixture.whenStable();
        const first = element(fixture, '[data-test="a"]');
        fixture.componentInstance.items.update((items) => [...items].reverse().map((item) => item.id === 'b' ? { ...item, value: 'Изменено' } : item));
        await fixture.whenStable();
        first.focus();
        key(first, 'ArrowRight');
        expect(document.activeElement).toBe(element(fixture, '[data-test="c"]'));
        element(fixture, '[data-test="b"]').click();
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Изменено');
    });

    it('hides inactive panels and destroys lazy content by default', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        await fixture.whenStable();
        const first = element<HTMLInputElement>(fixture, '[data-panel="a"] input');
        first.value = 'Изменено';
        expect(element(fixture, '[data-panel="b"]').hasAttribute('inert')).toBe(true);
        element(fixture, '[data-test="b"]').click();
        await fixture.whenStable();
        expect(first.isConnected).toBe(false);
        expect(element(fixture, '[data-panel="a"]').hidden).toBe(true);
        element(fixture, '[data-test="a"]').click();
        await fixture.whenStable();
        expect(element<HTMLInputElement>(fixture, '[data-panel="a"] input').value).toBe('Начальное');
    });

    it('preserves the DOM and field state with keepMounted', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.keep.set(true);
        await fixture.whenStable();
        const first = element<HTMLInputElement>(fixture, '[data-panel="a"] input');
        first.value = 'Сохранено';
        element(fixture, '[data-test="b"]').click();
        await fixture.whenStable();
        expect(first.isConnected).toBe(true);
        expect(first.value).toBe('Сохранено');
        expect(element(fixture, '[data-panel="a"]').hasAttribute('inert')).toBe(true);
    });

    it('activates a custom host once on Enter or Space release', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.custom.set(true);
        await fixture.whenStable();
        const custom = element(fixture, '[data-test="custom"]');
        custom.focus();
        key(custom, ' ');
        expect(tabs(fixture).selectedValue()).toBe('Первая');
        key(custom, ' ', 'keyup');
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('custom');
        expect(fixture.componentInstance.changes).toEqual(['custom']);
        tabs(fixture).select('Первая');
        key(custom, 'Enter');
        expect(tabs(fixture).selectedValue()).toBe('custom');
    });

    /**
     * Angular replays a captured click through its registered handlers without dispatching
     * another native click. The owner's cancellation must take effect before selection.
     */
    it.each([false, true])('respects click cancellation (%s) during replay', async (cancel) => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.custom.set(true);
        fixture.componentInstance.cancelClick.set(cancel);
        await fixture.whenStable();
        const custom = fixture.debugElement.query(By.css('[data-test="custom"]'));
        const click = new MouseEvent('click', { bubbles: true, cancelable: true });
        Object.defineProperty(click, 'eventPhase', { value: EventPhase.REPLAY });
        custom.triggerEventHandler('click', click);
        await fixture.whenStable();
        expect(click.defaultPrevented).toBe(cancel);
        expect(fixture.componentInstance.changes).toEqual(cancel ? [] : ['custom']);
    });

    it('honors preventDefault and disables custom tabs when the root is disabled', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.custom.set(true);
        fixture.componentInstance.cancelClick.set(true);
        await fixture.whenStable();
        const custom = element(fixture, '[data-test="custom"]');
        custom.click();
        expect(tabs(fixture).selectedValue()).toBe('Первая');
        fixture.componentInstance.cancelClick.set(false);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        custom.click();
        key(custom, 'Enter');
        expect(tabs(fixture).selectedValue()).toBe('Первая');
        expect(custom.tabIndex).toBe(-1);
    });

    it('avoids echoing form writes and supports disabled state and repeated touched notifications after reset', async () => {
        const fixture = TestBed.createComponent(TabsFormHost);
        await fixture.whenStable();
        const control = fixture.componentInstance.control;
        const changes = vi.fn();
        const subscription = control.valueChanges.subscribe(changes);
        control.setValue('two');
        await fixture.whenStable();
        expect(changes).toHaveBeenCalledTimes(1);
        const first = element(fixture, '[role="tab"]');
        first.focus();
        first.click();
        await fixture.whenStable();
        expect(control.value).toBe('one');
        element(fixture, '#outside').focus();
        await fixture.whenStable();
        expect(control.touched).toBe(true);
        control.reset('one');
        first.focus();
        element(fixture, '#outside').focus();
        await fixture.whenStable();
        expect(control.touched).toBe(true);
        control.disable();
        await fixture.whenStable();
        expect(first.hasAttribute('disabled')).toBe(true);
        expect((fixture.nativeElement as HTMLElement).querySelector('[role="tab"][tabindex="0"]')).toBeNull();
        subscription.unsubscribe();
    });

    it('isolates nested roots and distinguishes string keys from numeric keys', async () => {
        const fixture = TestBed.createComponent(NestedTabsHost);
        await fixture.whenStable();
        expect(tabs(fixture).triggers()).toHaveLength(2);
        expect(tabs(fixture).selectedValue()).toBe(1);
        const selected = (fixture.nativeElement as HTMLElement).querySelectorAll('[role="tab"][aria-selected="true"]');
        expect(selected).toHaveLength(2);
        expect(new Set(Array.from(selected, (item) => item.id)).size).toBe(2);
        expect((fixture.nativeElement as HTMLElement).querySelectorAll('[data-active]')).toHaveLength(2);
    });

    it('reports the actual transition direction without imposing panel animations', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        await fixture.whenStable();
        element(fixture, '[data-test="c"]').click();
        await fixture.whenStable();
        expect(tabs(fixture).activationDirection()).toBe('right');
        expect(element(fixture, '[data-panel="c"]').className).not.toContain('ui-tabs-content-animated');
        fixture.componentInstance.rtl.set(true);
        await fixture.whenStable();
        element(fixture, '[data-test="a"]').click();
        await fixture.whenStable();
        expect(tabs(fixture).activationDirection()).toBe('right');
    });

    it('restores selection after the selected tab\'s key changes', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        await fixture.whenStable();
        fixture.componentInstance.items.update((items) => items.map((item) => item.id === 'a' ? { ...item, value: 'Обновлено' } : item));
        await fixture.whenStable();
        expect(tabs(fixture).selectedValue()).toBe('Обновлено');
        expect(fixture.componentInstance.details.at(-1)?.reason).toBe('missing');
    });

    it('moves focus out of a disappearing panel when the value changes externally', async () => {
        const fixture = TestBed.createComponent(TabsTestHost);
        fixture.componentInstance.controlled.set('Первая');
        await fixture.whenStable();
        element(fixture, '[data-panel="a"] input').focus();
        fixture.componentInstance.controlled.set('Вторая');
        await fixture.whenStable();
        expect(document.activeElement).toBe(element(fixture, '[data-test="b"]'));
        expect(fixture.componentInstance.changes).toEqual([]);
    });

    it('overrides the variant and classes through an independent factory without mutating the input', () => {
        const options = Object.freeze({ variant: 'line', className: 'w-full p-2' } as const);
        const classes = tabsListVariants(options).split(' ');
        expect(classes).toContain('bg-transparent');
        expect(classes).toContain('w-full');
        expect(classes).not.toContain('w-fit');
        expect(classes).not.toContain('p-[3px]');
    });
});
