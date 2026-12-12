import { Component, ViewChild, ViewContainerRef, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiSelectComponent } from '@ui/components/select/select.component';
import { UiSelectItemComponent } from '@ui/components/select/select-item.component';

/**
 * Reuse one row instance as the CDK viewport does during scrolling. Let the root Select manage
 * registration and DOM ARIA associations.
 */
@Component({
    imports: [UiSelectComponent, UiSelectItemComponent],
    template: `
        <button data-focus-origin>Фокус viewport</button>
        <ui-select>
            @if (mounted()) {
                <ui-select-item
                    [value]="value()"
                    [label]="label()"
                    [optionId]="optionId()"
                    [optionPosition]="position()"
                    [optionSetSize]="setSize()"
                >
                    <span>{{ label() }}</span>
                </ui-select-item>
            }
        </ui-select>
    `,
})
class RecycledSelectItemHost {
    readonly mounted = signal(true);
    readonly value = signal('alpha');
    readonly label = signal('Альфа');
    readonly optionId = signal<string | null>('logical-alpha');
    readonly position = signal<number | null>(3);
    readonly setSize = signal<number | null>(1000);
}

/**
 * Allow the row input to change and the row to be destroyed before the next browser render.
 */
@Component({
    imports: [UiSelectComponent],
    template: '<ui-select><ng-template #anchor /></ui-select>',
})
class PendingItemDestroyHost {
    /**
     * Use a runtime query in the JIT fixture to access the actual row container.
     */
    @ViewChild('anchor', { read: ViewContainerRef, static: true }) anchor?: ViewContainerRef;
}

/**
 * Find the native option button or report an invalid fixture.
 *
 * @param root Test app root.
 * @returns The only mounted SelectItem button.
 */
function itemButton(root: ParentNode): HTMLButtonElement {
    const button = root.querySelector<HTMLButtonElement>('ui-select-item button');
    if (!button) throw new Error('Missing SelectItem button.');
    return button;
}

afterEach(() => TestBed.resetTestingModule());

