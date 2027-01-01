import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import {By} from '@angular/platform-browser';

import { UiRatingComponent } from '@ui/components/rating';
import {
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
    UiFormMessageComponent,
} from '@ui/components/form';

/** Exercise CVA, focus, and FormData together in a native form. */
@Component({
    imports: [UiRatingComponent, ReactiveFormsModule],
    template: `
        <form>
            <ui-rating name="rating" [formControl]="control" [readonly]="readonly()" [allowClear]="allowClear()" />
            <button type="button">После оценки</button>
        </form>
    `,
})
class RatingHost {
    readonly control = new FormControl(1, { nonNullable: true, updateOn: 'blur' });
    readonly readonly = signal(false);
    readonly allowClear = signal(false);
}

@Component({
    imports: [
        UiRatingComponent,
        ReactiveFormsModule,
        UiFormControlDirective,
        UiFormDescriptionComponent,
        UiFormFieldComponent,
        UiFormItemComponent,
        UiFormLabelDirective,
        UiFormMessageComponent,
    ],
    template: `
        <ui-form-field [required]="required()" [disabled]="disabled()">
            <ui-form-item>
                <label uiFormLabel>Качество обслуживания</label>
                <ui-rating uiFormControl [id]="controlId()" [formControl]="control" />
                <ui-form-description [id]="descriptionId()">Выберите оценку</ui-form-description>
                <ui-form-message [id]="messageId()" />
            </ui-form-item>
        </ui-form-field>
    `,
})
class RatingFormHost {
    readonly control = new FormControl(3, {nonNullable: true, validators: Validators.min(4)});
    readonly controlId = signal('service-rating');
    readonly descriptionId = signal('rating-help');
    readonly messageId = signal('rating-error');
    readonly required = signal(false);
    readonly disabled = signal(false);
}

@Component({
    imports: [UiRatingComponent],
    template: `<fieldset disabled><ui-rating [(value)]="value" /></fieldset>`,
})
class DisabledFieldsetRatingHost {
    readonly value = signal(3);
}

@Component({
    imports: [UiRatingComponent, ReactiveFormsModule],
    template: `<form [formGroup]="form">
        <ui-rating name="rating" formControlName="rating" />
        <button type="button">После оценки</button>
    </form>`,
})
class ResetRatingFormHost {
    readonly form = new FormGroup({
        rating: new FormControl(3, {nonNullable: true, updateOn: 'blur'}),
    });
}

@Component({
    imports: [UiRatingComponent],
    template: `<form><ui-rating name="rating" [(value)]="value" /></form>`,
})
class StandaloneResetRatingHost {
    readonly value = signal(2);
}

function radio(host: HTMLElement, value: number): HTMLInputElement {
    const input = host.querySelector<HTMLInputElement>(`input[type="radio"][value="${value}"]`);
    if (!input) throw new Error(`Missing rating star for value ${value}.`);
    return input;
}

function outside(host: HTMLElement): HTMLButtonElement {
    const button = host.querySelector<HTMLButtonElement>('button');
    if (!button) throw new Error('Missing external button.');
    return button;
}

