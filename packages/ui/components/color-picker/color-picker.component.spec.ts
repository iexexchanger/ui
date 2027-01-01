import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiColorPickerComponent } from '@ui/components/color-picker';

/**
 * Wrap the picker in a native form and inspect visible controls, FormData, and two-way bindings.
 */
@Component({
    imports: [UiColorPickerComponent],
    template: `
        <form>
            <ui-color-picker
                name="accent"
                aria-label="Accent"
                [(value)]="color"
                [alpha]="alpha()"
                [swatches]="swatches"
                [disabled]="disabled()"
                [readonly]="readOnly()"
                [labels]="{ hex: 'Hex', palette: 'Colors' }"
            />
        </form>
    `,
})
class PickerHost {
    readonly color = signal('#12Abcd');
    readonly alpha = signal(false);
    readonly disabled = signal(false);
    readonly readOnly = signal(false);
    readonly swatches = ['#12abcd', 'invalid', '#FF0000', '#f00', '#0044ff80'];
}

/**
 * Find a part within a specific panel and identify missing parts in the error.
 *
 * @param root Form or individual picker panel.
 * @param slot Suffix of the public data-slot.
 */
function part<T extends HTMLElement = HTMLElement>(root: HTMLElement, slot: string): T {
    const element = root.querySelector<T>(`[data-slot="color-picker-${slot}"]`);
    if (!element) throw new Error(`Missing palette element for slot ${slot}.`);
    return element;
}

/**
 * Enter a draft as if typing or pasting.
 *
 * @param field Channel or full-color field.
 * @param value Text before commit.
 */
