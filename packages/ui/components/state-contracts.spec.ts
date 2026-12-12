import { TestBed } from '@angular/core/testing';
import { UiSelectComponent } from '@ui/components/select';
import { UiToggleComponent } from '@ui/components/toggle';
import { UiToggleGroupComponent } from '@ui/components/toggle-group';
import { UiFormFieldComponent } from '@ui/components/form';
import { UiAlertDialogComponent } from '@ui/components/alert-dialog';

/** Exercise public inputs without modifying Angular Signals internals. */
describe('Initial component values', () => {
    it('respects explicit false over defaultOpen in AlertDialog', async () => {
        const fixture = TestBed.createComponent(UiAlertDialogComponent);
        fixture.componentRef.setInput('defaultOpen', true);
        fixture.componentRef.setInput('open', false);
        await fixture.whenStable();
        expect(fixture.componentInstance.isOpen()).toBe(false);
    });

    it('keeps an explicit Select value', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        fixture.componentRef.setInput('value', 'usd');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('usd');
    });

    it('keeps an explicit Toggle pressed state', async () => {
        const fixture = TestBed.createComponent(UiToggleComponent);
        fixture.componentRef.setInput('pressed', true);
        await fixture.whenStable();
        expect(fixture.componentInstance.pressed()).toBe(true);
    });

    it('keeps an explicit ToggleGroup value', async () => {
        const fixture = TestBed.createComponent(UiToggleGroupComponent);
        fixture.componentRef.setInput('value', 'usd');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('usd');
    });

    it('respects explicit null over defaultValue in Select', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        fixture.componentRef.setInput('defaultValue', 'usd');
        fixture.componentRef.setInput('value', null);
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBeNull();
    });

    it('respects explicit false over defaultPressed in Toggle', async () => {
        const fixture = TestBed.createComponent(UiToggleComponent);
        fixture.componentRef.setInput('defaultPressed', true);
        fixture.componentRef.setInput('pressed', false);
        await fixture.whenStable();
        expect(fixture.componentInstance.pressed()).toBe(false);
    });

    it('applies Select defaultValue once when value is unbound', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        fixture.componentRef.setInput('defaultValue', 'usd');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('usd');

        fixture.componentRef.setInput('defaultValue', 'eur');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('usd');
    });

    it('prioritizes CVA writes and subsequent resets over the default value', async () => {
        const fixture = TestBed.createComponent(UiSelectComponent);
        fixture.componentRef.setInput('defaultValue', 'usd');
        fixture.componentInstance.writeValue('eur');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('eur');

        fixture.componentInstance.writeValue(null);
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBeNull();
    });
});

describe('Repeated server validation', () => {
    it('shows the same error text again after an external reset', async () => {
        const fixture = TestBed.createComponent(UiFormFieldComponent);
        fixture.componentRef.setInput('error', 'Ошибка сервера');
        fixture.componentRef.setInput('invalid', true);
        await fixture.whenStable();

        const root: HTMLElement = fixture.nativeElement;
        root.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.getErrorOverride()).toBeNull();

        fixture.componentRef.setInput('error', null);
        await fixture.whenStable();
        fixture.componentRef.setInput('error', 'Ошибка сервера');
        await fixture.whenStable();
        expect(fixture.componentInstance.getErrorOverride()).toBe('Ошибка сервера');
        expect(fixture.componentInstance.getInvalidOverride()).toBe(true);
    });

    it('reveals a dismissed message on a new revision even when the text is unchanged', async () => {
        const fixture = TestBed.createComponent(UiFormFieldComponent);
        fixture.componentRef.setInput('error', 'Та же ошибка');
        await fixture.whenStable();

        const root: HTMLElement = fixture.nativeElement;
        root.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.getErrorOverride()).toBeNull();

        fixture.componentRef.setInput('errorRevision', 1);
        await fixture.whenStable();
        expect(fixture.componentInstance.getErrorOverride()).toBe('Та же ошибка');
    });
});
