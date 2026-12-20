import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiCommandComponent, UiCommandItemComponent } from '@ui/components/command';
import { UiComboboxComponent } from '@ui/components/combobox';
import { UiSelectComponent } from '@ui/components/select';

type CommandItem = Parameters<UiCommandComponent['registerItem']>[0];
type ComboboxItem = Parameters<UiComboboxComponent['registerItem']>[0];
type SelectItem = Parameters<UiSelectComponent['registerItem']>[0];

/** Limit operation counts independently of machine speed. */
function commandItem(id: string, onIdRead: () => void = () => undefined): CommandItem {
    return {
        get id() { onIdRead(); return id; },
        element: document.createElement('div'),
        value: () => id,
        keywords: () => [],
        disabled: () => false,
        groupId: 'group',
        select: () => undefined,
    };
}

/**
 * Track ID reads independently of group lookup when navigating a projected combobox.
 */
function comboboxItem(id: string, onIdRead: () => void = () => undefined): ComboboxItem {
    return {
        ...commandItem(id),
        get id() { onIdRead(); return id; },
        getGroupId: () => 'group',
        scrollIntoView: () => undefined,
        label: () => id,
        focus: () => undefined,
    };
}

/**
 * Count lookups without introducing layout work into the select navigation benchmark.
 */
function selectItem(id: string, order: number, onIdRead: () => void = () => undefined): SelectItem {
    return {
        get id() { onIdRead(); return id; },
        order,
        value: id,
        label: id,
        isDisabled: () => false,
        scrollIntoView: () => undefined,
        focus: () => undefined,
    };
}

@Component({
    imports: [UiCommandComponent, UiCommandItemComponent],
    template: `
        <ui-command [filter]="filter">
            @for (item of items(); track item) {
                <ui-command-item [value]="item">{{ item }}</ui-command-item>
            }
        </ui-command>
    `,
})
class CommandListHostComponent {
    readonly items = signal(Array.from({ length: 1000 }, (_, index) => `item-${index}`));
    readonly filter = vi.fn((value: string, search: string) => Number(value.includes(search)));
}