function typeValue(field: HTMLInputElement, value: string): void {
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('Color picker panel', () => {
    it('normalizes hex, drops invalid or duplicate swatches, and updates FormData', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        if (!form) throw new Error('Missing form.');
        const hex = part<HTMLInputElement>(root, 'hex');
        expect(hex.getAttribute('aria-label')).toBe('Hex');
        expect(hex.value).toBe('#12abcd');
        expect(root.querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Accent');
        expect(part(root, 'palette').getAttribute('aria-label')).toBe('Colors');
        const swatches = root.querySelectorAll<HTMLButtonElement>(
            '[data-slot="color-picker-swatch"]',
        );
        expect(swatches.length).toBe(3);
        expect(swatches[0].getAttribute('aria-pressed')).toBe('true');
        swatches[1].click();
        await fixture.whenStable();
        expect(fixture.componentInstance.color()).toBe('#ff0000');
        expect(swatches[1].getAttribute('aria-pressed')).toBe('true');
        expect(new FormData(form).getAll('accent')).toEqual(['#ff0000']);
        swatches[1].focus();
        fixture.componentInstance.alpha.set(true);
        await fixture.whenStable();
        expect(document.activeElement).toBe(swatches[1]);
        expect(swatches[1].getAttribute('aria-label')).toBe('#ff0000ff');
        expect(hex.value).toBe('#ff0000ff');
        part(root, 'palette').querySelectorAll('button')[2].click();
        await fixture.whenStable();
        expect(fixture.componentInstance.color()).toBe('#0044ff80');
        expect(new FormData(form).get('accent')).toBe('#0044ff80');
        fixture.componentInstance.color.set('#ABC');
        await fixture.whenStable();
        expect(hex.value).toBe('#aabbccff');
    });

    it('retains the first matching swatch when transparency changes the visible palette', async () => {
        const fixture = TestBed.createComponent(UiColorPickerComponent);
        fixture.componentRef.setInput('swatches', ['#0044ff80', '#0044ff40', '#f00', '#ff0000']);
        await fixture.whenStable();
        const palette = part(fixture.nativeElement, 'palette');
        const blue = part<HTMLButtonElement>(palette, 'swatch');
        expect(palette.querySelectorAll('button')).toHaveLength(2);
        expect(blue.getAttribute('aria-label')).toBe('#0044ff');
        blue.focus();

        fixture.componentRef.setInput('alpha', true);
        await fixture.whenStable();
        expect(document.activeElement).toBe(blue);
        expect(blue.getAttribute('aria-label')).toBe('#0044ff80');
        expect(palette.querySelectorAll('button')).toHaveLength(3);
        blue.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('#0044ff80');

        fixture.componentRef.setInput('swatches', ['#ff0000', '#0044FF80', '#0044ff40']);
        await fixture.whenStable();
        expect(palette.querySelectorAll('button')[1]).toBe(blue);
        blue.focus();
        fixture.componentRef.setInput('alpha', false);
        await fixture.whenStable();
        expect(palette.querySelectorAll('button')).toHaveLength(2);
        expect(document.activeElement).toBe(blue);
        expect(blue.getAttribute('aria-pressed')).toBe('true');
    });

    it('distinguishes drafts, Escape, Enter commits, and external changes', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const field = part<HTMLInputElement>(fixture.nativeElement, 'hex');
        typeValue(field, '#00');
        await fixture.whenStable();
        expect(host.color()).toBe('#12Abcd');
        const escape = new KeyboardEvent('keydown', {
            key: 'Escape',
            cancelable: true,
            bubbles: true,
        });
        field.dispatchEvent(escape);
        await fixture.whenStable();
        expect(escape.defaultPrevented).toBe(true);
        expect(field.value).toBe('#12abcd');
        typeValue(field, '#fe6');
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await fixture.whenStable();
        expect(host.color()).toBe('#ffee66');
        typeValue(field, 'wrong');
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await fixture.whenStable();
        expect(field.getAttribute('aria-invalid')).toBe('true');
        expect(host.color()).toBe('#ffee66');
        host.color.set('#abcdef');
        await fixture.whenStable();
        expect(field.value).toBe('#abcdef');
        expect(field.getAttribute('aria-invalid')).not.toBe('true');
        typeValue(field, '102030');
        field.dispatchEvent(new Event('blur'));
        await fixture.whenStable();
        expect(host.color()).toBe('#102030');
    });

    it('links the error message only after hex validation fails and removes it on correction', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const field = part<HTMLInputElement>(root, 'hex');
        typeValue(field, '#5');
        await fixture.whenStable();
        expect(root.querySelector('[role="status"]')).toBeNull();
        field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
        await fixture.whenStable();
        const message = root.querySelector('[role="status"]');
        expect(message?.textContent).toBeTruthy();
        expect(message?.id).toBeTruthy();
        expect(field.getAttribute('aria-describedby')).toBe(message?.id);
        typeValue(field, '#555');
        await fixture.whenStable();
        expect(field.hasAttribute('aria-describedby')).toBe(false);
        expect(root.querySelector('[role="status"]')).toBeNull();
    });
});

