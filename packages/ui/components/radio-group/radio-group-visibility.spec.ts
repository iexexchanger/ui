import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';

/**
 * CSS can hide an item or its wrapper while the component remains in the DOM. Native navigation
 * should skip hidden items and include them again when visible.
 */
@Component({
    imports: [UiRadioGroupComponent, UiRadioGroupItemComponent],
    template: `
        <ui-radio-group [(value)]="selected">
            <ui-radio-group-item value="a" aria-label="Первый" />
            <div [style.display]="hidden() ? 'none' : ''">
                <ui-radio-group-item value="b" aria-label="Скрываемый" />
            </div>
            <ui-radio-group-item value="c" aria-label="Последний" />
            <ui-radio-group-item value="d" aria-label="Невидимый" style="visibility:hidden" />
        </ui-radio-group>
    `,
})
class RadioVisibilityHost {
    readonly selected = signal<string | null>('a');
    readonly hidden = signal(true);
}

/**
 * Find the native input and report any missing item.
 *
 * @param fixture Host fixture.
 * @param value Value of the item under test.
 * @returns The focusable radio input.
 */
function radioInput(
    fixture: ComponentFixture<RadioVisibilityHost>,
    value: string,
): HTMLInputElement {
    const input = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(
        `input[value="${value}"]`,
    );
    if (!input) {
        throw new Error(`Missing radio with value ${value}.`);
    }
    return input;
}

describe('RadioGroup item visibility', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('skips items hidden by CSS on arrow keys and End and includes them when visible again', async () => {
        const fixture = TestBed.createComponent(RadioVisibilityHost);
        await fixture.whenStable();
        const first = radioInput(fixture, 'a');
        first.focus();
        first.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('c');
        expect(document.activeElement).toBe(radioInput(fixture, 'c'));
        radioInput(fixture, 'c').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('c');

        fixture.componentInstance.hidden.set(false);
        await fixture.whenStable();
        radioInput(fixture, 'c').dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
        );
        await fixture.whenStable();
        expect(fixture.componentInstance.selected()).toBe('b');
        expect(document.activeElement).toBe(radioInput(fixture, 'b'));
    });

    it('skips the selected item in the public focus method when CSS hides it', async () => {
        const fixture = TestBed.createComponent(RadioVisibilityHost);
        fixture.componentInstance.selected.set('b');
        await fixture.whenStable();
        const group = fixture.debugElement.query(By.directive(UiRadioGroupComponent))
            .componentInstance as UiRadioGroupComponent;
        group.focus({ preventScroll: true });
        expect(document.activeElement).toBe(radioInput(fixture, 'a'));
    });
});
