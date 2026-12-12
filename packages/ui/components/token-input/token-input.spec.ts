import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, NG_VALUE_ACCESSOR, ReactiveFormsModule } from '@angular/forms';
import {
    FormField,
    disabled,
    form,
    readonly as formReadonly,
    required,
} from '@angular/forms/signals';
import { UiTokenInputComponent } from '@ui/components/token-input';

/**
 * Use a native form to check repeated field names and the accessible label of the composite field's
 * editor.
 */
@Component({
    imports: [UiTokenInputComponent],
    template: `
        <form dir="rtl">
            <label for="tags">Темы</label>
            <ui-token-input id="tags" name="tag" required [(value)]="tags" />
        </form>
    `,
})
class TokensHost {
    readonly tags = signal<string[]>(['Angular']);
}

/**
 * Find the visible editor rather than the hidden serialization inputs.
 *
 * @param root Root of the form or component under test.
 */
function editor(root: HTMLElement): HTMLInputElement {
    const input = root.querySelector<HTMLInputElement>('input[type="text"]');
    if (!input) throw new Error('Missing token editor.');
    return input;
}

/**
 * Simulate text editing after the browser has applied the change.
 *
 * @param field Field in the form under test.
 * @param value Draft text without committed values.
 */
function typeDraft(field: HTMLInputElement, value: string): void {
    field.value = value;
    field.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Dispatch a keyboard event to check the default action, including during IME composition.
 *
 * @param field Element receiving input.
 * @param key Native key name.
 * @param options Additional keyboard state.
 * @returns The dispatched event for checking browser action cancellation.
 */
function press(field: HTMLElement, key: string, options: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', {
        key,
        bubbles: true,
        cancelable: true,
        ...options,
    });
    field.dispatchEvent(event);
    return event;
}

it('commits on Enter, keeps the original array unchanged, and submits each token separately', async () => {
    const fixture = TestBed.createComponent(TokensHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const field = editor(root);
    const original = fixture.componentInstance.tags();
    typeDraft(field, '  Forms  ');
    const event = press(field, 'Enter');
    await fixture.whenStable();
    expect(fixture.componentInstance.tags()).toEqual(['Angular', 'Forms']);
    expect(original).toEqual(['Angular']);
    expect(event.defaultPrevented).toBe(true);
    expect(field.value).toBe('');
    expect(field.labels?.[0]?.textContent).toBe('Темы');
    expect(root.querySelectorAll('#tags')).toHaveLength(1);
    if (!field.form) throw new Error('Expected an editor inside a form.');
    expect(new FormData(field.form).getAll('tag')).toEqual(['Angular', 'Forms']);
    field.form.reset();
    await fixture.whenStable();
    expect(fixture.componentInstance.tags()).toEqual(['Angular']);
    expect(new FormData(field.form).getAll('tag')).toEqual(['Angular']);
});

it('respects IME composition, handles separators, and removes tokens only when the input is empty', async () => {
    const fixture = TestBed.createComponent(TokensHost);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    typeDraft(input, '東京');
    const ime = press(input, 'Enter', { isComposing: true });
    const edit = press(input, 'Backspace');
    await fixture.whenStable();
    expect(ime.defaultPrevented).toBe(false);
    expect(edit.defaultPrevented).toBe(false);
    expect(fixture.componentInstance.tags()).toEqual(['Angular']);
    press(input, ',');
    await fixture.whenStable();
    expect(fixture.componentInstance.tags()).toEqual(['Angular', '東京']);
    press(input, 'Backspace');
    await fixture.whenStable();
    expect(fixture.componentInstance.tags()).toEqual(['Angular']);
    const root: HTMLElement = fixture.nativeElement;
    const button = root.querySelector('button');
    if (!button) throw new Error('Expected a remove button on the token.');
    expect(button.getAttribute('aria-label')).toContain('Angular');
    button.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.tags()).toEqual([]);
    expect(input.ownerDocument.activeElement).toBe(input);
    expect(input.validity.valueMissing).toBe(true);
});

/**
 * Simulate pasting into the editor's current selection.
 *
 * @param field Field in the mounted fixture.
 * @param text Text from the clipboard.
 * @returns The event for checking that the duplicate native paste was prevented.
 */
