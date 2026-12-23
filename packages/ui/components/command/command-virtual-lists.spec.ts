import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiVirtualListEntry } from '@ui/utils/virtual-list';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiCommandComponent,
    UiCommandInputComponent,
    UiCommandListComponent,
    UiCommandEmptyComponent,
} from '@ui/components/command';
import {
    UiComboboxComponent,
    UiComboboxContentComponent,
    UiComboboxInputComponent,
    UiComboboxListComponent,
    UiComboboxEmptyComponent,
    UiComboboxTriggerComponent,
} from '@ui/components/combobox';

/**
 * Use the same data for navigation, search, and record updates. Disabled rows near both ends have
 * unique IDs.
 */
const options = Array.from({ length: 5000 }, (_, index) => ({
    value: 'id-' + index,
    label: 'Пункт ' + index,
    disabled: index === 0 || index === 4998,
    keywords: ['alias-' + index],
    group: 'Группа ' + Math.floor(index / 1000),
}));

/**
 * Switch control modes without changing the data or test conditions. The list can disappear
 * independently of the input and the open portal.
 */
@Component({
    imports: [
        UiCommandComponent, UiCommandInputComponent, UiCommandListComponent, UiCommandEmptyComponent,
        UiComboboxComponent, UiComboboxContentComponent, UiComboboxInputComponent, UiComboboxListComponent,
        UiComboboxEmptyComponent, ReactiveFormsModule,
    ],
    template: `
        @if (mounted() && family() === 'command') {
            <ui-command virtualScroll [items]="items()" (selected)="commands.push($event)" [shouldFilter]="local()">
                <ui-command-input aria-label="Команды" />
                @if (withList()) {
                    <ui-command-list>
                        <ui-command-empty text="Нет данных" />
                    </ui-command-list>
                }
            </ui-command>
        } @else if (mounted()) {
            <ui-combobox virtualScroll [items]="items()" [formControl]="choice" autoHighlight [filter]="local()">
                <ui-combobox-input aria-label="Варианты" />
                <ui-combobox-content>
                    @if (withList()) {
                        <ui-combobox-list>
                            <ui-combobox-empty text="Нет данных" />
                        </ui-combobox-list>
                    }
                </ui-combobox-content>
            </ui-combobox>
        }
    `,
})
class VirtualListsHost {
    readonly family = signal<'combobox' | 'command'>('combobox');
    readonly items = signal(options);
    readonly choice = new FormControl<string | null>(null);
    readonly commands: string[] = [];
    readonly local = signal(true);
    readonly mounted = signal(true);
    readonly withList = signal(true);
}

/**
 * In multiselect mode without a text field, focus stays on the list as the initial option scrolls
 * out of view.
 */
@Component({
    imports: [UiComboboxComponent, UiComboboxTriggerComponent, UiComboboxContentComponent, UiComboboxListComponent],
    template: `
        <ui-combobox virtualScroll multiple [items]="items" [(value)]="value">
            <ui-combobox-trigger aria-label="Пункты">Выбрать</ui-combobox-trigger>
            <ui-combobox-content><ui-combobox-list /></ui-combobox-content>
        </ui-combobox>
    `,
})
class TriggerListHost {
    readonly items = options;
    readonly value = signal<string[] | string | null>([]);
}

/**
 * Dispatch a cancelable keyboard event with a real target and support for IME composition.
 */
function key(target: HTMLElement, value: string, composing = false): void {
    target.dispatchEvent(new KeyboardEvent('keydown', {
        key: value,
        bubbles: true,
        cancelable: true,
        isComposing: composing,
    }));
}

/**
 * Enter text as a native browser input would.
 */
