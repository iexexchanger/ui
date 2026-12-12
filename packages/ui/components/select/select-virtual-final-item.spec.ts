import { Component, computed, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiSelectComponent } from '@ui/components/select/select.component';
import { UiSelectItemComponent } from '@ui/components/select/select-item.component';
import type { UiSelectOption } from '@ui/components/select/select.types';

/**
 * Update one mounted row through the actual registry and form.
 */
@Component({
    imports: [UiSelectComponent, UiSelectItemComponent],
    template: `
        <form>
            <ui-select [virtualScroll]="virtual()" [items]="items()" required name="choice">
                <ui-select-item
                    [value]="value()"
                    [label]="label()"
                    [disabled]="disabled()"
                    [optionId]="optionId()"
                    [optionPosition]="position()"
                    [optionSetSize]="setSize()"
                >
                    <span>{{ projected() }}</span>
                </ui-select-item>
            </ui-select>
        </form>
    `,
})
class FinalVirtualItemHost {
    readonly virtual = signal(false);
    readonly value = signal('alpha');
    readonly label = signal<string | null>('  Явная подпись  ');
    readonly projected = signal('Проекция');
    readonly optionId = signal<string | null>('вариант-é-💱-"[]#');
    readonly position = signal<number | null>(4);
    readonly setSize = signal<number | null>(2000);
    readonly disabled = signal(false);
    readonly items = computed<readonly UiSelectOption[]>(() => [
        {
            value: this.value(),
            label: this.label() ?? this.projected(),
            disabled: this.disabled(),
        },
    ]);
}

/**
 * Find the native row button or report an incomplete fixture.
 *
 * @param root Test component root.
 * @returns The button with role=option, even when disabled.
 */
function requiredOption(root: ParentNode): HTMLButtonElement {
    const button = root.querySelector<HTMLButtonElement>('ui-select-item button');
    if (!button) throw new Error('Missing final Select row.');
    return button;
}

afterEach(() => TestBed.resetTestingModule());

describe('Virtual Select row behavior', () => {
    it('preserves Unicode IDs without CSS escaping and updates labels after the explicit label clears', async () => {
        const fixture = TestBed.createComponent(FinalVirtualItemHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        const button = requiredOption(root);
        const originalId = button.id;
        expect(originalId).toBe('вариант-é-💱-"[]#');
        expect(document.getElementById(originalId)).toBe(button);
        const registered = vi.spyOn(select, 'registerItem');
        const unregistered = vi.spyOn(select, 'unregisterItem');
        fixture.componentInstance.label.set('');
        fixture.componentInstance.projected.set('  Валюта\n\u00a0💱  ');
        fixture.componentInstance.value.set('beta');
        fixture.componentInstance.optionId.set('другой-漢字-🙂');
        await fixture.whenStable();
        expect(requiredOption(root)).toBe(button);
        expect(button.id).toBe('другой-漢字-🙂');
        expect(document.getElementById(originalId)).toBeNull();
        expect(registered).toHaveBeenLastCalledWith(
            expect.objectContaining({
                id: 'другой-漢字-🙂',
                value: 'beta',
                label: 'Валюта 💱',
            }),
        );
        expect(unregistered).toHaveBeenCalledExactlyOnceWith(originalId);

        fixture.componentInstance.label.set(null);
        fixture.componentInstance.projected.set('Новая проекция');
        await fixture.whenStable();
        expect(registered).toHaveBeenLastCalledWith(
            expect.objectContaining({ label: 'Новая проекция' }),
        );
        fixture.componentInstance.projected.set('Изменённый текст');
        await fixture.whenStable();
        expect(registered).toHaveBeenLastCalledWith(
            expect.objectContaining({ label: 'Изменённый текст' }),
        );
    });

    it('removes fixed height and virtual ARIA attributes when switching back to regular projection', async () => {
        const fixture = TestBed.createComponent(FinalVirtualItemHost);
        fixture.componentInstance.optionId.set(null);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = requiredOption(root);
        const fallbackId = button.id;
        fixture.componentInstance.optionId.set('logical-alpha');
        await fixture.whenStable();
        expect(button.style.height).toContain('--ui-option-height');
        expect(button.getAttribute('aria-posinset')).toBe('4');
        fixture.componentInstance.optionId.set(null);
        await fixture.whenStable();
        expect(button.id).toBe(fallbackId);
        expect(button.style.height).toBe('');
        expect(button.style.minHeight).toBe('');
        expect(button.style.overflow).toBe('');
        expect(button.getAttribute('aria-posinset')).toBeNull();
        expect(button.getAttribute('aria-setsize')).toBeNull();
        expect(button.type).toBe('button');
        expect(button.getAttribute('role')).toBe('option');
    });

    it('reacts to disabled metadata and preserves native form serialization', async () => {
        const fixture = TestBed.createComponent(FinalVirtualItemHost);
        fixture.componentInstance.virtual.set(true);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        const button = requiredOption(root);
        const form = root.querySelector('form');
        if (!form) throw new Error('Missing native form.');
        expect(button.disabled).toBe(true);
        expect(button.getAttribute('aria-disabled')).toBe('true');
        button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(select.value()).toBeNull();
        expect(new FormData(form).has('choice')).toBe(false);
        fixture.componentInstance.disabled.set(false);
        fixture.componentInstance.value.set('beta');
        fixture.componentInstance.label.set('Бета');
        await fixture.whenStable();
        expect(button.disabled).toBe(false);
        expect(button.hasAttribute('aria-disabled')).toBe(false);
        button.click();
        await fixture.whenStable();
        expect(select.value()).toBe('beta');
        expect(button.getAttribute('aria-selected')).toBe('true');
        expect(new FormData(form).get('choice')).toBe('beta');
    });
});
