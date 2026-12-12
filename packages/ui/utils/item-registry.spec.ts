import { computed } from '@angular/core';
import { UiItemRegistry } from './item-registry';

interface Item {
    readonly id: string;
    readonly order: number;
    readonly label: string;
}

describe('Item registry', () => {
    it('reflects insertions, replacements, and removals immediately in reactive reads', () => {
        const registry = new UiItemRegistry<Item>();
        const label = computed(() => registry.get('one')?.label ?? null);
        expect(label()).toBeNull();

        registry.register({ id: 'one', order: 0, label: 'Первая подпись' });
        expect(label()).toBe('Первая подпись');
        registry.register({ id: 'one', order: 0, label: 'Обновлённая подпись' });
        expect(label()).toBe('Обновлённая подпись');
        registry.unregister('one');
        expect(label()).toBeNull();
    });

    it('preserves the previous snapshot and the order of re-registered items', () => {
        const registry = new UiItemRegistry<Item>();
        registry.register({ id: 'one', order: 0, label: 'Один' });
        registry.register({ id: 'two', order: 1, label: 'Два' });
        const original = registry.items();

        registry.register({ id: 'one', order: 0, label: 'Новый один' });
        expect(original.map((item) => item.label)).toEqual(['Один', 'Два']);
        expect(registry.items().map((item) => item.label)).toEqual(['Два', 'Новый один']);
    });

    it('sorts a batch of registrations once on read', () => {
        const compare = vi.fn((first: Item, second: Item) => first.order - second.order);
        const registry = new UiItemRegistry<Item>(compare);
        for (let index = 999; index >= 0; index -= 1) {
            registry.register({ id: `${index}`, order: index, label: `${index}` });
        }
        expect(compare).not.toHaveBeenCalled();
        expect(registry.items().map((item) => item.order)).toEqual(Array.from({ length: 1000 }, (_, index) => index));
        compare.mockClear();
        registry.items();
        registry.get('50');
        registry.unregister('отсутствующий');
        registry.items();
        expect(compare).not.toHaveBeenCalled();
    });
});
