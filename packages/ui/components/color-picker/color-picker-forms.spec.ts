import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiColorPickerComponent } from '@ui/components/color-picker';

/**
 * Use all supported form bindings and a separate button to distinguish channel changes from leaving
 * the editor.
 */
@Component({
    imports: [ReactiveFormsModule, FormsModule, UiColorPickerComponent],
    template: `
        <ui-color-picker
            [formControl]="reactive"
            [swatches]="['#123456']"
            (valueChange)="changes.push($event)"
        />
        <ui-color-picker [(ngModel)]="templateValue" [swatches]="['#654321']" />
        <button type="button">Следующее поле</button>
    `,
})
class FormsHost {
    readonly reactive = new FormControl('#ffeedd', { updateOn: 'blur' });
    readonly changes: string[] = [];
    templateValue = '#112233';
}

/**
 * Forward the Signal Forms name from the form tree to one hidden input so the browser submits a
 * single entry per composite field.
 */
@Component({
    imports: [FormField, UiColorPickerComponent],
    template: `
        <form><ui-color-picker [formField]="fields.accent" [swatches]="['#345']" /></form>
        <button type="button">Далее</button>
    `,
})
class SignalsHost {
    readonly data = signal({ accent: '#aa22bb' });
    readonly fields = form(this.data, { name: 'theme' });
}

/**
 * Exercise disabled fieldsets and deferred reset with independent model control and no Angular
 * Forms directives.
 */
@Component({
    imports: [UiColorPickerComponent],
    template: `
        <form>
            <fieldset [disabled]="blocked()">
                <ui-color-picker name="color" [(value)]="color" [swatches]="['#abc']" />
            </fieldset>
        </form>
    `,
})
class NativeHost {
    readonly color = signal('#ff0000');
    readonly blocked = signal(false);
}

/**
 * Find the interactive elements of a single picker.
 *
 * @param root Picker element or wrapper containing exactly one instance.
 */
function controls(root: HTMLElement) {
    const field = root.querySelector<HTMLInputElement>('[data-slot="color-picker-hex"]');
    const swatch = root.querySelector<HTMLButtonElement>('[data-slot="color-picker-swatch"]');
    const hue = root.querySelector<HTMLInputElement>('[data-slot="color-picker-hue"]');
    const area = root.querySelector<HTMLElement>('[data-slot="color-picker-area"]');
    if (!field || !swatch || !hue || !area) throw new Error('Missing editing controls.');
    return { field, swatch, hue, area };
}

it('distinguishes channel changes, focus exit, and programmatic reset in Reactive Forms and ngModel', async () => {
    const fixture = TestBed.createComponent(FormsHost);
    await fixture.whenStable();
    const host = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    const panels = root.querySelectorAll<HTMLElement>('ui-color-picker');
    const first = controls(panels[0]);
    const second = controls(panels[1]);
    expect(first.field.value).toBe('#ffeedd');
    expect(second.field.value).toBe('#112233');
    first.swatch.focus();
    first.swatch.click();
    first.field.focus();
    await fixture.whenStable();
    expect(first.field.value).toBe('#123456');
    expect(host.reactive.touched).toBe(false);
    expect(host.reactive.value).toBe('#ffeedd');
    second.field.focus();
    await fixture.whenStable();
    expect(host.reactive.value).toBe('#123456');
    expect(host.reactive.touched).toBe(true);
    second.swatch.click();
    await fixture.whenStable();
    expect(host.templateValue).toBe('#654321');
    host.templateValue = '#998877';
    host.reactive.reset('#0000ff');
    await fixture.whenStable();
    expect(first.field.value).toBe('#0000ff');
    expect(first.hue.value).toBe('240');
    expect(second.field.value).toBe('#998877');
    host.reactive.disable();
    await fixture.whenStable();
    expect(first.field.disabled).toBe(true);
    host.reactive.reset();
    await fixture.whenStable();
    expect(first.field.value).toBe('#000000');
    expect(host.changes).toEqual(['#123456']);
});