describe('Color channel controls', () => {
    it('retains hue for gray, adjusts brightness and saturation by keyboard, and mirrors horizontal controls in RTL', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        const host = fixture.componentInstance;
        host.color.set('#0000ff');
        await fixture.whenStable();
        const area = part(fixture.nativeElement, 'area');
        const hue = part<HTMLInputElement>(fixture.nativeElement, 'hue');
        expect(hue.value).toBe('240');
        expect(area.getAttribute('role')).toBe('slider');
        expect(area.tabIndex).toBe(0);
        host.color.set('#808080');
        await fixture.whenStable();
        expect(hue.value).toBe('240');
        typeValue(hue, '120');
        await fixture.whenStable();
        expect(hue.value).toBe('120');
        expect(host.color()).toBe('#808080');
        area.dispatchEvent(new KeyboardEvent('keydown', { key: 'End' }));
        await fixture.whenStable();
        expect(host.color()).toBe('#008000');
        area.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', shiftKey: true }));
        await fixture.whenStable();
        expect(host.color()).toBe('#006700');
        area.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true }));
        await fixture.whenStable();
        expect(area.getAttribute('aria-valuenow')).toBe('90');
        area.style.direction = 'rtl';
        area.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', shiftKey: true }));
        await fixture.whenStable();
        expect(area.getAttribute('aria-valuenow')).toBe('100');
        expect(area.getAttribute('aria-valuetext')).toMatch(/100%.*40%/);
    });

    it('drags the primary pointer to the boundary and stops on pointercancel', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        const host = fixture.componentInstance;
        host.color.set('#ff0000');
        await fixture.whenStable();
        const area = part(fixture.nativeElement, 'area');
        vi.spyOn(area, 'getBoundingClientRect').mockReturnValue(new DOMRect(10, 20, 200, 100));
        area.dispatchEvent(
            new PointerEvent('pointerdown', {
                pointerId: 4,
                pointerType: 'touch',
                isPrimary: true,
                clientX: 110,
                clientY: 20,
            }),
        );
        await fixture.whenStable();
        expect(host.color()).toBe('#ff8080');
        expect(document.activeElement).toBe(area);
        area.dispatchEvent(
            new PointerEvent('pointermove', { pointerId: 2, clientX: 300, clientY: 30 }),
        );
        await fixture.whenStable();
        expect(host.color()).toBe('#ff8080');
        area.dispatchEvent(
            new PointerEvent('pointermove', { pointerId: 4, clientX: 300, clientY: 70 }),
        );
        await fixture.whenStable();
        expect(host.color()).toBe('#800000');
        area.dispatchEvent(new PointerEvent('pointercancel', { pointerId: 4 }));
        area.dispatchEvent(
            new PointerEvent('pointermove', { pointerId: 4, clientX: 10, clientY: 20 }),
        );
        await fixture.whenStable();
        expect(host.color()).toBe('#800000');
        area.style.direction = 'rtl';
        area.dispatchEvent(
            new PointerEvent('pointerdown', {
                pointerId: 5,
                isPrimary: true,
                clientX: 210,
                clientY: 20,
            }),
        );
        await fixture.whenStable();
        expect(host.color()).toBe('#ffffff');
    });

    it('changes opacity without modifying RGB and blocks readonly or disabled input', async () => {
        const fixture = TestBed.createComponent(PickerHost);
        const host = fixture.componentInstance;
        host.alpha.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const alpha = part<HTMLInputElement>(root, 'alpha');
        const hue = part<HTMLInputElement>(root, 'hue');
        const area = part(root, 'area');
        typeValue(alpha, '50');
        await fixture.whenStable();
        expect(host.color()).toBe('#12abcd80');
        host.readOnly.set(true);
        await fixture.whenStable();
        expect(part<HTMLInputElement>(root, 'hex').readOnly).toBe(true);
        expect(area.getAttribute('aria-readonly')).toBe('true');
        typeValue(hue, '300');
        typeValue(alpha, '80');
        part<HTMLButtonElement>(root, 'swatch').click();
        area.dispatchEvent(new KeyboardEvent('keydown', { key: 'Home' }));
        await fixture.whenStable();
        expect(host.color()).toBe('#12abcd80');
        expect(alpha.value).toBe('50');
        expect(hue.value).not.toBe('300');
        host.disabled.set(true);
        await fixture.whenStable();
        expect(area.tabIndex).toBe(-1);
        expect(hue.disabled).toBe(true);
        const form = root.querySelector('form');
        if (!form) throw new Error('Missing form.');
        expect(new FormData(form).has('accent')).toBe(false);
    });
});

/**
 * Change representation without altering model bytes.
 *
 * @param root Panel with a format selector.
 * @param next Format to edit.
 */
