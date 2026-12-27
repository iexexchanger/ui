import { adjacentOptionIndex, createVirtualEntries, UiListIndex } from './virtual-list';

describe('Navigation through enabled options', () => {
    it('enters at the directional edge when a filter removes the previous highlight', () => {
        expect(adjacentOptionIndex(-1, 3, 1, true)).toBe(0);
        expect(adjacentOptionIndex(-1, 3, -1, false)).toBe(2);
        expect(adjacentOptionIndex(5, 3, -1, true)).toBe(2);
        expect(adjacentOptionIndex(5, 3, 1, false)).toBe(0);
    });

    it('distinguishes a blocked edge from a wrapped step to the same row', () => {
        expect(adjacentOptionIndex(-1, 0, 1, true)).toBeUndefined();
        expect(adjacentOptionIndex(0, 1, 1, false)).toBeUndefined();
        expect(adjacentOptionIndex(0, 1, -1, true)).toBe(0);
        expect(adjacentOptionIndex(0, 4, -1, true)).toBe(3);
        expect(adjacentOptionIndex(3, 4, 1, true)).toBe(0);
        expect(adjacentOptionIndex(3, 4, 1, false)).toBeUndefined();
        expect(adjacentOptionIndex(2, 4, 1, false)).toBe(3);
    });
});

describe('Logical option identities', () => {
    it('keeps long safe keys compact and stable across reordering without collisions', () => {
        const key = 'customer-'.repeat(12) + '42';
        const values = [key, '', 'a', '61', 'a b', 'é', 'e\u0301', '\ud800', '😄', '\u0000'];
        const ids = createVirtualEntries(values, 'options').map((item) => item.id);
        const reordered = createVirtualEntries([...values].reverse(), 'options');
        expect(ids[0].length).toBeLessThan(key.length + 32);
        expect(ids).toEqual(reordered.map((item) => item.id).reverse());
        expect(new Set(ids).size).toBe(values.length);
        expect(ids.every((id) => /^[\w-]+$/.test(id))).toBe(true);
        expect(() => createVirtualEntries([key, key], 'options')).toThrow(/duplicate/);
    });

    it('keeps explicit list IDs distinct when an option contains the virtual row delimiter', () => {
        const first = createVirtualEntries(['east-content-virtual-k42'], 'orders-content');
        const other = createVirtualEntries(['42'], 'orders-content-virtual-keast-content');
        expect(first[0].id).not.toBe(other[0].id);
        expect(new UiListIndex(first).has(other[0].id)).toBe(false);
    });

    it('resolves previous IDs after reordering arbitrary keys and ignores foreign IDs', () => {
        const keys = ['a', '61', 'a-b', '', 'A 12', '😀', '漢字', '\ud800', '\u0000'];
        const original = createVirtualEntries(keys, 'options');
        const entries = createVirtualEntries([...keys].reverse(), 'options');
        const index = new UiListIndex(entries);
        for (const [position, entry] of original.entries()) {
            expect(index.get(entry.id)?.value()).toBe(keys[position]);
            expect(index.position(entry.id)).toBe(keys.length - 1 - position);
        }
        expect(index.has('another-virtual-ka')).toBe(false);
        expect(index.has('options-virtual-61')).toBe(false);
        expect(index.has('options-virtual-zz')).toBe(false);
        expect(index.has('options-virtual-0000')).toBe(false);
    });
});
