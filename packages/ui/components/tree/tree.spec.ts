import { TestBed } from '@angular/core/testing';
import { describe, expect, it, vi } from 'vitest';
import { UiTreeComponent, type UiTreeNode } from '@ui/components/tree';

const nodes: readonly UiTreeNode[] = [
    {
        id: 'start 1',
        label: 'Документы',
        children: [
            { id: 'draft', label: 'Закрыто', disabled: true },
            { id: 'intro', label: 'Введение' },
            { id: 'api', label: 'Контракты', children: [{ id: 'read', label: 'Чтение' }] },
        ],
    },
    { id: 'archive', label: 'Архив' },
];

/**
 * Create an independent tree and expose only the rendered DOM and public API.
 */
async function createTree() {
    const fixture = TestBed.createComponent(UiTreeComponent);
    fixture.componentRef.setInput('nodes', nodes);
    fixture.componentRef.setInput('aria-label', 'Разделы');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;

    /**
     * Read the active row through the root's ARIA association.
     */
    function active(): HTMLElement | undefined {
        const id = root.getAttribute('aria-activedescendant');
        return Array.from(root.querySelectorAll<HTMLElement>('[role=treeitem]')).find(
            (item) => item.id === id,
        );
    }

    /**
     * Simulate keyboard input at the tree's single tab stop.
     */
    async function key(value: string, options: KeyboardEventInit = {}): Promise<KeyboardEvent> {
        const event = new KeyboardEvent('keydown', {
            key: value,
            bubbles: true,
            cancelable: true,
            ...options,
        });
        root.dispatchEvent(event);
        await fixture.whenStable();
        return event;
    }

    return { fixture, root, active, key };
}