function paste(field: HTMLInputElement, text: string): Event {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
        value: { getData: (type: string) => (type === 'text/plain' ? text : '') },
    });
    field.dispatchEvent(event);
    return event;
}

/**
 * Set separators and the limit through static HTML attributes to ensure consumers can use them
 * without template conversions.
 */
@Component({
    imports: [UiTokenInputComponent],
    template: `
        <ui-token-input separators=";" maxTokens="3" [(value)]="tags" />
        <ui-token-input allowDuplicates [(value)]="repeated" />
        <ui-token-input disabled name="locked" [(value)]="locked" />
        <ui-token-input readonly name="view" [(value)]="view" />
    `,
})
class TokenOptionsHost {
    readonly tags = signal<string[]>(['Angular']);
    readonly repeated = signal<string[]>(['One']);
    readonly locked = signal<string[]>(['Locked']);
    readonly view = signal<string[]>(['Read']);
}

it('replaces the selection, parses the paste in one operation, and keeps text beyond the limit', async () => {
    const fixture = TestBed.createComponent(TokenOptionsHost);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    typeDraft(input, 'FiXut');
    await fixture.whenStable();
    input.setSelectionRange(2, 3);
    const event = paste(input, 'rst; Angular\nSecond;O');
    await fixture.whenStable();
    expect(event.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.tags()).toEqual(['Angular', 'First', 'Second']);
    expect(input.value).toBe('Out');
    expect(press(input, 'Escape').defaultPrevented).toBe(true);
    await fixture.whenStable();
    expect(input.value).toBe('');
    expect(paste(input, 'One,Two').defaultPrevented).toBe(false);
});

