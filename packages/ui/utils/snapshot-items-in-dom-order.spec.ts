import { snapshotItemsInDomOrder } from '@ui/utils';

describe('Snapshot of registered items in DOM order', () => {
    it('tracks nested item reordering without comparing DOM positions', () => {
        const root = document.createElement('div');
        const wrapper = document.createElement('section');
        const first = { element: document.createElement('button') };
        const second = { element: document.createElement('button') };
        wrapper.append(second.element);
        root.append(wrapper, first.element);
        const items = [first, second] as const;
        const getElement = vi.fn((item: typeof first) => item.element);
        const compare = vi.spyOn(Node.prototype, 'compareDocumentPosition');
        try {
            expect(snapshotItemsInDomOrder(items, root, getElement)).toEqual([second, first]);
            expect(getElement).toHaveBeenCalledTimes(2);
            expect(compare).not.toHaveBeenCalled();
            root.prepend(first.element);
            expect(snapshotItemsInDomOrder(items, root, getElement)).toEqual([first, second]);
            expect(items).toEqual([first, second]);
        } finally {
            compare.mockRestore();
        }
    });

    it('returns null for incomplete coverage, a missing element, or a duplicate node', () => {
        const root = document.createElement('div');
        const element = document.createElement('button');
        root.append(element);
        expect(snapshotItemsInDomOrder([{ element }, { element: document.createElement('button') }], root, (item) => item.element)).toBeNull();
        expect(snapshotItemsInDomOrder([{ element }, { element: null }], root, (item) => item.element)).toBeNull();
        expect(snapshotItemsInDomOrder([{ element }, { element }], root, (item) => item.element)).toBeNull();
    });

    it('avoids accessing elements without a root and returns a complete empty snapshot', () => {
        const getElement = vi.fn(() => document.createElement('button'));
        expect(snapshotItemsInDomOrder([{}], null, getElement)).toBeNull();
        expect(getElement).not.toHaveBeenCalled();
        expect(snapshotItemsInDomOrder([], document.createElement('div'), getElement)).toEqual([]);
    });
});