describe('Tree', () => {
    it('expands only visible branches, reports node position, and preserves sibling IDs', async () => {
        const { fixture, root, active } = await createTree();
        expect(root.getAttribute('role')).toBe('tree');
        expect(root.getAttribute('aria-label')).toBe('Разделы');
        expect(root.tabIndex).toBe(0);
        const initial = root.querySelectorAll('[role=treeitem]');
        expect(initial.length).toBe(2);
        expect(active()?.getAttribute('aria-expanded')).toBe('false');
        const archiveId = initial[1].id;
        fixture.componentRef.setInput('expandedIds', ['start 1']);
        await fixture.whenStable();
        const items = root.querySelectorAll('[role=treeitem]');
        expect(items.length).toBe(5);
        expect(items[4].id).toBe(archiveId);
        expect(items[0].getAttribute('aria-expanded')).toBe('true');
        expect(items[1].getAttribute('aria-disabled')).toBe('true');
        expect(items[2].getAttribute('aria-level')).toBe('2');
        expect(items[2].getAttribute('aria-setsize')).toBe('3');
        expect(items[2].getAttribute('aria-posinset')).toBe('2');
        expect(items[2].hasAttribute('aria-expanded')).toBe(false);
        expect(items[3].getAttribute('aria-expanded')).toBe('false');
    });

    it('keeps focus, selection, and expansion separate and restores focus to a collapsed parent', async () => {
        const { root, fixture, key, active } = await createTree();
        root.focus();
        expect((await key('ArrowRight')).defaultPrevented).toBe(true);
        expect(fixture.componentInstance.expandedIds()).toEqual(['start 1']);
        await key('ArrowRight');
        expect(active()?.textContent).toContain('Введение');
        expect(fixture.componentInstance.selectedIds()).toEqual([]);
        await key(' ');
        expect(active()?.getAttribute('aria-selected')).toBe('true');
        expect(fixture.componentInstance.selectedIds()).toEqual(['intro']);
        await key('ArrowDown');
        await key('ArrowRight');
        await key('ArrowRight');
        expect(active()?.textContent).toContain('Чтение');
        await key('ArrowLeft');
        expect(active()?.textContent).toContain('Контракты');
        fixture.componentRef.setInput('expandedIds', []);
        await fixture.whenStable();
        expect(active()?.textContent).toContain('Документы');
        expect(root.ownerDocument.activeElement).toBe(root);
        expect(fixture.componentInstance.selectedIds()).toEqual(['intro']);
    });

    it('respects RTL, boundary navigation, search, cancellation, and IME input', async () => {
        const { key, root, active, fixture } = await createTree();
        root.dir = 'rtl';
        await key('ArrowLeft');
        expect(fixture.componentInstance.expandedIds()).toEqual(['start 1']);
        await key('End');
        expect(active()?.textContent).toContain('Архив');
        await key('Home');
        expect(active()?.textContent).toContain('Документы');
        await key('к');
        expect(active()?.textContent).toContain('Контракты');
        expect((await key('ArrowUp', { altKey: true })).defaultPrevented).toBe(false);
        expect((await key('Enter', { isComposing: true })).defaultPrevented).toBe(false);
        await key('ArrowRight');
        expect(active()?.textContent).toContain('Документы');
        expect(fixture.componentInstance.selectedIds()).toEqual([]);
    });

    it('toggles visible enabled nodes while retaining hidden selections', async () => {
        const { fixture, root, key } = await createTree();
        fixture.componentRef.setInput('selectionMode', 'multiple');
        fixture.componentRef.setInput('selectedIds', ['read']);
        await fixture.whenStable();
        expect(root.getAttribute('aria-multiselectable')).toBe('true');
        await key('ArrowRight');
        await key('a', { ctrlKey: true });
        expect(fixture.componentInstance.selectedIds()).toEqual([
            'read',
            'start 1',
            'intro',
            'api',
            'archive',
        ]);
        await key('a', { metaKey: true });
        expect(fixture.componentInstance.selectedIds()).toEqual(['read']);
        const items = root.querySelectorAll<HTMLElement>('[role=treeitem]');
        items[1].click();
        await fixture.whenStable();
        expect(fixture.componentInstance.selectedIds()).toEqual(['read']);
        items[2].click();
        await fixture.whenStable();
        expect(fixture.componentInstance.selectedIds()).toEqual(['read', 'intro']);
        expect(root.ownerDocument.activeElement).toBe(root);
        items[0].querySelector<HTMLElement>('[data-slot=tree-toggle]')?.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.expandedIds()).toEqual([]);
        expect(fixture.componentInstance.selectedIds()).toEqual(['read', 'intro']);
    });

    it('avoids a dangling focus reference in an empty tree', async () => {
        const { fixture, root, key } = await createTree();
        fixture.componentRef.setInput('nodes', []);
        fixture.componentRef.setInput('emptyText', 'Нет разделов');
        await fixture.whenStable();
        expect(root.textContent).toContain('Нет разделов');
        expect(root.hasAttribute('aria-activedescendant')).toBe(false);
        expect((await key(' ')).defaultPrevented).toBe(false);
    });

    /**
     * On keyboard entry, the previously active node may be below the tree's visible area. Reveal it
     * without scrolling the outer window or dialog.
     */
    it('reveals the active node on focus and scrolls only its own viewport', async () => {
        const { root, active, fixture, key } = await createTree();
        const first = active();
        await key('End');
        const last = active();
        if (!first || !last) throw new Error('Missing active tree item.');
        const scrollPage = vi.fn();
        last.scrollIntoView = scrollPage;
        vi.spyOn(root, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 900, 200, 40));
        vi.spyOn(first, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 900, 200, 40));
        vi.spyOn(last, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 940, 200, 40));
        Object.defineProperties(root, {
            clientHeight: { value: 40 },
            offsetHeight: { value: 40 },
            scrollHeight: { value: 80 },
        });
        expect(root.scrollTop).toBe(0);
        root.focus();
        await fixture.whenStable();
        expect(root.scrollTop).toBe(40);
        root.scrollTop = 0;
        await key('Home');
        await key('End');
        expect(root.scrollTop).toBe(40);
        expect(scrollPage).not.toHaveBeenCalled();
    });

    /**
     * When the app changes modes, preserve external keys and expose only the allowed number of
     * selections through ARIA.
     */
    it('shows one selection in single-select mode and restores the others when switching back', async () => {
        const { root, fixture } = await createTree();
        fixture.componentRef.setInput('selectionMode', 'multiple');
        fixture.componentRef.setInput('selectedIds', ['archive', 'start 1']);
        await fixture.whenStable();
        expect(root.querySelectorAll('[aria-selected=true]')).toHaveLength(2);
        fixture.componentRef.setInput('selectionMode', 'single');
        await fixture.whenStable();
        expect(root.hasAttribute('aria-multiselectable')).toBe(false);
        expect(root.querySelectorAll('[aria-selected=true]')).toHaveLength(1);
        expect(root.querySelector('[aria-selected=true]')?.textContent).toContain('Архив');
        fixture.componentRef.setInput('selectionMode', 'multiple');
        await fixture.whenStable();
        expect(root.querySelectorAll('[aria-selected=true]')).toHaveLength(2);
        expect(fixture.componentInstance.selectedIds()).toEqual(['archive', 'start 1']);
    });
});
