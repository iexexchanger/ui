import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiColorPickerDirective } from '@ui/components/color-picker';

/**
 * Exercise native datalist swatches and form-based color editing.
 */
@Component({
    imports: [ReactiveFormsModule, FormField, UiColorPickerDirective],
    template: `
        <form>
            <label for="color">Акцент</label>
            <input
                uiColorPicker
                type="color"
                id="color"
                name="accent"
                list="palette"
                value="#cc4400"
                uiSize="xl"
            />
            <datalist id="palette"><option value="#ddbb00"></option></datalist>
        </form>
        <input uiColorPicker type="color" aria-label="Текст" [formControl]="text" />
        <input uiColorPicker type="color" aria-label="Фон" [formField]="fields.background" />
    `,
})
class ColorPickerHost {
    readonly text = new FormControl('#123456', { nonNullable: true });
    readonly data = signal({ background: '#fefefe' });
    readonly fields = form(this.data);
}

it('preserves the native list, field name, value, reset behavior, and swatch density', async () => {
    const fixture = TestBed.createComponent(ColorPickerHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = root.querySelector('input');
    if (!input?.form) throw new Error('Expected the color picker inside a form.');
    expect(input.getAttribute('data-slot')).toBe('color-picker');
    expect(input.getAttribute('data-size')).toBe('xl');
    expect(input.classList).toContain('cursor-pointer');
    expect(input.classList).toContain('border-input');
    expect(input.labels?.[0]?.textContent).toBe('Акцент');
    expect(input.list?.options[0]?.value).toBe('#ddbb00');
    input.value = '#ddbb00';
    await fixture.whenStable();
    expect(new FormData(input.form).get('accent')).toBe('#ddbb00');
    input.form.reset();
    await fixture.whenStable();
    expect(input.value).toBe('#cc4400');
});

it('preserves native input events, disabled state, and Angular Forms field format', async () => {
    const fixture = TestBed.createComponent(ColorPickerHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const [, text, background] = root.querySelectorAll('input');
    expect(text.value).toBe('#123456');
    expect(background.value).toBe('#fefefe');
    text.value = '#aabbcc';
    text.dispatchEvent(new Event('input', { bubbles: true }));
    background.value = '#aabbdd';
    background.dispatchEvent(new Event('input', { bubbles: true }));
    background.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(fixture.componentInstance.text.value).toBe('#aabbcc');
    expect(fixture.componentInstance.data().background).toBe('#aabbdd');
    expect(fixture.componentInstance.fields.background().touched()).toBe(true);
    fixture.componentInstance.text.disable();
    await fixture.whenStable();
    expect(text.disabled).toBe(true);
});