describe('Virtual SelectItem row', () => {
    it('clears the previous registration and ARIA association before registering a recycled value and ID', async () => {
        const fixture = TestBed.createComponent(RecycledSelectItemHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        const button = itemButton(root);
        select.value.set('alpha');
        select.openMenu();
        await fixture.whenStable();
        expect(select.getSelectedLabels()).toEqual(['Альфа']);
        const registered = vi.spyOn(select, 'registerItem');
        const unregistered = vi.spyOn(select, 'unregisterItem');

        fixture.componentInstance.value.set('beta');
        fixture.componentInstance.label.set('Бета');
        fixture.componentInstance.optionId.set('logical-beta');
        fixture.componentInstance.position.set(44);
        fixture.componentInstance.setSize.set(2000);
        await fixture.whenStable();
        expect(itemButton(root)).toBe(button);
        expect(button.id).toBe('logical-beta');
        expect(button.getAttribute('aria-posinset')).toBe('44');
        expect(button.getAttribute('aria-setsize')).toBe('2000');
        expect(select.getSelectedLabels()).toEqual(['alpha']);
        select.setHighlightedItem(null);
        select.setHighlightedItem('logical-alpha');
        expect(select.getHighlightedItemId()).not.toBe('logical-alpha');
        expect(unregistered).toHaveBeenCalledWith('logical-alpha');
        expect(registered).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'logical-beta', value: 'beta' }),
        );
        const removalOrder = unregistered.mock.invocationCallOrder[0];
        const registrationOrder = registered.mock.invocationCallOrder[0];
        if (removalOrder === undefined || registrationOrder === undefined)
            throw new Error('The row was not unregistered and registered again.');
        expect(removalOrder).toBeLessThan(registrationOrder);

        fixture.componentInstance.mounted.set(false);
        await fixture.whenStable();
        select.value.set('beta');
        await fixture.whenStable();
        expect(select.getSelectedLabels()).toEqual(['beta']);
        select.setHighlightedItem('logical-beta');
        expect(select.getHighlightedItemId()).not.toBe('logical-beta');
        expect(unregistered).toHaveBeenCalledWith('logical-beta');
        expect(unregistered.mock.calls.filter(([id]) => id === 'logical-beta')).toHaveLength(1);
    });

    it('unregisters the current ID on teardown before render even when a new input is pending', async () => {
        const fixture = TestBed.createComponent(PendingItemDestroyHost);
        await fixture.whenStable();
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        const anchor = fixture.componentInstance.anchor;
        if (!anchor) throw new Error('Missing dynamic SelectItem container.');
        const item = anchor.createComponent(UiSelectItemComponent);
        item.setInput('value', 'alpha');
        item.setInput('label', 'Альфа');
        item.setInput('optionId', 'logical-alpha');
        await fixture.whenStable();
        select.value.set('alpha');
        await fixture.whenStable();
        expect(select.getSelectedLabels()).toEqual(['Альфа']);
        const unregistered = vi.spyOn(select, 'unregisterItem');
        item.setInput('optionId', 'logical-beta');
        item.destroy();
        await fixture.whenStable();
        expect(select.getSelectedLabels()).toEqual(['alpha']);
        expect(unregistered).toHaveBeenCalledExactlyOnceWith('logical-alpha');
        expect(unregistered).not.toHaveBeenCalledWith('logical-beta');
    });

    it('releases the previous registration when recycling a value with the same logical ID', async () => {
        const fixture = TestBed.createComponent(RecycledSelectItemHost);
        await fixture.whenStable();
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        const registered = vi.spyOn(select, 'registerItem');
        const unregistered = vi.spyOn(select, 'unregisterItem');
        fixture.componentInstance.value.set('beta');
        fixture.componentInstance.label.set('Бета');
        await fixture.whenStable();
        expect(unregistered).toHaveBeenCalledWith('logical-alpha');
        expect(registered).toHaveBeenCalledWith(
            expect.objectContaining({ id: 'logical-alpha', value: 'beta' }),
        );
        const removalOrder = unregistered.mock.invocationCallOrder[0];
        const registrationOrder = registered.mock.invocationCallOrder[0];
        if (removalOrder === undefined || registrationOrder === undefined)
            throw new Error('The row value did not change.');
        expect(removalOrder).toBeLessThan(registrationOrder);
    });

    it('exposes the logical ID, position, and full set size with an exact row height', async () => {
        const fixture = TestBed.createComponent(RecycledSelectItemHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = itemButton(root);
        expect(button.id).toBe('logical-alpha');
        expect(button.getAttribute('aria-posinset')).toBe('3');
        expect(button.getAttribute('aria-setsize')).toBe('1000');
        expect(button.tabIndex).toBe(-1);
        expect(button.style.height).toContain('--ui-option-height');
        expect(Number.parseFloat(button.style.minHeight)).toBe(0);
        expect(button.style.overflow).toBe('hidden');
    });

    it('keeps the fallback ID and natural height without virtual ARIA attributes for regular projection', async () => {
        const fixture = TestBed.createComponent(RecycledSelectItemHost);
        fixture.componentInstance.optionId.set(null);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = itemButton(root);
        const fallbackId = button.id;
        expect(fallbackId).not.toBe('');
        expect(button.getAttribute('aria-posinset')).toBeNull();
        expect(button.getAttribute('aria-setsize')).toBeNull();
        expect(button.style.height).toBe('');
        expect(button.style.minHeight).toBe('');
        expect(button.style.overflow).toBe('');
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        button.dispatchEvent(down);
        expect(down.defaultPrevented).toBe(false);
        fixture.componentInstance.label.set('Длинная проецируемая подпись');
        await fixture.whenStable();
        expect(button.id).toBe(fallbackId);
        expect(button.textContent).toContain('Длинная проецируемая подпись');
    });

    it('preserves outer viewport focus on virtual mousedown and hover', async () => {
        const fixture = TestBed.createComponent(RecycledSelectItemHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        select.openMenu();
        await fixture.whenStable();
        const button = itemButton(root);
        const origin = root.querySelector<HTMLButtonElement>('[data-focus-origin]');
        if (!origin) throw new Error('Missing external focus target.');
        select.setHighlightedItem(null);
        origin.focus();
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        button.dispatchEvent(down);
        const move = new MouseEvent('pointermove', { bubbles: true, clientX: 5, clientY: 5 });
        Object.defineProperties(move, {
            pointerType: { value: 'mouse' },
            movementX: { value: 1 },
            movementY: { value: 1 },
        });
        button.dispatchEvent(move);
        await fixture.whenStable();
        expect(down.defaultPrevented).toBe(true);
        expect(select.isItemHighlighted('logical-alpha')).toBe(true);
        expect(document.activeElement).toBe(origin);
        expect(button.tabIndex).toBe(-1);
    });

    it.each([true, false])(
        'keeps focus with the correct owner in the registry focus callback with virtual=%s',
        async (virtual) => {
            const fixture = TestBed.createComponent(RecycledSelectItemHost);
            if (!virtual) fixture.componentInstance.optionId.set(null);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const select = fixture.debugElement
                .query(By.directive(UiSelectComponent))
                .injector.get(UiSelectComponent);
            const registered = vi.spyOn(select, 'registerItem');
            fixture.componentInstance.label.set('Обновлённая подпись');
            await fixture.whenStable();
            const record = registered.mock.calls.at(-1)?.[0];
            const origin = root.querySelector<HTMLButtonElement>('[data-focus-origin]');
            if (!record || !origin) throw new Error('Missing row focus callback registration.');
            origin.focus();
            record.focus();
            await fixture.whenStable();
            expect(document.activeElement).toBe(virtual ? origin : itemButton(root));
        },
    );
});
