import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiNativeSelectDirective } from '@ui/components/native-select';

/**
 * Check styling for single selection, native multiselect lists, and typed Angular values through
 * ngValue.
 */
@Component({
    imports: [ReactiveFormsModule, FormField, UiNativeSelectDirective],
    template: `
        <form dir="rtl">
            <label for="languages">Языки</label>
            <select
                uiNativeSelect
                id="languages"
                name="language"
                uiSize="sm"
                multiple
                required
                size="3"
                class="max-w-64"
            >
                <optgroup label="Язык">
                    <option selected value="en">English</option>
                    <option value="de">Deutsch</option>
                    <option selected value="fr">Français</option>
                </optgroup>
            </select>
        </form>
        <select uiNativeSelect aria-label="Регион" [formControl]="control">
            @for (region of regions; track region.id) {
                <option [ngValue]="region">{{ region.name }}</option>
            }
        </select>
        <select uiNativeSelect aria-label="Тема" [formField]="fields.theme">
            <option value="dark">Тёмная</option>
            <option value="light">Светлая</option>
        </select>
    `,
})
class NativeSelectHost {
    readonly regions = [
        { id: 1, name: 'Север' },
        { id: 2, name: 'Юг' },
    ];
    readonly control = new FormControl(this.regions[0], { nonNullable: true });
    readonly data = signal({ theme: 'light' });
    readonly fields = form(this.data);
}

it('preserves list size, native labels, FormData, and restoration of multiple values', async () => {
    const fixture = TestBed.createComponent(NativeSelectHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const select = root.querySelector('select');
    if (!select?.form) throw new Error('Expected a select inside the form.');
    expect(select.getAttribute('data-slot')).toBe('native-select');
    expect(select.getAttribute('data-size')).toBe('sm');
    expect(select.classList).toContain('max-w-64');
    expect(select.classList).toContain('border-input');
    expect(select.size).toBe(3);
    expect(select.labels[0]?.textContent).toBe('Языки');
    expect(select.hasAttribute('role')).toBe(false);
    expect(new FormData(select.form).getAll('language')).toEqual(['en', 'fr']);
    select.selectedIndex = -1;
    await fixture.whenStable();
    expect(select.validity.valueMissing).toBe(true);
    select.form.reset();
    await fixture.whenStable();
    expect(new FormData(select.form).getAll('language')).toEqual(['en', 'fr']);
});

it('retains object identity in Angular Forms and updates Signal Forms on a native event', async () => {
    const fixture = TestBed.createComponent(NativeSelectHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const [, region, theme] = root.querySelectorAll('select');
    region.selectedIndex = 1;
    region.dispatchEvent(new Event('change', { bubbles: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.control.value).toBe(fixture.componentInstance.regions[1]);
    fixture.componentInstance.control.disable();
    await fixture.whenStable();
    expect(region.disabled).toBe(true);
    expect(theme.value).toBe('light');
    theme.value = 'dark';
    // A native select fires input first for Signal Forms, then change for
    // SelectControlValueAccessor in Reactive Forms.
    theme.dispatchEvent(new Event('input', { bubbles: true }));
    theme.dispatchEvent(new Event('change', { bubbles: true }));
    theme.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(fixture.componentInstance.data().theme).toBe('dark');
    expect(fixture.componentInstance.fields.theme().touched()).toBe(true);
});