describe('Rating Angular Forms and readonly behavior', () => {
    it('updates the value whenever focus leaves the group while allowing navigation between stars', async () => {
        const fixture = TestBed.createComponent(RatingHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const control = fixture.componentInstance.control;
        radio(host, 1).focus();
        radio(host, 2).focus();
        radio(host, 2).click();
        await fixture.whenStable();
        expect(control.value).toBe(1);
        expect(control.touched).toBe(false);
        radio(host, 3).focus();
        radio(host, 3).click();
        await fixture.whenStable();
        expect(control.value).toBe(1);
        outside(host).focus();
        await fixture.whenStable();
        expect(control.value).toBe(3);
        expect(control.touched).toBe(true);

        radio(host, 4).focus();
        radio(host, 4).click();
        await fixture.whenStable();
        expect(control.value).toBe(3);
        outside(host).focus();
        await fixture.whenStable();
        expect(control.value).toBe(4);
    });

    it('marks the form as touched again after reset', async () => {
        const fixture = TestBed.createComponent(RatingHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const control = fixture.componentInstance.control;
        radio(host, 1).focus();
        outside(host).focus();
        await fixture.whenStable();
        expect(control.touched).toBe(true);
        control.reset();
        await fixture.whenStable();
        expect(control.touched).toBe(false);
        radio(host, 1).focus();
        outside(host).focus();
        await fixture.whenStable();
        expect(control.touched).toBe(true);
    });

    it('preserves focus and submission in readonly mode while blocking clicks, keys, and late change events', async () => {
        const fixture = TestBed.createComponent(RatingHost);
        fixture.componentInstance.readonly.set(true);
        fixture.componentInstance.control.setValue(3);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const selected = radio(host, 3);
        const next = radio(host, 4);
        selected.focus();
        expect(document.activeElement).toBe(selected);
        expect(selected.disabled).toBe(false);
        // Readonly applies to the entire group because the radio role does not support
        // aria-readonly.
        expect(host.querySelector('[role="radiogroup"]')?.getAttribute('aria-readonly')).toBe('true');
        expect(selected.hasAttribute('aria-readonly')).toBe(false);
        const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true });
        selected.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(true);
        next.click();
        next.checked = true;
        next.dispatchEvent(new Event('change', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(3);
        expect(selected.checked).toBe(true);
        expect(next.checked).toBe(false);
        const form = host.querySelector('form');
        if (!form) throw new Error('Missing form.');
        expect(new FormData(form).get('rating')).toBe('3');
    });

    it('excludes disabled ratings from form submission', async () => {
        const fixture = TestBed.createComponent(RatingHost);
        fixture.componentInstance.control.disable();
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const form = host.querySelector('form');
        if (!form) throw new Error('Missing form.');
        expect(radio(host, 1).disabled).toBe(true);
        expect(new FormData(form).has('rating')).toBe(false);
    });

    it('clears a focused star on Space only when allowed and updates the form on blur', async () => {
        const fixture = TestBed.createComponent(RatingHost);
        await fixture.whenStable();
        const host: unknown = fixture.nativeElement;
        if (!(host instanceof HTMLElement)) throw new Error('Expected a rating host.');
        const selected = radio(host, 1);
        selected.focus();
        const key = { key: ' ', bubbles: true, cancelable: true };
        expect(selected.dispatchEvent(new KeyboardEvent('keydown', key))).toBe(true);
        fixture.componentInstance.allowClear.set(true);
        await fixture.whenStable();
        const canceled = new KeyboardEvent('keydown', key);
        canceled.preventDefault();
        selected.dispatchEvent(canceled);
        selected.dispatchEvent(new KeyboardEvent('keydown', { ...key, repeat: true }));
        selected.dispatchEvent(new KeyboardEvent('keydown', { ...key, isComposing: true }));
        await fixture.whenStable();
        expect(selected.checked).toBe(true);
        expect(selected.dispatchEvent(new KeyboardEvent('keydown', key))).toBe(false);
        await fixture.whenStable();
        expect(document.activeElement).toBe(selected);
        expect(selected.checked).toBe(false);
        expect(fixture.componentInstance.control.value).toBe(1);
        outside(host).focus();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(0);
    });

    it('keeps allowClear updates pending until blur', async () => {
        const fixture = TestBed.createComponent(RatingHost);
        fixture.componentInstance.allowClear.set(true);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        radio(host, 1).focus();
        radio(host, 1).click();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(1);
        expect(radio(host, 1).checked).toBe(false);
        expect(new FormData(host.querySelector('form')!).has('rating')).toBe(false);
        outside(host).focus();
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe(0);
    });

    it('rejects a late change from a disabled fieldset and restores checked state', async () => {
        const fixture = TestBed.createComponent(DisabledFieldsetRatingHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const next = radio(host, 4);
        expect(next.matches(':disabled')).toBe(true);

        next.checked = true;
        next.dispatchEvent(new Event('change', {bubbles: true}));
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe(3);
        expect(radio(host, 3).checked).toBe(true);
        expect(next.checked).toBe(false);
    });
});

describe('Rating integration with FormItem', () => {
    it('passes the description and visible error to every star, including the selected one', async () => {
        const fixture = TestBed.createComponent(RatingFormHost);
        fixture.componentInstance.control.markAsTouched();
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const inputs = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="radio"]'));

        expect(inputs).toHaveLength(5);
        expect(radio(host, 3).checked).toBe(true);
        for (const input of inputs) {
            expect(input.getAttribute('aria-describedby')).toBe('rating-help rating-error');
            expect(input.getAttribute('aria-invalid')).toBe('true');
        }
        expect(host.querySelector('[role="radiogroup"]')?.getAttribute('aria-describedby'))
            .toBe('rating-help rating-error');

        fixture.componentInstance.control.setValue(5);
        await fixture.whenStable();
        for (const input of inputs) {
            expect(input.getAttribute('aria-describedby')).toBe('rating-help');
            expect(input.getAttribute('aria-invalid')).toBeNull();
        }
    });

    it('updates the label and shared ARIA references after ID changes without recreating stars', async () => {
        const fixture = TestBed.createComponent(RatingFormHost);
        fixture.componentInstance.control.markAsTouched();
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const first = radio(host, 1);
        expect(first.id).toBe('service-rating');
        expect(host.querySelector('label[uiFormLabel]')?.getAttribute('for')).toBe(first.id);

        fixture.componentInstance.controlId.set('service-rating-next');
        fixture.componentInstance.descriptionId.set('rating-help-next');
        fixture.componentInstance.messageId.set('rating-error-next');
        await fixture.whenStable();

        expect(radio(host, 1)).toBe(first);
        expect(first.id).toBe('service-rating-next');
        expect(host.querySelector('label[uiFormLabel]')?.getAttribute('for')).toBe(first.id);
        for (const input of host.querySelectorAll<HTMLInputElement>('input[type="radio"]')) {
            expect(input.getAttribute('aria-describedby')).toBe('rating-help-next rating-error-next');
        }
        expect(new Set(Array.from(host.querySelectorAll('[id]'), (element) => element.id)).size)
            .toBe(host.querySelectorAll('[id]').length);
    });

    it('applies the adapter\'s required and disabled states to all native radio inputs', async () => {
        const fixture = TestBed.createComponent(RatingFormHost);
        fixture.componentInstance.required.set(true);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const inputs = Array.from(host.querySelectorAll<HTMLInputElement>('input[type="radio"]'));

        for (const input of inputs) {
            expect(input.required).toBe(true);
            expect(input.disabled).toBe(true);
        }
        expect(host.querySelector('[role="radiogroup"]')?.getAttribute('aria-required')).toBe('true');
        expect(host.querySelector('[role="radiogroup"]')?.getAttribute('aria-disabled')).toBe('true');

        fixture.componentInstance.required.set(false);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        for (const input of inputs) {
            expect(input.required).toBe(false);
            expect(input.disabled).toBe(false);
        }
    });
});

describe('Rating native form reset', () => {
    it('preserves checked state and FormData on repeated reset with an unchanged Angular model', async () => {
        const fixture = TestBed.createComponent(ResetRatingFormHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const form = host.querySelector('form')!;
        const control = fixture.componentInstance.form.controls.rating;

        for (let attempt = 0; attempt < 2; attempt++) {
            form.reset();
            await fixture.whenStable();
            expect(control.value).toBe(3);
            expect(control.pristine).toBe(true);
            expect(control.untouched).toBe(true);
            expect(radio(host, 3).checked).toBe(true);
            expect(new FormData(form).get('rating')).toBe('3');
        }
    });

    it('clears a pending blur update and allows editing after reset', async () => {
        const fixture = TestBed.createComponent(ResetRatingFormHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const form = host.querySelector('form')!;
        const control = fixture.componentInstance.form.controls.rating;
        radio(host, 4).focus();
        radio(host, 4).click();
        await fixture.whenStable();
        expect(control.value).toBe(3);
        expect(radio(host, 4).checked).toBe(true);

        form.reset();
        await fixture.whenStable();
        expect(control.value).toBe(3);
        expect(radio(host, 3).checked).toBe(true);
        expect(radio(host, 4).checked).toBe(false);

        radio(host, 5).focus();
        radio(host, 5).click();
        outside(host).focus();
        await fixture.whenStable();
        expect(control.value).toBe(5);
        expect(control.touched).toBe(true);
    });

    it('restores a standalone field\'s initial selection and respects reset cancellation', async () => {
        const fixture = TestBed.createComponent(StandaloneResetRatingHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const form = host.querySelector('form')!;
        radio(host, 4).click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(4);

        form.addEventListener('reset', (event) => event.preventDefault(), {once: true});
        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(4);
        expect(new FormData(form).get('rating')).toBe('4');

        form.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe(2);
        expect(radio(host, 2).checked).toBe(true);
        expect(new FormData(form).get('rating')).toBe('2');
    });

    it('removes the reset listener and blocks pending microtask updates to the model after teardown', async () => {
        const fixture = TestBed.createComponent(StandaloneResetRatingHost);
        await fixture.whenStable();
        const host = fixture.nativeElement as HTMLElement;
        const form = host.querySelector('form')!;
        const rating = fixture.debugElement.query(By.directive(UiRatingComponent)).componentInstance as UiRatingComponent;
        radio(host, 4).click();
        await fixture.whenStable();
        expect(rating.value()).toBe(4);

        const removeListener = vi.spyOn(form, 'removeEventListener');
        form.reset();
        fixture.destroy();
        await Promise.resolve();

        expect(removeListener.mock.calls.some(([event]) => event === 'reset')).toBe(true);
        expect(rating.value()).toBe(4);
        removeListener.mockRestore();
    });
});