it('rejects duplicates by default and accepts them with allowDuplicates', async () => {
    const fixture = TestBed.createComponent(TokenOptionsHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const [first, second] = root.querySelectorAll<HTMLInputElement>('input[type="text"]');
    typeDraft(first, 'Angular');
    press(first, 'Enter');
    typeDraft(second, 'One');
    press(second, 'Enter');
    await fixture.whenStable();
    expect(fixture.componentInstance.tags()).toEqual(['Angular']);
    expect(fixture.componentInstance.repeated()).toEqual(['One', 'One']);
    expect(first.value).toBe('');
    expect(root.querySelector('[role="status"]')?.textContent).toMatch(/уже/i);
});

it('submits readonly values and excludes disabled fields even on synthetic input', async () => {
    const fixture = TestBed.createComponent(TokenOptionsHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const [, , disabled, readonly] = root.querySelectorAll<HTMLInputElement>('input[type="text"]');
    expect(disabled.disabled).toBe(true);
    expect(readonly.readOnly).toBe(true);
    expect(root.querySelector<HTMLInputElement>('input[name="locked"]')?.disabled).toBe(true);
    expect(root.querySelector<HTMLInputElement>('input[name="view"]')?.disabled).toBe(false);
    press(disabled, 'Backspace');
    paste(readonly, 'A,B');
    await fixture.whenStable();
    expect(fixture.componentInstance.view()).toEqual(['Read']);
    expect(fixture.componentInstance.locked()).toEqual(['Locked']);
});

/**
 * Check label and hint associations, an external form owner, external reset, dynamic Signal Forms
 * constraints, and blur confirmation. In formField mode, set the name through form() because strict
 * Angular compilation forbids a name attribute beside formField.
 */
@Component({
    imports: [UiTokenInputComponent, FormField],
    template: `
        <form id="settings"></form>
        <span id="topics-label">Темы</span>
        <span id="topics-help">Разделяйте темы запятыми</span>
        <ui-token-input
            [formField]="fields.topics"
            form="settings"
            aria-labelledby="topics-label"
            aria-describedby="topics-help"
            addOnBlur
        />
        <button id="outside">Продолжить</button>
    `,
})
class SignalTokensHost {
    readonly data = signal({ topics: ['TypeScript'] });
    readonly locked = signal(false);
    readonly readOnly = signal(false);
    readonly fields = form(
        this.data,
        (path) => {
            required(path.topics);
            disabled(path.topics, () => this.locked());
            formReadonly(path.topics, () => this.readOnly());
        },
        { name: 'settings' },
    );
}

it('registers the list adapter for Angular Forms', async () => {
    const fixture = TestBed.createComponent(UiTokenInputComponent);
    await fixture.whenStable();
    const accessors = fixture.debugElement.injector.get(NG_VALUE_ACCESSOR, null);
    expect(accessors).toContain(fixture.componentInstance);
});

it('applies Signal Forms constraints to required validation, keyboard input, and submission', async () => {
    const fixture = TestBed.createComponent(SignalTokensHost);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    const host = fixture.componentInstance;
    if (!input.form) throw new Error('Expected an associated form.');
    host.readOnly.set(true);
    await fixture.whenStable();
    expect(input.readOnly).toBe(true);
    const backspace = press(input, 'Backspace');
    await fixture.whenStable();
    expect(backspace.defaultPrevented).toBe(false);
    expect(new FormData(input.form).getAll('settings.topics')).toEqual(['TypeScript']);
    host.readOnly.set(false);
    host.locked.set(true);
    await fixture.whenStable();
    expect(input.disabled).toBe(true);
    expect(new FormData(input.form).has('settings.topics')).toBe(false);
    host.locked.set(false);
    host.fields().reset({ topics: [] });
    await fixture.whenStable();
    expect(input.disabled).toBe(false);
    expect(input.required).toBe(true);
    expect(input.getAttribute('aria-required')).toBe('true');
    expect(input.validity.valueMissing).toBe(true);
    typeDraft(input, 'Восстановлено');
    press(input, 'Enter');
    await fixture.whenStable();
    expect(input.required).toBe(false);
    expect(input.validity.valid).toBe(true);
    expect(new FormData(input.form).getAll('settings.topics')).toEqual(['Восстановлено']);
});

it('links accessible descriptions and commits Signal Forms only after focus leaves the group', async () => {
    const fixture = TestBed.createComponent(SignalTokensHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = editor(root);
    expect(input.getAttribute('aria-labelledby')).toBe('topics-label');
    expect(input.getAttribute('aria-describedby')).toBe('topics-help');
    const state = fixture.componentInstance.fields.topics();
    input.focus();
    typeDraft(input, 'Forms');
    root.querySelector('button')?.focus();
    await fixture.whenStable();
    expect(state.touched()).toBe(false);
    expect(state.value()).toEqual(['TypeScript']);
    root.querySelector<HTMLButtonElement>('#outside')?.focus();
    await fixture.whenStable();
    expect(state.touched()).toBe(true);
    expect(state.value()).toEqual(['TypeScript', 'Forms']);
    const settings = root.querySelector('form');
    if (!settings) throw new Error('Expected an external form.');
    expect(new FormData(settings).getAll('settings.topics')).toEqual(['TypeScript', 'Forms']);
    fixture.componentInstance.data.set({ topics: ['Edited'] });
    await fixture.whenStable();
    settings.reset();
    await fixture.whenStable();
    expect(state.value()).toEqual(['Edited']);
    expect(new FormData(settings).getAll('settings.topics')).toEqual(['Edited']);
});

it('excludes uncommitted drafts from required values and FormData', async () => {
    const fixture = TestBed.createComponent(TokensHost);
    fixture.componentInstance.tags.set([]);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    typeDraft(input, 'Draft');
    await fixture.whenStable();
    expect(input.validity.customError).toBe(true);
    if (!input.form) throw new Error('Expected a confirmation form.');
    expect(new FormData(input.form).has('tag')).toBe(false);
    press(input, 'Enter');
    await fixture.whenStable();
    expect(input.validity.valid).toBe(true);
    expect(new FormData(input.form).get('tag')).toBe('Draft');
});

/**
 * Compare form writes and user edits with updateOn blur.
 */
@Component({
    imports: [UiTokenInputComponent, ReactiveFormsModule],
    template: `
        <form>
            <ui-token-input aria-label="Теги" name="tag" [formControl]="control" />
        </form>
    `,
})
class ReactiveTokensHost {
    readonly control = new FormControl(['Initial'], { nonNullable: true, updateOn: 'blur' });
}

it('commits the array on blur, clears the draft on reset, and preserves FormControl ownership', async () => {
    const fixture = TestBed.createComponent(ReactiveTokensHost);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    const control = fixture.componentInstance.control;
    input.focus();
    typeDraft(input, 'Added');
    press(input, 'Enter');
    await fixture.whenStable();
    expect(control.value).toEqual(['Initial']);
    expect(control.untouched).toBe(true);
    input.blur();
    await fixture.whenStable();
    expect(control.value).toEqual(['Initial', 'Added']);
    expect(control.touched).toBe(true);
    control.setValue(['External']);
    await fixture.whenStable();
    if (!input.form) throw new Error('Expected a form containing the editor.');
    input.form.reset();
    await fixture.whenStable();
    expect(new FormData(input.form).getAll('tag')).toEqual(['External']);
    typeDraft(input, 'Unsaved');
    await fixture.whenStable();
    control.reset();
    await fixture.whenStable();
    expect(input.value).toBe('');
    expect(new FormData(input.form).getAll('tag')).toEqual(['Initial']);
    control.disable();
    await fixture.whenStable();
    expect(new FormData(input.form).has('tag')).toBe(false);
});

it('commits an onscreen keyboard separator without keydown and keeps unfinished composition intact', async () => {
    const fixture = TestBed.createComponent(TokensHost);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    input.value = '文,';
    input.dispatchEvent(new InputEvent('input', { bubbles: true, data: ',', isComposing: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.tags()).toEqual(['Angular']);
    input.value = '文,';
    input.dispatchEvent(
        new InputEvent('input', { bubbles: true, data: ',', inputType: 'insertText' }),
    );
    await fixture.whenStable();
    expect(fixture.componentInstance.tags()).toEqual(['Angular', '文']);
    expect(input.value).toBe('');
});

it('discards an unrendered draft on synchronous FormControl reset', async () => {
    const fixture = TestBed.createComponent(ReactiveTokensHost);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    typeDraft(input, 'Unsaved');
    fixture.componentInstance.control.reset();
    await fixture.whenStable();
    expect(input.value).toBe('');
});

it('discards the previous draft when the parent replaces the array through the value binding', async () => {
    const fixture = TestBed.createComponent(TokensHost);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    typeDraft(input, 'Несохранённая метка');
    await fixture.whenStable();
    fixture.componentInstance.tags.set(['Новая запись']);
    await fixture.whenStable();
    expect(input.value).toBe('');
    const enter = press(input, 'Enter');
    await fixture.whenStable();
    expect(enter.defaultPrevented).toBe(false);
    expect(fixture.componentInstance.tags()).toEqual(['Новая запись']);
});

it('keeps an old draft out of the new record on blur after Signal Forms data replacement', async () => {
    const fixture = TestBed.createComponent(SignalTokensHost);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    input.focus();
    typeDraft(input, 'Предыдущая запись');
    await fixture.whenStable();
    fixture.componentInstance.data.set({ topics: ['Новая запись'] });
    await fixture.whenStable();
    input.blur();
    await fixture.whenStable();
    expect(fixture.componentInstance.data().topics).toEqual(['Новая запись']);
    expect(fixture.componentInstance.fields.topics().dirty()).toBe(false);
});

it('preserves entries beyond the limit on repeated confirmation without text separators', async () => {
    const fixture = TestBed.createComponent(UiTokenInputComponent);
    fixture.componentRef.setInput('maxTokens', 1);
    fixture.componentRef.setInput('separators', '');
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    paste(input, 'Первая\r\nС пробелом\nТретья');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toEqual(['Первая']);
    expect(input.value).toContain('С пробелом');
    fixture.componentRef.setInput('maxTokens', 3);
    await fixture.whenStable();
    press(input, 'Enter');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toEqual(['Первая', 'С пробелом', 'Третья']);
    expect(input.value).toBe('');
});

it('keeps old separators out of the data after settings change and respects edits to leftover text', async () => {
    const fixture = TestBed.createComponent(UiTokenInputComponent);
    fixture.componentRef.setInput('maxTokens', 1);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    paste(input, 'Раз,Два;плюс,Три,Четыре');
    await fixture.whenStable();
    fixture.componentRef.setInput('maxTokens', 2);
    fixture.componentRef.setInput('separators', ';');
    await fixture.whenStable();
    press(input, 'Enter');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toEqual(['Раз', 'Два;плюс']);
    typeDraft(input, 'Исправлено;Ещё');
    fixture.componentRef.setInput('maxTokens', 4);
    await fixture.whenStable();
    press(input, 'Enter');
    await fixture.whenStable();
    expect(fixture.componentInstance.value()).toEqual(['Раз', 'Два;плюс', 'Исправлено', 'Ещё']);
});

it('rejects an uncommitted draft in a required form while the input event is still bubbling', async () => {
    const fixture = TestBed.createComponent(TokensHost);
    fixture.componentInstance.tags.set([]);
    await fixture.whenStable();
    const input = editor(fixture.nativeElement);
    const form = input.form;
    if (!form) throw new Error('Expected a native form.');
    const validate = vi.fn(() => form.checkValidity());
    form.addEventListener('input', validate, { once: true });
    try {
        typeDraft(input, 'Ещё не подтверждено');
        await fixture.whenStable();
        expect(validate).toHaveReturnedWith(false);
    } finally {
        form.removeEventListener('input', validate);
    }
    expect(new FormData(form).has('tag')).toBe(false);
    press(input, 'Escape');
    await fixture.whenStable();
    expect(input.validity.customError).toBe(false);
    expect(input.validity.valueMissing).toBe(true);
});

/**
 * Change the mounted editor's name and form owner. Disabling the fieldset should affect both hidden
 * fields and editing commands.
 */
@Component({
    imports: [UiTokenInputComponent],
    template: `
        <form id="active"></form>
        <form id="archive"></form>
        <fieldset [disabled]="locked()">
            <ui-token-input [(value)]="tags" [form]="owner()" [name]="name()" />
        </fieldset>
    `,
})
class ExternalTokensHost {
    readonly tags = signal(['Начало']);
    readonly owner = signal('active');
    readonly name = signal('tag');
    readonly locked = signal(false);
}

it('moves all values between forms and respects reset cancellation and disabled fieldsets', async () => {
    const fixture = TestBed.createComponent(ExternalTokensHost);
    await fixture.whenStable();
    const root: HTMLElement = fixture.nativeElement;
    const input = editor(root);
    const [first, second] = root.querySelectorAll('form');
    expect(new FormData(first).getAll('tag')).toEqual(['Начало']);
    const host = fixture.componentInstance;
    host.owner.set('archive');
    host.name.set('topics');
    await fixture.whenStable();
    expect(input.form).toBe(second);
    expect(new FormData(first).has('tag')).toBe(false);
    paste(input, 'Тема,Раздел');
    await fixture.whenStable();
    expect(new FormData(second).getAll('topics')).toEqual(['Начало', 'Тема', 'Раздел']);
    host.locked.set(true);
    await fixture.whenStable();
    press(input, 'Backspace');
    paste(input, 'Недоступно,Недоступно');
    await fixture.whenStable();
    expect(new FormData(second).has('topics')).toBe(false);
    host.locked.set(false);
    await fixture.whenStable();
    typeDraft(input, 'Новый текст');
    await fixture.whenStable();
    first.reset();
    await fixture.whenStable();
    expect(input.value).toBe('Новый текст');
    /**
     * Cancel only the first reset in the second form. The next reset should restore the original
     * tokens without intervention from the test listener.
     *
     * @param event Native reset event from the owning form.
     */
    const cancelReset = (event: Event): void => event.preventDefault();
    second.addEventListener('reset', cancelReset, { once: true });
    try {
        second.reset();
        await fixture.whenStable();
        expect(input.value).toBe('Новый текст');
        expect(new FormData(second).getAll('topics')).toEqual(['Начало', 'Тема', 'Раздел']);
    } finally {
        second.removeEventListener('reset', cancelReset);
    }
    second.reset();
    await fixture.whenStable();
    expect(host.tags()).toEqual(['Начало']);
    expect(new FormData(second).getAll('topics')).toEqual(['Начало']);
    expect(input.value).toBe('');
});