describe('List performance and behavior', () => {
    it('registers, checks visibility, and removes 5,000 Command items with a linear number of ID reads', async () => {
        const fixture = TestBed.createComponent(UiCommandComponent);
        await fixture.whenStable();
        const command = fixture.componentInstance;
        const count = 5000;
        let reads = 0;
        for (let index = 0; index < count; index += 1) {
            command.registerItem(commandItem(`item-${index}`, () => { reads += 1; }));
        }
        expect(reads).toBeLessThanOrEqual(count * 2);

        reads = 0;
        for (let index = 0; index < count; index += 1) {
            expect(command.isItemVisible(`item-${index}`)).toBe(true);
        }
        expect(reads).toBeLessThanOrEqual(count * 2);

        reads = 0;
        for (let index = 0; index < count; index += 1) {
            command.unregisterItem(`item-${index}`);
        }
        expect(command.hasVisibleItems()).toBe(false);
        expect(reads).toBeLessThanOrEqual(count * 2);
    });

    it('keeps Combobox registration linear and maintains the visibility index', async () => {
        const fixture = TestBed.createComponent(UiComboboxComponent);
        await fixture.whenStable();
        const combobox = fixture.componentInstance;
        const count = 5000;
        let reads = 0;
        for (let index = 0; index < count; index += 1) {
            combobox.registerItem(comboboxItem(`item-${index}`, () => { reads += 1; }));
        }
        expect(reads).toBeLessThanOrEqual(count * 2);
        reads = 0;
        for (let index = 0; index < count; index += 1) {
            expect(combobox.isItemVisible(`item-${index}`)).toBe(true);
        }
        expect(reads).toBeLessThanOrEqual(count * 2);
    });

    it('batches Select registrations and removals even while the list is open', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        await fixture.whenStable();
        const select = fixture.componentInstance;
        select.value.set('item-900');
        select.openMenu();
        const count = 1000;
        let reads = 0;
        for (let index = count - 1; index >= 0; index -= 1) {
            select.registerItem(selectItem(`item-${index}`, index, () => { reads += 1; }));
        }
        expect(reads).toBeLessThanOrEqual(count * 2);
        expect(select.getHighlightedItemId()).toBe('item-900');
        select.onContentKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
        expect(select.getHighlightedItemId()).toBe('item-901');

        reads = 0;
        for (let index = 0; index < count; index += 1) {
            select.unregisterItem(`item-${index}`);
        }
        expect(select.getHighlightedItemId()).toBeNull();
        expect(select.hasVisibleItems()).toBe(false);
        expect(reads).toBeLessThanOrEqual(count * 2);
    });

    it('reuses the Select filter for pointer and keyboard input while respecting disabled state', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        await fixture.whenStable();
        const select = fixture.componentInstance;
        const lastDisabled = signal(false);
        let disabledReads = 0;
        for (let index = 0; index < 1000; index += 1) {
            select.registerItem({
                ...selectItem(`item-${index}`, index),
                isDisabled: () => { disabledReads += 1; return index === 999 && lastDisabled(); },
            });
        }
        select.openMenu();
        select.setHighlightedItem('item-998');
        expect(disabledReads).toBe(1000);
        disabledReads = 0;
        select.setHighlightedItem('item-998');
        select.onContentKeydown(new KeyboardEvent('keydown', { key: 'ArrowDown' }));
        expect(select.getHighlightedItemId()).toBe('item-999');
        expect(disabledReads).toBe(0);

        lastDisabled.set(true);
        select.setHighlightedItem('item-999');
        expect(select.getHighlightedItemId()).not.toBe('item-999');
        expect(disabledReads).toBe(1000);
        select.setSearchQuery('item-998');
        expect(select.getHighlightedItemId()).toBe('item-998');
        select.setSearchQuery('нет совпадений');
        expect(select.getHighlightedItemId()).toBeNull();
    });

    it('preserves the manual Select highlight after a multiselect change', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        fixture.componentRef.setInput('multiple', true);
        await fixture.whenStable();
        const select = fixture.componentInstance;
        select.registerItem(selectItem('one', 0));
        select.registerItem(selectItem('two', 1));
        select.openMenu();
        select.selectValue('one');
        select.setHighlightedItem('two');
        select.selectValue('two');
        expect(select.getHighlightedItemId()).toBe('two');
        expect(select.isSelected('one')).toBe(true);
        expect(select.isSelected('two')).toBe(true);
        select.selectValue('one');
        expect(select.isSelected('one')).toBe(false);
    });

    it('updates Command indexes on search, metadata changes, and item removal', async () => {
        const fixture = TestBed.createComponent(UiCommandComponent);
        await fixture.whenStable();
        const command = fixture.componentInstance;
        const label = signal('Доллар');
        const disabled = signal(false);
        command.registerItem({ ...commandItem('usd'), value: label, disabled, groupId: 'currencies' });
        command.registerItem({ ...commandItem('eur'), value: () => 'Евро', groupId: 'europe' });
        command.setHighlightedItem('usd');
        command.setSearchValue('евро');
        expect(command.isItemVisible('usd')).toBe(false);
        expect(command.hasVisibleItemsInGroup('currencies')).toBe(false);
        expect(command.isItemHighlighted('eur')).toBe(true);

        label.set('Евродоллар');
        expect(command.isItemVisible('usd')).toBe(true);
        expect(command.hasVisibleItemsInGroup('currencies')).toBe(true);
        command.setHighlightedItem('usd');
        disabled.set(true);
        expect(command.isItemHighlighted('eur')).toBe(true);
        expect(command.isItemVisible('usd')).toBe(true);
        command.unregisterItem('eur');
        expect(command.isItemHighlighted('eur')).toBe(false);
        expect(command.hasVisibleItemsInGroup('europe')).toBe(false);
    });

    it('avoids filtering the entire Command list for each child created by the template', async () => {
        const fixture = TestBed.createComponent(CommandListHostComponent);
        await fixture.whenStable();
        const command = fixture.debugElement.query(By.directive(UiCommandComponent)).injector.get(UiCommandComponent);
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelectorAll('ui-command-item')).toHaveLength(1000);
        expect(fixture.componentInstance.filter.mock.calls.length).toBeLessThanOrEqual(3000);

        fixture.componentInstance.filter.mockClear();
        command.setSearchValue('item-999');
        await fixture.whenStable();
        const visible = Array.from(root.querySelectorAll<HTMLElement>('ui-command-item'))
            .filter((element) => element.style.display !== 'none');
        expect(visible).toHaveLength(1);
        expect(visible[0]?.textContent).toBe('item-999');
        expect(fixture.componentInstance.filter.mock.calls.length).toBeLessThanOrEqual(1000);
        fixture.componentInstance.items.set([]);
        await fixture.whenStable();
        expect(command.hasVisibleItems()).toBe(false);
    });
});