function search(input: HTMLInputElement, text: string): void {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Read the reference from the control itself. Return null if the corresponding option is unmounted,
 * even when its logical index is known.
 */
function active(target: HTMLElement): HTMLElement | null {
    return document.getElementById(target.getAttribute('aria-activedescendant') ?? '');
}

/**
 * Return an existing element with its precise DOM type or fail the test.
 */
function requiredElement<T extends HTMLElement>(selector: string): T {
    const element = document.querySelector<T>(selector);
    if (!element) throw new Error('No element matches ' + selector);
    return element;
}

for (const family of ['combobox', 'command'] as const) {
    describe('Virtual list for ' + family, () => {
        it('encodes identifiers only for rendered or highlighted virtual rows', async () => {
            const reads = vi.spyOn(UiVirtualListEntry.prototype, 'id', 'get');
            try {
                const fixture = TestBed.createComponent(VirtualListsHost);
                fixture.componentInstance.family.set(family);
                await fixture.whenStable();
                const input = requiredElement<HTMLInputElement>('input[role="combobox"]');
                input.focus();
                await fixture.whenStable();
                key(input, 'ArrowUp');
                await fixture.whenStable();
                expect(active(input)?.getAttribute('aria-posinset')).toBe('5000');
                expect(new Set(reads.mock.contexts).size).toBeLessThanOrEqual(64);
            } finally {
                reads.mockRestore();
            }
        });

        it('bounds the DOM for 5,000 records and navigates the full list while skipping disabled rows', async () => {
            const fixture = TestBed.createComponent(VirtualListsHost);
            fixture.componentInstance.family.set(family);
            await fixture.whenStable();
            const input = requiredElement<HTMLInputElement>('input[role="combobox"]');
            input.focus();
            await fixture.whenStable();
            const list = requiredElement('[role="listbox"]');
            expect(list.querySelectorAll('[role="option"]').length).toBeGreaterThan(1);
            expect(list.querySelectorAll('[role="option"]').length).toBeLessThanOrEqual(32);
            expect(active(input)?.getAttribute('aria-setsize')).toBe('5000');
            expect(active(input)?.getAttribute('aria-posinset')).toBe('2');

            key(input, 'ArrowUp');
            await fixture.whenStable();
            expect(document.activeElement).toBe(input);
            expect(list.scrollTop).toBeGreaterThan(100_000);
            expect(active(input)?.getAttribute('aria-posinset')).toBe('5000');
            expect(active(input)?.textContent).toContain('Пункт 4999');
            expect(list.querySelectorAll('[role="option"]').length).toBeLessThanOrEqual(32);
            key(input, 'ArrowUp');
            await fixture.whenStable();
            expect(active(input)?.getAttribute('aria-posinset')).toBe('4998');

            key(input, 'Enter', true);
            await fixture.whenStable();
            expect(fixture.componentInstance.commands).toEqual([]);
            expect(fixture.componentInstance.choice.value).toBeNull();
            key(input, 'Enter');
            await fixture.whenStable();
            if (family === 'combobox') {
                expect(fixture.componentInstance.choice.value).toBe('id-4997');
                expect(fixture.componentInstance.choice.dirty).toBe(true);
                expect(input.value).toBe('Пункт 4997');
                expect(input.hasAttribute('aria-activedescendant')).toBe(false);
            } else {
                expect(fixture.componentInstance.commands).toEqual(['id-4997']);
            }
        });

        it('filters beyond the visible range and updates positions, IDs, and the empty state', async () => {
            const fixture = TestBed.createComponent(VirtualListsHost);
            fixture.componentInstance.family.set(family);
            await fixture.whenStable();
            const input = requiredElement<HTMLInputElement>('input[role="combobox"]');
            input.focus();
            await fixture.whenStable();
            search(input, ' ALIAS-4012 ');
            await fixture.whenStable();
            const id = active(input)?.id;
            expect(id).toBeTruthy();
            expect(active(input)?.getAttribute('aria-setsize')).toBe('1');
            expect(active(input)?.textContent).toContain('Пункт 4012');
            expect(active(input)?.textContent).toContain('Группа 4');
            search(input, 'отсутствует');
            await fixture.whenStable();
            expect(input.hasAttribute('aria-activedescendant')).toBe(false);
            expect(document.querySelectorAll('[role="option"]').length).toBe(0);
            expect(requiredElement('[role="status"]').style.display).not.toBe('none');
            fixture.componentInstance.items.set([options[4012], options[2]]);
            fixture.componentInstance.local.set(false);
            await fixture.whenStable();
            expect(active(input)?.id).toBe(id);
            expect(active(input)?.getAttribute('aria-setsize')).toBe('2');
            requiredElement('[aria-posinset="2"]').click();
            await fixture.whenStable();
            if (family === 'command') {
                expect(fixture.componentInstance.commands).toEqual(['id-2']);
            } else {
                expect(fixture.componentInstance.choice.value).toBe('id-2');
            }
        });

        it('keeps keyboard navigation and ARIA in sync as rows change, become disabled, or get filtered again', async () => {
            const fixture = TestBed.createComponent(VirtualListsHost);
            const host = fixture.componentInstance;
            host.family.set(family);
            await fixture.whenStable();
            const input = requiredElement<HTMLInputElement>('input[role="combobox"]');
            input.focus();
            await fixture.whenStable();
            key(input, 'ArrowUp');
            await fixture.whenStable();
            const previous = active(input);
            expect(previous?.getAttribute('aria-posinset')).toBe('5000');

            const renamed = { ...options[4999], label: 'Новая подпись', keywords: ['новая'] };
            host.items.set([renamed, options[1], options[2]]);
            await fixture.whenStable();
            expect(active(input)?.id).toBe(previous?.id);
            expect(active(input)?.getAttribute('aria-posinset')).toBe('1');
            expect(active(input)?.getAttribute('aria-setsize')).toBe('3');
            expect(active(input)?.textContent).toContain('Новая подпись');

            host.items.set([{ ...renamed, disabled: true }, options[1], options[2]]);
            await fixture.whenStable();
            expect(active(input)?.getAttribute('aria-posinset')).toBe('2');
            search(input, 'новая');
            await fixture.whenStable();
            expect(input.hasAttribute('aria-activedescendant')).toBe(false);
            expect(requiredElement('[role="option"]').getAttribute('aria-disabled')).toBe('true');
            if (family === 'combobox') {
                expect(requiredElement<HTMLButtonElement>('button[role="option"]').disabled).toBe(true);
            }
            key(input, 'Enter');
            await fixture.whenStable();
            expect(host.commands).toEqual([]);
            expect(host.choice.value).toBeNull();

            host.local.set(false);
            host.items.set([options[2], options[1]]);
            await fixture.whenStable();
            expect(active(input)?.textContent).toContain('Пункт 2');
            expect(active(input)?.getAttribute('aria-setsize')).toBe('2');
            host.local.set(true);
            await fixture.whenStable();
            expect(input.hasAttribute('aria-activedescendant')).toBe(false);
            expect(document.querySelector('[role="option"]')).toBeNull();
            host.items.set([renamed]);
            await fixture.whenStable();
            expect(active(input)?.id).toBe(previous?.id);
            expect(active(input)?.hasAttribute('aria-disabled')).toBe(false);
            key(input, 'Enter');
            await fixture.whenStable();
            if (family === 'combobox') {
                expect(host.choice.value).toBe('id-4999');
                expect(input.value).toBe('Новая подпись');
            } else {
                expect(host.commands).toEqual(['id-4999']);
            }
        });

        it('clears stale ARIA references without scrolling back to an offscreen highlight', async () => {
            const fixture = TestBed.createComponent(VirtualListsHost);
            fixture.componentInstance.family.set(family);
            await fixture.whenStable();
            const input = requiredElement<HTMLInputElement>('input[role="combobox"]');
            input.focus();
            await fixture.whenStable();
            const list = requiredElement('[role="listbox"]');
            expect(active(input)).toBeTruthy();
            list.scrollTop = 90_000;
            list.dispatchEvent(new Event('scroll'));
            await fixture.whenStable();
            expect(list.scrollTop).toBe(90_000);
            expect(list.querySelector('[aria-posinset="2"]')).toBeNull();
            expect(input.hasAttribute('aria-activedescendant')).toBe(false);
            key(input, 'ArrowDown');
            await fixture.whenStable();
            expect(active(input)?.getAttribute('aria-posinset')).toBe('3');
            expect(list.scrollTop).toBeLessThan(200);
            const removeListener = vi.spyOn(list, 'removeEventListener');
            try {
                fixture.componentInstance.mounted.set(false);
                await fixture.whenStable();
                expect(list.isConnected).toBe(false);
                expect(removeListener).toHaveBeenCalledWith('scroll', expect.any(Function));
            } finally {
                removeListener.mockRestore();
            }
        });
    });
}

it('keeps focus on the list with a separate trigger during Home, End, and multiple selection', async () => {
    const fixture = TestBed.createComponent(TriggerListHost);
    await fixture.whenStable();
    const trigger = requiredElement('ui-combobox-trigger button');
    trigger.focus();
    key(trigger, 'ArrowDown');
    await fixture.whenStable();
    const list = requiredElement('[role="listbox"]');
    expect(document.activeElement).toBe(list);
    key(list, 'End');
    await fixture.whenStable();
    expect(active(list)?.textContent).toContain('Пункт 4999');
    key(list, 'Enter');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toEqual(['id-4999']);
    expect(active(list)?.getAttribute('aria-selected')).toBe('true');
    key(list, 'Home');
    await fixture.whenStable();
    expect(active(list)?.getAttribute('aria-posinset')).toBe('2');
    expect(document.activeElement).toBe(list);
    key(list, 'Escape');
    await fixture.whenStable();
    expect(document.activeElement).toBe(trigger);
});

it('prevents Combobox from moving or confirming the highlight after list removal', async () => {
    const fixture = TestBed.createComponent(VirtualListsHost);
    const host = fixture.componentInstance;
    await fixture.whenStable();
    const input = requiredElement<HTMLInputElement>('input[role="combobox"]');
    input.focus();
    await fixture.whenStable();
    key(input, 'ArrowDown');
    await fixture.whenStable();
    expect(active(input)?.getAttribute('aria-posinset')).toBe('3');

    host.withList.set(false);
    await fixture.whenStable();
    expect(document.querySelector('[role="listbox"]')).toBeNull();
    expect(input.hasAttribute('aria-controls')).toBe(false);
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
    key(input, 'ArrowDown');
    await fixture.whenStable();
    key(input, 'Enter');
    await fixture.whenStable();
    expect(host.choice.value).toBeNull();
    expect(host.choice.pristine).toBe(true);

    host.withList.set(true);
    await fixture.whenStable();
    expect(active(input)?.getAttribute('aria-posinset')).toBe('3');
    key(input, 'Enter');
    await fixture.whenStable();
    expect(host.choice.value).toBe('id-2');
});

it('clears the Command reference to a removed list even when its data remains', async () => {
    const fixture = TestBed.createComponent(VirtualListsHost);
    fixture.componentInstance.family.set('command');
    await fixture.whenStable();
    const input = requiredElement<HTMLInputElement>('input[role="combobox"]');
    expect(input.getAttribute('aria-expanded')).toBe('true');
    fixture.componentInstance.withList.set(false);
    await fixture.whenStable();
    expect(input.hasAttribute('aria-controls')).toBe(false);
    expect(input.hasAttribute('aria-activedescendant')).toBe(false);
    expect(input.getAttribute('aria-expanded')).toBe('false');
    key(input, 'Enter');
    await fixture.whenStable();
    expect(fixture.componentInstance.commands).toEqual([]);
    fixture.componentInstance.withList.set(true);
    await fixture.whenStable();
    expect(active(input)?.getAttribute('aria-posinset')).toBe('2');
});

it.each(['command', 'combobox'] as const)('%s restores the highlight on a second Home press after manual scrolling', async (family) => {
    const fixture = family === 'command' ? TestBed.createComponent(VirtualListsHost) : TestBed.createComponent(TriggerListHost);
    const host = fixture.componentInstance;
    if (host instanceof VirtualListsHost) host.family.set('command');
    await fixture.whenStable();
    let field: HTMLElement;
    if (family === 'command') {
        field = requiredElement('input[role="combobox"]');
        field.focus();
    } else {
        const trigger = requiredElement('ui-combobox-trigger button');
        trigger.focus();
        key(trigger, 'ArrowDown');
        await fixture.whenStable();
        field = requiredElement('[role="listbox"]');
    }
    const list = requiredElement('[role="listbox"]');
    expect(active(field)?.getAttribute('aria-posinset')).toBe('2');
    list.scrollTop = 90_000;
    list.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
    expect(field.hasAttribute('aria-activedescendant')).toBe(false);
    key(field, 'Home');
    await fixture.whenStable();
    expect(active(field)?.getAttribute('aria-posinset')).toBe('2');
    expect(list.scrollTop).toBeLessThan(200);
});

it('ignores Command hover events when the list scrolls under a stationary pointer', async () => {
    const fixture = TestBed.createComponent(VirtualListsHost);
    fixture.componentInstance.family.set('command');
    await fixture.whenStable();
    const input = requiredElement<HTMLInputElement>('input[role="combobox"]');
    const third = requiredElement('[aria-posinset="3"]');
    third.dispatchEvent(new PointerEvent('pointerenter', { pointerType: 'mouse' }));
    await fixture.whenStable();
    expect(active(input)?.getAttribute('aria-posinset')).toBe('2');
    third.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'touch' }));
    await fixture.whenStable();
    expect(active(input)?.getAttribute('aria-posinset')).toBe('2');
    third.dispatchEvent(new PointerEvent('pointermove', { pointerType: 'mouse' }));
    await fixture.whenStable();
    expect(active(input)?.getAttribute('aria-posinset')).toBe('3');
});
