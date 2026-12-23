import { TestBed } from '@angular/core/testing';
import { UiToolbarOverflowComponent } from '@ui/components/toolbar';

const actions = [
    { id: 'export', label: 'Export' },
    { id: 'save', label: 'Save', priority: 20 },
    { id: 'delete', label: 'Delete', disabled: true },
];

/**
 * Models a 152px row, a 6px gap and three equally sized commands in viewport coordinates.
 */
function toolbarBounds(this: HTMLElement): DOMRect {
    if (this.classList.contains('row')) return new DOMRect(0, 0, 152, 32);
    if (this.classList.contains('action')) return new DOMRect(0, 0, 70, 32);
    if (this.classList.contains('gap')) return new DOMRect(0, 0, 6, 0);
    return new DOMRect();
}

describe('Priority-based toolbar', () => {
    afterEach(() => vi.restoreAllMocks());

    it('keeps the highest priority in the row and lists hidden actions in source order', async () => {
        const fixture = TestBed.createComponent(UiToolbarOverflowComponent);
        fixture.componentRef.setInput('actions', actions);
        fixture.componentRef.setInput('moreLabel', 'More');
        const host: HTMLElement = fixture.nativeElement;
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(toolbarBounds);
        const invoked = vi.fn();
        fixture.componentInstance.invoked.subscribe(invoked);
        await fixture.whenStable();
        const visible = host.querySelectorAll<HTMLButtonElement>('[data-action-id]');
        expect(Array.from(visible, (button) => button.textContent?.trim())).toEqual(['Save']);
        visible[0]?.click();
        await fixture.whenStable();
        expect(invoked).toHaveBeenCalledExactlyOnceWith('save');
        host.querySelector<HTMLButtonElement>('button[uiDropdownMenuTrigger]')?.click();
        await fixture.whenStable();
        const hidden = document.querySelectorAll<HTMLButtonElement>('[role="menuitem"]');
        expect(Array.from(hidden, (button) => button.textContent?.trim())).toEqual([
            'Export',
            'Delete',
        ]);
        expect(hidden[1]?.getAttribute('aria-disabled')).toBe('true');
        hidden[0]?.click();
        await fixture.whenStable();
        expect(invoked.mock.calls).toEqual([['save'], ['export']]);
    });
});