it('syncs Signal Forms name, touched state, and value without duplicate FormData entries', async () => {
    const fixture = TestBed.createComponent(SignalsHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const host = fixture.componentInstance;
    const field = host.fields.accent;
    const panel = controls(root);
    const form = root.querySelector('form');
    if (!form) throw new Error('Missing native form.');
    expect(panel.field.value).toBe('#aa22bb');
    expect(new FormData(form).getAll(field().name())).toEqual(['#aa22bb']);
    panel.swatch.focus();
    panel.swatch.click();
    panel.hue.focus();
    await fixture.whenStable();
    expect(host.data().accent).toBe('#334455');
    expect(field().touched()).toBe(false);
    panel.hue.blur();
    await fixture.whenStable();
    expect(field().touched()).toBe(true);
    host.data.set({ accent: '#ff0000' });
    await fixture.whenStable();
    expect(panel.field.value).toBe('#ff0000');
    expect(new FormData(form).getAll(field().name())).toEqual(['#ff0000']);
});

it('respects disabled fieldsets and canceled resets and restores initial color and slider positions', async () => {
    const fixture = TestBed.createComponent(NativeHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const host = fixture.componentInstance;
    const panel = controls(root);
    const form = root.querySelector('form');
    if (!form) throw new Error('Missing native form.');
    host.blocked.set(true);
    await fixture.whenStable();
    panel.area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
    await fixture.whenStable();
    expect(host.color()).toBe('#ff0000');
    expect(panel.area.tabIndex).toBe(-1);
    host.blocked.set(false);
    await fixture.whenStable();
    panel.swatch.click();
    await fixture.whenStable();
    expect(host.color()).toBe('#aabbcc');
    /**
     * Simulate the form owner canceling one reset.
     *
     * @param event Cancelable native form event.
     */
    const preventReset = (event: Event): void => event.preventDefault();
    form.addEventListener('reset', preventReset);
    try {
        form.reset();
    } finally {
        form.removeEventListener('reset', preventReset);
    }
    await fixture.whenStable();
    expect(host.color()).toBe('#aabbcc');
    form.reset();
    await fixture.whenStable();
    expect(host.color()).toBe('#ff0000');
    expect(panel.field.value).toBe('#ff0000');
    expect(panel.hue.value).toBe('0');
    expect(new FormData(form).get('color')).toBe('#ff0000');
});

it('restores the original hue for gray on native reset even when hex bytes match', async () => {
    const fixture = TestBed.createComponent(NativeHost);
    const host = fixture.componentInstance;
    host.color.set('#808080');
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const panel = controls(root);
    const form = root.querySelector('form');
    if (!form) throw new Error('Missing native form.');
    expect(panel.hue.value).toBe('0');
    panel.hue.value = '230';
    panel.hue.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(host.color()).toBe('#808080');
    expect(panel.hue.value).toBe('230');

    form.reset();
    await fixture.whenStable();
    expect(panel.hue.value).toBe('0');
    panel.area.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
    await fixture.whenStable();
    expect(host.color()).toBe('#800000');

    host.color.set('#0000ff');
    await fixture.whenStable();
    form.reset();
    await fixture.whenStable();
    expect(host.color()).toBe('#808080');
    expect(panel.hue.value).toBe('0');
});

it('discards the draft when Signal Forms resets to the same value', async () => {
    const fixture = TestBed.createComponent(SignalsHost);
    await fixture.whenStable();
    const { field } = controls(fixture.nativeElement);
    const host = fixture.componentInstance;
    field.focus();
    field.value = '#123456';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    expect(host.data().accent).toBe('#aa22bb');
    host.fields().reset();
    await fixture.whenStable();
    expect(field.value).toBe('#aa22bb');
    field.blur();
    await fixture.whenStable();
    expect(host.data().accent).toBe('#aa22bb');
});

/**
 * Reconnect one panel to another FormControl. Resetting the previous control must preserve the
 * current edit.
 */
@Component({
    imports: [ReactiveFormsModule, UiColorPickerComponent],
    template: '<ui-color-picker [formControl]="current()" [swatches]="[\'#fff\']" />',
})
class ReplaceControlHost {
    readonly current = signal(new FormControl('#112233', { nonNullable: true }));
}

it('resets drafts only for the active FormControl and avoids writing discarded edits on blur', async () => {
    const fixture = TestBed.createComponent(ReplaceControlHost);
    await fixture.whenStable();
    const { field } = controls(fixture.nativeElement);
    const host = fixture.componentInstance;
    const previous = host.current();
    const active = new FormControl('#334455', { nonNullable: true });
    host.current.set(active);
    await fixture.whenStable();
    field.focus();
    field.value = '#dddddd';
    field.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();
    previous.reset();
    await fixture.whenStable();
    expect(field.value).toBe('#dddddd');
    active.reset();
    await fixture.whenStable();
    expect(field.value).toBe('#334455');
    field.blur();
    await fixture.whenStable();
    expect(active.value).toBe('#334455');
    expect(active.pristine).toBe(true);
});

it('stops dragging on programmatic reset and ignores the old pointer', async () => {
    const fixture = TestBed.createComponent(ReplaceControlHost);
    await fixture.whenStable();
    const { area } = controls(fixture.nativeElement);
    const control = fixture.componentInstance.current();
    vi.spyOn(area, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 100, 100));
    area.dispatchEvent(
        new PointerEvent('pointerdown', {
            pointerId: 8,
            isPrimary: true,
            clientX: 50,
            clientY: 80,
        }),
    );
    await fixture.whenStable();
    expect(control.value).not.toBe('#112233');
    control.reset();
    await fixture.whenStable();
    expect(control.value).toBe('#112233');
    area.dispatchEvent(
        new PointerEvent('pointermove', {
            pointerId: 8,
            clientX: 30,
            clientY: 20,
        }),
    );
    await fixture.whenStable();
    expect(control.value).toBe('#112233');
    expect(control.pristine).toBe(true);
});

it('distinguishes color changes from resets to gray in both Angular Forms modes', async () => {
    const reactive = TestBed.createComponent(ReplaceControlHost);
    const signals = TestBed.createComponent(SignalsHost);
    const control = reactive.componentInstance.current();
    const host = signals.componentInstance;
    control.setValue('#0000ff');
    host.data.set({ accent: '#0000ff' });
    await reactive.whenStable();
    await signals.whenStable();
    const first = controls(reactive.nativeElement);
    const second = controls(signals.nativeElement);
    control.setValue('#808080');
    host.data.set({ accent: '#808080' });
    await reactive.whenStable();
    await signals.whenStable();
    expect([first.hue.value, second.hue.value]).toEqual(['240', '240']);

    control.setValue('#0000ff');
    host.data.set({ accent: '#0000ff' });
    await reactive.whenStable();
    await signals.whenStable();
    control.reset('#808080');
    host.fields().reset({ accent: '#808080' });
    await reactive.whenStable();
    await signals.whenStable();
    expect([first.hue.value, second.hue.value]).toEqual(['0', '0']);
});
