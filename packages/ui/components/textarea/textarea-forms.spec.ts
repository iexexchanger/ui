import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import type { ComponentFixture } from '@angular/core/testing';
import { FormControl, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import { UiTextareaDirective } from '@ui/components/textarea';

/**
 * Exercise a Signal Forms model without a classic AbstractControl. Automatic height should follow
 * both model updates and native input.
 */
@Component({
    imports: [UiTextareaDirective, FormField],
    template: `<textarea uiTextarea autosize [formField]="fields.name"></textarea>`,
})
class SignalTextareaHostComponent {
    readonly model = signal({ name: 'Начальный текст' });
    readonly fields = form(this.model);
}

/**
 * Support programmatic writes and control replacement in a classic form. Suppress form events while
 * keeping standard CVA updates to the DOM.
 */
@Component({
    imports: [UiTextareaDirective, ReactiveFormsModule],
    template: `<textarea uiTextarea autosize [formControl]="control()"></textarea>`,
})
class ReactiveTextareaHostComponent {
    readonly control = signal(new FormControl('Начальный текст', { nonNullable: true }));
}

/**
 * Exercise a template-driven form with asynchronous NgModel updates. The directive should observe
 * the standard CVA without disturbing the form's value stream.
 */
@Component({
    imports: [UiTextareaDirective, FormsModule],
    template: `<form><textarea uiTextarea autosize name="text" [(ngModel)]="value"></textarea></form>`,
})
class NgModelTextareaHostComponent {
    readonly value = signal('Начальный текст');
}

/**
 * Let a native form reset the value without Angular Forms. Both the reset button and form.reset()
 * should restore height.
 */
@Component({
    imports: [UiTextareaDirective],
    template: `<form><textarea uiTextarea autosize>Начальный текст</textarea></form>`,
})
class NativeTextareaHostComponent {}

/**
 * Change the native form owner through the form attribute without recreating the textarea. Reset
 * must follow the resulting DOM association after each render.
 */
@Component({
    imports: [UiTextareaDirective],
    template: `
        <form id="textarea-first-form"></form>
        <form id="textarea-second-form"></form>
        <textarea uiTextarea autosize [attr.form]="formId()">Начальный текст</textarea>
    `,
})
class ExternalFormTextareaHostComponent {
    readonly formId = signal('textarea-first-form');
}

/**
 * Find the fixture's native field and give it deterministic geometry. Since jsdom has no layout,
 * use line count only to simulate the DOM measurement.
 *
 * @param fixture Mounted host with a single textarea.
 * @returns A field with 20 px of content height per line.
 */
function textareaWithMeasuredLines<T>(fixture: ComponentFixture<T>): HTMLTextAreaElement {
    const root: HTMLElement = fixture.nativeElement;
    const textarea = root.querySelector('textarea');
    if (!textarea) {
        throw new Error('Missing textarea.');
    }
    textarea.style.cssText = 'line-height:20px;padding:0;border:0;min-height:0;box-sizing:border-box';
    Object.defineProperty(textarea, 'scrollHeight', {
        configurable: true,
        get: () => textarea.value.split('\n').length * 20,
    });
    return textarea;
}

describe('Textarea forms compatibility and automatic height', () => {
    it('connects to Signal Forms and measures programmatic model updates', async () => {
        const fixture = TestBed.createComponent(SignalTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        expect(textarea.value).toBe('Начальный текст');
        fixture.componentInstance.model.set({ name: 'Первая\nВторая\nТретья' });
        await fixture.whenStable();
        expect(textarea.value).toBe('Первая\nВторая\nТретья');
        expect(textarea.style.height).toBe('60px');
        textarea.value = 'Пользовательский текст';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.model().name).toBe('Пользовательский текст');
        expect(textarea.style.height).toBe('20px');
    });

    it('measures a silent setValue without valueChanges or manual change detection', async () => {
        const fixture = TestBed.createComponent(ReactiveTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        const changes = vi.fn();
        const subscription = fixture.componentInstance.control().valueChanges.subscribe(changes);
        fixture.componentInstance.control().setValue('Первая\nВторая\nТретья', { emitEvent: false });
        await fixture.whenStable();
        expect(changes).not.toHaveBeenCalled();
        expect(textarea.value).toBe('Первая\nВторая\nТретья');
        expect(textarea.style.height).toBe('60px');
        fixture.componentInstance.control().setValue('Короткий текст', { emitEvent: false });
        await fixture.whenStable();
        expect(textarea.style.height).toBe('20px');
        subscription.unsubscribe();
    });

    it('measures programmatic NgModel updates, user input, and template-driven form reset', async () => {
        const fixture = TestBed.createComponent(NgModelTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        fixture.componentInstance.value.set('Первая\nВторая\nТретья');
        await fixture.whenStable();
        expect(textarea.value).toBe('Первая\nВторая\nТретья');
        expect(textarea.style.height).toBe('60px');

        textarea.value = 'Ручной ввод';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('Ручной ввод');
        expect(textarea.style.height).toBe('20px');

        textarea.form?.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBeNull();
        expect(textarea.value).toBe('');
        expect(textarea.style.height).toBe('20px');
    });

    it('handles FormControl replacement and skips measurements for writes to the previous control', async () => {
        const fixture = TestBed.createComponent(ReactiveTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        const previous = fixture.componentInstance.control();
        const current = new FormControl('Новая\nМодель', { nonNullable: true });
        fixture.componentInstance.control.set(current);
        await fixture.whenStable();
        expect(textarea.style.height).toBe('40px');
        const styles = vi.spyOn(window, 'getComputedStyle');
        previous.setValue('Прежняя\nМодель\nНе связана', { emitEvent: false });
        await fixture.whenStable();
        expect(textarea.value).toBe('Новая\nМодель');
        expect(styles).not.toHaveBeenCalled();
        current.setValue('Следующая\nНовая\nМодель', { emitEvent: false });
        await fixture.whenStable();
        expect(textarea.style.height).toBe('60px');
        styles.mockRestore();
    });

    it('restores height after native form.reset()', async () => {
        const fixture = TestBed.createComponent(NativeTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        textarea.value = 'Первая\nВторая\nТретья';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(textarea.style.height).toBe('60px');
        textarea.form?.reset();
        await fixture.whenStable();
        expect(textarea.value).toBe('Начальный текст');
        expect(textarea.style.height).toBe('20px');
    });

    it('preserves the value and height when reset is canceled', async () => {
        const fixture = TestBed.createComponent(NativeTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        textarea.value = 'Первая\nВторая\nТретья';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        const styles = vi.spyOn(window, 'getComputedStyle');
        textarea.form?.addEventListener('reset', (event) => event.preventDefault(), { once: true });
        textarea.form?.reset();
        await fixture.whenStable();
        expect(textarea.value).toBe('Первая\nВторая\nТретья');
        expect(textarea.style.height).toBe('60px');
        expect(styles).not.toHaveBeenCalled();
        styles.mockRestore();
    });

    it('waits for reset to finish before checking cancellation at the next callback boundary', async () => {
        const fixture = TestBed.createComponent(NativeTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        textarea.value = 'Первая\nВторая\nТретья';
        const styles = vi.spyOn(window, 'getComputedStyle');
        // The browser runs a microtask checkpoint between native callbacks. A later handler can
        // still cancel reset after that checkpoint.
        textarea.form?.addEventListener('reset', (event) => {
            queueMicrotask(() => event.preventDefault());
        }, { once: true });
        textarea.form?.dispatchEvent(new Event('reset', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(textarea.value).toBe('Первая\nВторая\nТретья');
        expect(styles).not.toHaveBeenCalled();
        styles.mockRestore();
    });

    it('moves the reset subscription when the form attribute changes', async () => {
        const fixture = TestBed.createComponent(ExternalFormTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        const previousForm = textarea.form;
        textarea.value = 'Первая\nВторая\nТретья';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        expect(textarea.style.height).toBe('60px');

        fixture.componentInstance.formId.set('textarea-second-form');
        await fixture.whenStable();
        const currentForm = textarea.form;
        expect(currentForm?.id).toBe('textarea-second-form');
        const styles = vi.spyOn(window, 'getComputedStyle');
        previousForm?.reset();
        await fixture.whenStable();
        expect(textarea.value).toBe('Первая\nВторая\nТретья');
        expect(styles).not.toHaveBeenCalled();

        currentForm?.reset();
        await fixture.whenStable();
        expect(textarea.value).toBe('Начальный текст');
        expect(textarea.style.height).toBe('20px');
        styles.mockRestore();
    });

    it('skips text updates and measurement on a synthetic reset without a native action', async () => {
        const fixture = TestBed.createComponent(NativeTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        textarea.value = 'Первая\nВторая\nТретья';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        await fixture.whenStable();
        const styles = vi.spyOn(window, 'getComputedStyle');
        textarea.form?.dispatchEvent(new Event('reset', { bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(textarea.value).toBe('Первая\nВторая\nТретья');
        expect(textarea.style.height).toBe('60px');
        expect(styles).not.toHaveBeenCalled();
        styles.mockRestore();
    });

    it('cancels a pending reset and releases the stability task on destroy', async () => {
        const fixture = TestBed.createComponent(NativeTextareaHostComponent);
        await fixture.whenStable();
        const textarea = textareaWithMeasuredLines(fixture);
        const styles = vi.spyOn(window, 'getComputedStyle');
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const timers = vi.spyOn(globalThis, 'setTimeout');
            const cancelTimer = vi.spyOn(globalThis, 'clearTimeout');
            textarea.form?.reset();
            expect(vi.getTimerCount()).toBe(1);
            const pendingReset = timers.mock.results[0];
            if (!pendingReset || pendingReset.type !== 'return') {
                throw new Error('Reset did not register a pending task.');
            }
            fixture.destroy();
            expect(cancelTimer).toHaveBeenCalledWith(pendingReset.value);
            // Completing PendingTasks may schedule a separate Angular stability check. Verify reset
            // cancellation by ID before flushing the remaining Angular tasks.
            await vi.runAllTimersAsync();
            expect(vi.getTimerCount()).toBe(0);
        } finally {
            vi.useRealTimers();
        }
        await fixture.whenStable();
        expect(styles).not.toHaveBeenCalled();
        styles.mockRestore();
    });

    it('renders Signal Forms on the server without browser measurements', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const fixture = TestBed.createComponent(SignalTextareaHostComponent);
        const styles = vi.spyOn(window, 'getComputedStyle');
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const textarea = root.querySelector('textarea');
        expect(textarea?.value).toBe('Начальный текст');
        expect(textarea?.classList.contains('border-input')).toBe(true);
        expect(textarea?.style.height).toBe('');
        expect(styles).not.toHaveBeenCalled();
        styles.mockRestore();
    });
});
