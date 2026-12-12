import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiDropdownMenuComponent } from '@ui/components/dropdown-menu';

/**
 * Create DOM nodes and register them through the public API for a large menu. Count ID reads to
 * measure registry work independently of machine speed.
 */
function registerMenuItems(
    menu: UiDropdownMenuComponent,
    count: number,
    read: () => void,
): HTMLElement {
    const panel = document.createElement('div');
    document.body.append(panel);
    menu.registerPanel(panel);
    for (let index = 0; index < count; index++) {
        const element = document.createElement('button');
        element.textContent = `Пункт ${index}`;
        panel.append(element);
        menu.registerItem({
            get id(): string {
                read();
                return String(index);
            },
            element,
            disabled: () => false,
            focus: () => element.focus(),
            select: () => element.click(),
        });
    }
    return panel;
}

describe('DropdownMenu performance with large collections', () => {
    afterEach(() => {
        vi.restoreAllMocks();
        TestBed.resetTestingModule();
    });

    it('registers and removes 1,000 items with a linear number of ID reads', async () => {
        const fixture = TestBed.createComponent(UiDropdownMenuComponent);
        await fixture.whenStable();
        let reads = 0;
        const menu = fixture.componentInstance;
        const panel = registerMenuItems(menu, 1000, () => {
            reads++;
        });
        try {
            expect(reads).toBeLessThanOrEqual(4000);
            menu.highlightLastItem();
            expect(menu.isItemHighlighted('999')).toBe(true);
            reads = 0;
            for (let index = 0; index < 1000; index++) menu.unregisterItem(String(index));
            expect(menu.getNavigableItems()).toHaveLength(0);
            expect(reads).toBeLessThanOrEqual(2000);
        } finally {
            panel.remove();
        }
    });

    it('reads DOM order once per action without pairwise sorting', async () => {
        const fixture = TestBed.createComponent(UiDropdownMenuComponent);
        await fixture.whenStable();
        const menu = fixture.componentInstance;
        const panel = registerMenuItems(menu, 1000, () => {});
        try {
            const last = panel.lastElementChild;
            if (!last) throw new Error('Expected the final item in the menu.');
            panel.prepend(last);
            const comparisons = vi.spyOn(Node.prototype, 'compareDocumentPosition');
            const snapshots = vi.spyOn(panel, 'querySelectorAll');
            menu.highlightFirstItem();
            expect(menu.isItemHighlighted('999')).toBe(true);
            expect(comparisons.mock.calls.length).toBe(0);
            expect(snapshots).toHaveBeenCalledTimes(1);
            menu.moveHighlighted(1);
            expect(menu.isItemHighlighted('0')).toBe(true);
            expect(snapshots).toHaveBeenCalledTimes(2);
        } finally {
            panel.remove();
        }
    });

    it('skips sorting and refocusing when hovering the focused item again', async () => {
        const fixture = TestBed.createComponent(UiDropdownMenuComponent);
        await fixture.whenStable();
        const menu = fixture.componentInstance;
        const panel = registerMenuItems(menu, 1000, () => {});
        try {
            menu.highlightFromPointer(
                '999',
                new PointerEvent('pointermove', { pointerType: 'mouse' }),
            );
            const current = panel.lastElementChild;
            if (!(current instanceof HTMLElement)) throw new Error('Missing menu item.');
            const focus = vi.spyOn(current, 'focus');
            const comparisons = vi.spyOn(Node.prototype, 'compareDocumentPosition');
            const snapshots = vi.spyOn(panel, 'querySelectorAll');
            for (let index = 0; index < 20; index++) {
                menu.highlightFromPointer(
                    '999',
                    new PointerEvent('pointermove', { pointerType: 'mouse' }),
                );
            }
            expect(document.activeElement).toBe(current);
            expect(menu.isItemHighlighted('999')).toBe(true);
            expect(focus).not.toHaveBeenCalled();
            expect(comparisons.mock.calls.length).toBe(0);
            expect(snapshots).not.toHaveBeenCalled();
        } finally {
            panel.remove();
        }
    });

    it('uses current disabled state and replacement registrations without a stale index', async () => {
        const fixture = TestBed.createComponent(UiDropdownMenuComponent);
        await fixture.whenStable();
        const menu = fixture.componentInstance;
        const blocked = signal(false);
        const first = document.createElement('button');
        const second = document.createElement('button');
        const panel = document.createElement('div');
        panel.append(first, second);
        document.body.append(panel);
        menu.registerPanel(panel);
        try {
            menu.registerItem({
                id: 'first',
                element: first,
                disabled: blocked,
                focus: () => first.focus(),
                select: () => {},
            });
            menu.registerItem({
                id: 'second',
                element: second,
                disabled: () => false,
                focus: () => second.focus(),
                select: () => {},
            });
            menu.highlightFirstItem();
            expect(menu.isItemHighlighted('first')).toBe(true);
            blocked.set(true);
            menu.highlightFirstItem();
            expect(menu.isItemHighlighted('second')).toBe(true);
            menu.setHighlightedItem('first');
            expect(menu.isItemHighlighted('second')).toBe(true);
            menu.unregisterItem('first');
            menu.registerItem({
                id: 'first',
                element: first,
                disabled: () => false,
                focus: () => first.focus(),
                select: () => {},
            });
            panel.append(first);
            menu.highlightLastItem();
            expect(menu.isItemHighlighted('first')).toBe(true);
        } finally {
            panel.remove();
        }
    });
});
