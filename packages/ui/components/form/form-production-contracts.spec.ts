import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
} from '@ui/components/form';
import { UiRadioGroupComponent, UiRadioGroupItemComponent } from '@ui/components/radio-group';

/**
 * Exercise the group's public dynamic ARIA input with the forms adapter. Its own description should
 * supplement the form hint on both the group and its items.
 */
@Component({
    imports: [UiFormControlDirective, UiFormDescriptionComponent, UiFormItemComponent,
        UiFormLabelDirective, UiRadioGroupComponent, UiRadioGroupItemComponent],
    template: `
        <span id="own-description">Собственная подсказка</span>
        <span id="next-description">Следующая подсказка</span>
        <ui-form-item>
            <label uiFormLabel>Выбор тарифа</label>
            <ui-radio-group uiFormControl [aria-describedby]="description()">
                <ui-radio-group-item value="a" aria-label="Первый тариф" />
            </ui-radio-group>
            <ui-form-description id="form-description">Подсказка формы</ui-form-description>
        </ui-form-item>
    `,
})
class DynamicGroupDescriptionHost {
    readonly description = signal<string | null>('own-description');
}

/**
 * Preserve an existing static aria-describedby on a native field. The standard ARIA input must keep
 * the original reading order of hints.
 */
@Component({
    imports: [UiFormControlDirective, UiFormDescriptionComponent, UiFormItemComponent],
    template: `
        <span id="legacy-description">Прежняя подсказка</span>
        <ui-form-item>
            <input uiFormControl aria-describedby="legacy-description" />
            <ui-form-description id="legacy-form-description">Подсказка формы</ui-form-description>
        </ui-form-item>
    `,
})
class LegacyNativeDescriptionHost {}

describe('Form public ARIA behavior', () => {
    it('keeps the dynamic RadioGroup description alongside the form description', async () => {
        const fixture = TestBed.createComponent(DynamicGroupDescriptionHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const group = root.querySelector('ui-radio-group');
        const input = root.querySelector('input');
        expect(group?.getAttribute('aria-describedby')?.split(' ')).toEqual([
            'own-description', 'form-description',
        ]);
        expect(input?.getAttribute('aria-describedby')?.split(' ')).toEqual([
            'own-description', 'form-description',
        ]);
        fixture.componentInstance.description.set('next-description form-description next-description');
        await fixture.whenStable();
        expect(group?.getAttribute('aria-describedby')?.split(' ')).toEqual([
            'next-description', 'form-description',
        ]);
        fixture.componentInstance.description.set(null);
        await fixture.whenStable();
        expect(group?.getAttribute('aria-describedby')).toBe('form-description');
    });

    it('places the static native description before the form hint', async () => {
        const fixture = TestBed.createComponent(LegacyNativeDescriptionHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('input')?.getAttribute('aria-describedby')).toBe(
            'legacy-description legacy-form-description',
        );
    });
});
