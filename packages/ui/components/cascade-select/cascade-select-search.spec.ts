import { TestBed } from '@angular/core/testing';
import { UiCascadeSelectComponent } from '@ui/components/cascade-select';
import type { UiCascadeSelectItem } from '@ui/components/cascade-select';

/**
 * Filter both levels through the native field and real portal buttons. Labels and codes come from
 * one immutable snapshot.
 */
it('normalizes labels and codes once per snapshot and rebuilds the index when items change', async () => {
    const fixture = TestBed.createComponent(UiCascadeSelectComponent);
    const items: readonly UiCascadeSelectItem[] = [{
        label: 'Страна',
        value: 1,
        children: Array.from({ length: 500 }, (_, index) => ({
            value: index,
            label: 'АУДИТ ' + index,
            code: 'CITY-' + index,
        })),
    }];
    fixture.componentRef.setInput('items', items);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const trigger = root.querySelector<HTMLButtonElement>('button[aria-haspopup=dialog]');
    trigger?.click();
    await fixture.whenStable();
    const panelId = trigger?.getAttribute('aria-controls');
    const panel = panelId ? document.getElementById(panelId) : null;
    const input = panel?.querySelector('input');
    if (!input || !panel) {
        throw new Error('The CascadeSelect search panel did not open.');
    }
    const original = String.prototype.toLowerCase;
    let count = 0;
    const spy = vi.spyOn(String.prototype, 'toLowerCase').mockImplementation(function (this: string): string {
        if (String(this).startsWith('АУДИТ ') || String(this).startsWith('CITY-')) {
            count++;
        }
        return original.call(this);
    });

    /**
     * Enter the next search value and wait for the portal to update.
     */
    async function enter(field: HTMLInputElement, text: string): Promise<void> {
        field.value = text;
        field.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
    }

    try {
        await enter(input, 'city-499');
        expect(panel.querySelector('[role=option]')?.textContent).toContain('Страна');
        expect(count).toBeLessThanOrEqual(1000);
        count = 0;
        await enter(input, 'аудит 498');
        expect(count).toBe(0);
        const replacement = [{ value: 2, label: 'Регион', children: [{ label: 'Село', value: '498' }] }];
        fixture.componentRef.setInput('items', replacement);
        await fixture.whenStable();
        expect(panel.querySelector('[role=option]')).toBeNull();
        await enter(input, 'СЕЛО');
        expect(panel.querySelector('[role=option]')?.textContent).toContain('Регион');
    } finally {
        spy.mockRestore();
    }
});
