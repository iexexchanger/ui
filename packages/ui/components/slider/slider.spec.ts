import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiSliderDirective, type UiSliderOrientation } from '@ui/components/slider';

/**
 * Exercise the native range number accessor with Angular updates deferred until Tab moves focus
 * away. Changing axes should preserve the native control.
 */
@Component({
    imports: [ReactiveFormsModule, FormField, UiSliderDirective],
    template: `
        <form dir="rtl">
            <label for="volume">Громкость</label>
            <input
                uiSlider
                id="volume"
                type="range"
                name="volume"
                min="0"
                max="10"
                step="0.5"
                value="3"
                uiSize="sm"
                aria-valuetext="Тихо"
            />
        </form>
        <input
            uiSlider
            type="range"
            min="0"
            max="100"
            step="1"
            aria-label="Масштаб"
            [orientation]="orientation()"
            [formControl]="control"
        />
        <input
            uiSlider
            type="range"
            orientation="vertical"
            aria-label="Яркость"
            [formField]="fields.light"
        />
    `,
})
class SliderHost {
    readonly control = new FormControl(50, { nonNullable: true, updateOn: 'blur' });
    readonly orientation = signal<UiSliderOrientation>('horizontal');
    readonly data = signal({ light: 75 });
    readonly fields = form(this.data);
}

it('keeps focus and pending input until blur on axis changes and leaves key handling to the browser', async () => {
    const fixture = TestBed.createComponent(SliderHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const range = root.querySelectorAll('input')[1];
    const host = fixture.componentInstance;
    range.focus();
    range.valueAsNumber = 65;
    range.dispatchEvent(new Event('input', { bubbles: true }));
    host.orientation.set('vertical');
    await fixture.whenStable();
    expect(range.ownerDocument.activeElement).toBe(range);
    expect(range.getAttribute('aria-orientation')).toBe('vertical');
    expect(range.classList).toContain('[writing-mode:vertical-lr]');
    expect(range.valueAsNumber).toBe(65);
    expect(host.control.value).toBe(50);
    const key = new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true });
    range.dispatchEvent(key);
    host.orientation.set('horizontal');
    await fixture.whenStable();
    expect(key.defaultPrevented).toBe(false);
    expect(range.getAttribute('aria-orientation')).toBe('horizontal');
    expect(range.classList).not.toContain('[writing-mode:vertical-lr]');
    range.blur();
    await fixture.whenStable();
    expect(host.control.value).toBe(65);
});

it('preserves direction, constraints, accessible name, and native reset', async () => {
    const fixture = TestBed.createComponent(SliderHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const range = root.querySelector('input');
    if (!range?.form) throw new Error('Expected the slider inside a form.');
    expect(range.getAttribute('data-slot')).toBe('slider');
    expect(range.getAttribute('data-size')).toBe('sm');
    expect(range.getAttribute('aria-valuetext')).toBe('Тихо');
    expect(range.getAttribute('aria-orientation')).toBe('horizontal');
    expect(range.classList).toContain('accent-primary');
    expect(range.classList).not.toContain('border-input');
    expect(range.dir).toBe('');
    expect(range.labels?.[0]?.textContent).toBe('Громкость');
    expect([range.min, range.max, range.step]).toEqual(['0', '10', '0.5']);
    range.stepUp();
    await fixture.whenStable();
    expect(new FormData(range.form).get('volume')).toBe('3.5');
    range.form.reset();
    await fixture.whenStable();
    expect(range.valueAsNumber).toBe(3);
});

it('commits the number and reports touched once when focus leaves the slider with updateOn blur', async () => {
    const fixture = TestBed.createComponent(SliderHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const range = root.querySelectorAll('input')[1];
    const control = fixture.componentInstance.control;
    const changed = vi.fn();
    const subscription = control.valueChanges.subscribe(changed);
    try {
        range.focus();
        range.valueAsNumber = 51;
        range.dispatchEvent(new Event('input', { bubbles: true }));
        range.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(control.value).toBe(50);
        expect(control.untouched).toBe(true);
        range.blur();
        await fixture.whenStable();
        expect(control.value).toBe(51);
        expect(control.touched).toBe(true);
        expect(changed).toHaveBeenCalledExactlyOnceWith(51);
        control.reset();
        await fixture.whenStable();
        expect(range.valueAsNumber).toBe(50);
        expect(control.untouched).toBe(true);
    } finally {
        subscription.unsubscribe();
    }
});

it('uses vertical orientation and returns a number through Signal Forms', async () => {
    const fixture = TestBed.createComponent(SliderHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const range = root.querySelectorAll('input')[2];
    expect(range.getAttribute('aria-orientation')).toBe('vertical');
    expect(range.classList).toContain('[writing-mode:vertical-lr]');
    expect(range.valueAsNumber).toBe(75);
    range.valueAsNumber = 60;
    range.dispatchEvent(new Event('input', { bubbles: true }));
    range.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(fixture.componentInstance.data().light).toBe(60);
    expect(fixture.componentInstance.fields.light().touched()).toBe(true);
});