function chooseFormat(root: HTMLElement, next: string): void {
    const menu = part<HTMLSelectElement>(root, 'format');
    menu.value = next;
    menu.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Find editable numeric channels in the selected format’s order.
 *
 * @param root Color picker wrapper.
 */
function channels(root: HTMLElement): HTMLInputElement[] {
    return Array.from(root.querySelectorAll('[data-slot="color-picker-channel"]'));
}

it('switches between HEX, RGB, and HSL without losing alpha or another field’s draft', async () => {
    const fixture = TestBed.createComponent(PickerHost);
    const host = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    host.alpha.set(true);
    host.color.set('#ff000080');
    await fixture.whenStable();
    chooseFormat(root, 'rgb');
    await fixture.whenStable();
    const [red, green, blue, alpha] = channels(root);
    expect([red.value, green.value, blue.value, alpha.value]).toEqual(['255', '0', '0', '50']);
    typeValue(green, '500');
    green.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(host.color()).toBe('#ffff0080');
    expect(green.value).toBe('255');
    typeValue(red, '0');
    red.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    await fixture.whenStable();
    expect(red.value).toBe('255');
    expect(host.color()).toBe('#ffff0080');
    chooseFormat(root, 'hsl');
    await fixture.whenStable();
    const [hue, saturation, lightness] = channels(root);
    expect([hue.value, saturation.value, lightness.value]).toEqual(['60', '100', '50']);
    typeValue(hue, '240');
    hue.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    await fixture.whenStable();
    expect(host.color()).toBe('#0000ff80');
    typeValue(lightness, '');
    lightness.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(lightness.value).toBe('50');
    expect(host.color()).toBe('#0000ff80');
    const opacity = channels(root)[3];
    typeValue(opacity, '0');
    opacity.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(host.color()).toBe('#0000ff00');
    chooseFormat(root, 'hex');
    await fixture.whenStable();
    expect(part<HTMLInputElement>(root, 'hex').value).toBe('#0000ff00');
});

it('discards channel drafts on external updates and checks unavailable fields after reset', async () => {
    const fixture = TestBed.createComponent(PickerHost);
    const host = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    chooseFormat(root, 'rgb');
    await fixture.whenStable();
    const first = channels(root)[0];
    typeValue(first, '43');
    await fixture.whenStable();
    host.color.set('#125500');
    await fixture.whenStable();
    expect(first.value).toBe('18');
    first.dispatchEvent(new Event('blur'));
    await fixture.whenStable();
    expect(host.color()).toBe('#125500');
    const form = root.querySelector('form');
    if (!form) throw new Error('Missing form.');
    form.reset();
    await fixture.whenStable();
    expect(part<HTMLSelectElement>(root, 'format').value).toBe('hex');
    expect(part<HTMLInputElement>(root, 'hex').value).toBe('#12abcd');
});

it('enables the eyedropper after render, preserves alpha, and cancels when disabled', async () => {
    let pending: AbortSignal | undefined;
    let deliver: ((sample: { sRGBHex: string }) => void) | undefined;
    const screen = new Promise<{ sRGBHex: string }>((resolve) => {
        deliver = resolve;
    });
    /**
     * Simulate screen sampling with a controlled response time.
     */
    class ScreenColor {
        /**
         * Record the cancellation signal and return the requested color without accessing the
         * screen.
         *
         * @param options Current request’s signal.
         */
        open(options: { signal: AbortSignal }): Promise<{ sRGBHex: string }> {
            pending = options.signal;
            return screen;
        }
    }
    vi.stubGlobal('EyeDropper', ScreenColor);
    try {
        const fixture = TestBed.createComponent(PickerHost);
        const host = fixture.componentInstance;
        host.alpha.set(true);
        host.color.set('#11223377');
        await fixture.whenStable();
        const tool = part<HTMLButtonElement>(fixture.nativeElement, 'eyedropper');
        tool.click();
        await fixture.whenStable();
        expect(tool.getAttribute('aria-busy')).toBe('true');
        host.readOnly.set(true);
        await fixture.whenStable();
        expect(pending?.aborted).toBe(true);
        if (!deliver) throw new Error('The eyedropper response is not ready.');
        deliver({ sRGBHex: '#887766' });
        await screen;
        await fixture.whenStable();
        expect(host.color()).toBe('#11223377');
        host.readOnly.set(false);
        await fixture.whenStable();
        tool.click();
        await screen;
        await fixture.whenStable();
        expect(host.color()).toBe('#88776677');
    } finally {
        vi.unstubAllGlobals();
    }
});
