import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiLabelDirective } from '@ui/components/label';

/**
 * Test explicit and wrapping labels with native fields. The composite checkbox must forward its ID
 * to the inner input. A label that only targets the custom host cannot activate the field.
 */
@Component({
    imports: [UiCheckboxComponent, UiLabelDirective],
    template: `
        <label uiLabel id="dynamic-label" [htmlFor]="target()" [class]="classes()">Выбор</label>
        <input id="label-first" type="checkbox" [disabled]="disabled()" (change)="recordChange()" />
        <input id="label-second" type="checkbox" />
        <label uiLabel id="nested-label">
            <input id="label-nested" type="checkbox" (change)="recordChange()" />
            Запомнить
        </label>
        <ui-checkbox id="label-composed" [(checked)]="checked" [disabled]="disabled()" />
        <label uiLabel id="composed-label" for="label-composed">Условия</label>
    `,
})
class LabelTestHost {
    readonly target = signal('label-first');
    readonly classes = signal('');
    readonly disabled = signal(false);
    readonly checked = signal(false);
    readonly changes = signal(0);

    /**
     * Count actual field changes to detect double toggles caused by an extra manual click on the
     * label.
     */
    recordChange(): void {
        this.changes.update((count) => count + 1);
    }
}

/**
 * Find the expected native element. Report the missing field or label ID if the template lacks it.
 */
function getLabelElement<T extends HTMLElement>(fixture: ComponentFixture<LabelTestHost>, id: string): T {
    const root = fixture.nativeElement as HTMLElement;
    const element = root.querySelector<T>(`#${id}`);

    if (!element) {
        throw new Error(`Missing label with ID ${id}.`);
    }

    return element;
}

describe('Label associations with native fields', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
    });

    it('preserves native label behavior and toggles the associated field once', async () => {
        const fixture = TestBed.createComponent(LabelTestHost);
        await fixture.whenStable();
        const label = getLabelElement<HTMLLabelElement>(fixture, 'dynamic-label');
        const input = getLabelElement<HTMLInputElement>(fixture, 'label-first');

        expect(label.control).toBe(input);
        expect(label.getAttribute('data-slot')).toBe('label');
        expect(label.getAttribute('role')).toBeNull();
        expect(label.tabIndex).toBe(-1);
        label.click();
        expect(input.checked).toBe(true);
        expect(fixture.componentInstance.changes()).toBe(1);
    });

    it('updates the association when htmlFor changes without DOM observers', async () => {
        const fixture = TestBed.createComponent(LabelTestHost);
        await fixture.whenStable();
        fixture.componentInstance.target.set('label-second');
        await fixture.whenStable();
        const label = getLabelElement<HTMLLabelElement>(fixture, 'dynamic-label');
        const second = getLabelElement<HTMLInputElement>(fixture, 'label-second');

        expect(label.control).toBe(second);
        label.click();
        expect(second.checked).toBe(true);
        expect(getLabelElement<HTMLInputElement>(fixture, 'label-first').checked).toBe(false);
    });

    it('activates a nested field natively without duplicate events', async () => {
        const fixture = TestBed.createComponent(LabelTestHost);
        await fixture.whenStable();
        const label = getLabelElement<HTMLLabelElement>(fixture, 'nested-label');
        const input = getLabelElement<HTMLInputElement>(fixture, 'label-nested');

        expect(label.control).toBe(input);
        label.click();
        expect(input.checked).toBe(true);
        input.click();
        expect(input.checked).toBe(false);
        expect(fixture.componentInstance.changes()).toBe(2);
    });

    it('targets the composite checkbox\'s inner input and keeps its model in sync', async () => {
        const fixture = TestBed.createComponent(LabelTestHost);
        await fixture.whenStable();
        const label = getLabelElement<HTMLLabelElement>(fixture, 'composed-label');
        const input = getLabelElement<HTMLInputElement>(fixture, 'label-composed');

        expect(input.tagName).toBe('INPUT');
        expect(label.control).toBe(input);
        label.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.checked()).toBe(true);
        label.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.checked()).toBe(false);
    });

    it('respects native disabled state on regular and composite checkboxes', async () => {
        const fixture = TestBed.createComponent(LabelTestHost);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();

        getLabelElement<HTMLLabelElement>(fixture, 'dynamic-label').click();
        getLabelElement<HTMLLabelElement>(fixture, 'composed-label').click();
        await fixture.whenStable();

        expect(getLabelElement<HTMLInputElement>(fixture, 'label-first').checked).toBe(false);
        expect(fixture.componentInstance.checked()).toBe(false);
        expect(fixture.componentInstance.changes()).toBe(0);
    });

    it('merges and updates custom classes while preserving the native for attribute', async () => {
        const fixture = TestBed.createComponent(LabelTestHost);
        fixture.componentInstance.classes.set('grid gap-4 text-base font-normal');
        await fixture.whenStable();
        const label = getLabelElement<HTMLLabelElement>(fixture, 'dynamic-label');

        for (const className of ['grid', 'gap-4', 'text-base', 'font-normal']) {
            expect(label.classList.contains(className)).toBe(true);
        }
        for (const className of ['flex', 'gap-2', 'text-sm', 'font-medium']) {
            expect(label.classList.contains(className)).toBe(false);
        }
        expect(label.htmlFor).toBe('label-first');

        fixture.componentInstance.classes.set('');
        await fixture.whenStable();
        expect(label.classList.contains('grid')).toBe(false);
        expect(label.classList.contains('flex')).toBe(true);
    });
});
