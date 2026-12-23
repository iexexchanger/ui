import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiConditionalSectionDirective,
    UiFormDraft,
    UiFormErrors,
    UiFormErrorSummaryComponent,
    UiFormRepeatComponent,
    UiRepeatRowDirective,
    UiFormControlDirective,
    UiFormFieldComponent,
    UiFormItemComponent,
    UiFormMessageComponent,
} from '@ui/components/form';

/**
 * Exercises a server message while the user composes text and a second request is pending.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        UiFormControlDirective,
        UiFormFieldComponent,
        UiFormItemComponent,
        UiFormMessageComponent,
    ],
    template: `
        <ui-form-field
            name="first"
            error="Change the name"
            (errorDismissed)="count.set(count() + 1)"
        >
            <ui-form-item>
                <input aria-label="First name" uiFormControl />
                <ui-form-message />
            </ui-form-item>
        </ui-form-field>
    `,
})
class CorrectionHost {
    readonly count = signal(0);
}

it('dismisses a server error once after composition commits, never for unfinished IME text', async () => {
    const fixture = TestBed.createComponent(CorrectionHost);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    const control = host.querySelector('input');
    if (!control) throw new Error('Missing input');
    control.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
    control.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.count()).toBe(0);
    expect(host.textContent).toContain('Change the name');
    control.value = '東京';
    control.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true, data: '東京' }));
    control.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await fixture.whenStable();
    expect(fixture.componentInstance.count()).toBe(1);
    expect(host.textContent).not.toContain('Change the name');
});

/**
 * Recreates a field on demand inside a collapsed native panel after server validation.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [
        UiFormErrorSummaryComponent,
        UiFormFieldComponent,
        UiFormItemComponent,
        UiFormControlDirective,
        UiFormMessageComponent,
    ],
    template: `
        <ui-form-error-summary
            heading="Please correct"
            [submitted]="messages.submitted()"
            [issues]="messages.issues()"
            (reveal)="visible.set(true)"
        />
        @if (visible()) {
            <details>
                <summary>Profile</summary>
                <ui-form-field
                    name="user.email"
                    [error]="messages.error('user.email')"
                    [errorRevision]="messages.revision()"
                    (errorDismissed)="messages.edit('user.email')"
                >
                    <ui-form-item>
                        <input uiFormControl type="email" id="target" aria-label="Email" />
                        <ui-form-message />
                    </ui-form-item>
                </ui-form-field>
            </details>
        }
    `,
})
class ErrorHost {
    readonly visible = signal(false);
    readonly messages = new UiFormErrors([{ path: 'user.email', id: 'target', label: 'Email' }]);
}

it('ignores expired submissions, focuses a lazy target and removes linked errors after correction', async () => {
    const fixture = TestBed.createComponent(ErrorHost);
    const { messages } = fixture.componentInstance;
    const first = messages.begin();
    const second = messages.begin();
    expect(messages.accept(first, [{ message: 'Stale' }])).toBe(false);
    expect(
        messages.accept(second, [
            { message: 'Check the form' },
            { path: 'user.email', message: 'Used address' },
        ]),
    ).toBe(true);
    await fixture.whenStable();
    const host: HTMLElement = fixture.nativeElement;
    expect(host.textContent).toContain('Check the form');
    host.querySelector('button')?.click();
    await fixture.whenStable();
    const field = host.querySelector('input');
    expect(host.querySelector('details')?.open).toBe(true);
    expect(document.activeElement).toBe(field);
    expect(field?.getAttribute('aria-describedby')).toContain(
        host.querySelector('ui-form-message')?.id,
    );
    field?.dispatchEvent(new InputEvent('input', { bubbles: true }));
    await fixture.whenStable();
    expect(messages.issues()).toEqual([]);
    expect(messages.accept(second, [{ message: 'Stale' }])).toBe(false);
    const third = messages.begin();
    messages.reset();
    expect(messages.accept(third, [{ message: 'After reset' }])).toBe(false);
});

it('restores approved unchanged fields only and discards expired, incompatible or corrupt drafts', () => {
    const key = 'form-demo:user1';
    const draft = new UiFormDraft(sessionStorage, key, ['user', 'note'], 1, 100);
    const values = { user: 'Name', note: 'Once', secret: 'Excluded' };
    draft.save(values, 20);
    expect(sessionStorage.getItem(key)).not.toContain('Excluded');
    const initial = { user: '', note: '' };
    const live = { ...initial, user: 'Already typing' };
    expect(draft.recover(initial, live, 30)).toEqual({
        values: { note: 'Once' },
        conflicts: ['user'],
    });
    expect(draft.recover(initial, initial, 120)).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
    draft.save(values, 140);
    expect(
        new UiFormDraft(sessionStorage, key, ['user', 'note'], 2, 100).recover(
            initial,
            initial,
            145,
        ),
    ).toBeNull();
    sessionStorage.setItem(key, '{');
    expect(draft.recover(initial, initial, 145)).toBeNull();
    draft.save(values);
    draft.discard();
    expect(sessionStorage.getItem(key)).toBeNull();
});

/**
 * Keeps visibility, required state and submission separate from user-owned values.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiConditionalSectionDirective],
    template: `
        <form>
            <fieldset
                [uiConditionalSection]="active()"
                #section="uiConditionalSection"
                [disableInactive]="disable()"
                [excludeInactive]="exclude()"
                clearInactive
                (clear)="clears.set(clears() + 1)"
            >
                <input [name]="section.nameFor('country')" [required]="section.requiredFor()" />
            </fieldset>
        </form>
    `,
})
class SectionHost {
    readonly active = signal(true);
    readonly disable = signal(false);
    readonly exclude = signal(true);
    readonly clears = signal(0);
}

it('separates hidden, disabled, cleared, required and excluded policies through native reset', async () => {
    const fixture = TestBed.createComponent(SectionHost);
    const host: HTMLElement = fixture.nativeElement;
    const state = fixture.componentInstance;
    await fixture.whenStable();
    const field = host.querySelector('input');
    if (!field || !field.form) throw new Error('Missing country');
    expect(field.form.checkValidity()).toBe(false);
    state.active.set(false);
    await fixture.whenStable();
    expect(field.form.checkValidity()).toBe(true);
    expect(new FormData(field.form).has('country')).toBe(false);
    expect(host.querySelector('fieldset')?.hidden).toBe(true);
    state.exclude.set(false);
    await fixture.whenStable();
    expect(new FormData(field.form).get('country')).toBe('');
    state.disable.set(true);
    field.form.reset();
    await fixture.whenStable();
    expect(new FormData(field.form).has('country')).toBe(false);
    expect(state.clears()).toBe(1);
});

/**
 * Uncontrolled inputs expose accidental recreation or row reuse during reorder.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiFormRepeatComponent, UiRepeatRowDirective],
    template: `
        <ui-form-repeat [(rows)]="rows" [create]="create" [labels]="labels">
            <ng-template [uiRepeatRow]="rows()" let-item let-key="key">
                <input [name]="key" [value]="item" />
            </ng-template>
        </ui-form-repeat>
    `,
})
class RepeatHost {
    readonly rows = signal<readonly { key: string; value: string }[]>([
        { key: 'one', value: 'One' },
        { key: 'two', value: 'Two' },
    ]);
    readonly labels = {
        item: 'Item',
        add: 'Add',
        up: 'Up',
        down: 'Down',
        remove: 'Remove',
        duplicate: 'Copy',
    };
    private index = 2;
    /**
     * Supplies a distinct identity for every new or duplicated row.
     */
    readonly create = (source = ''): { key: string; value: string } => ({
        key: String(++this.index),
        value: source,
    });
}

it('keeps focus, selection and values with the moved element, then duplicates and removes a row', async () => {
    const fixture = TestBed.createComponent(RepeatHost);
    const host: HTMLElement = fixture.nativeElement;
    await fixture.whenStable();
    const field = host.querySelector('input');
    if (!field) throw new Error('Missing row');
    field.focus();
    field.setSelectionRange(1, 3);
    host.querySelectorAll('button')[1].click();
    await fixture.whenStable();
    expect(host.querySelectorAll('input')[1]).toBe(field);
    expect(document.activeElement).toBe(field);
    expect(field.selectionStart).toBe(1);
    host.querySelectorAll('button')[2].click();
    await fixture.whenStable();
    expect(fixture.componentInstance.rows().map((row) => row.value)).toEqual(['Two', 'Two', 'One']);
    host.querySelectorAll('button')[3].click();
    await fixture.whenStable();
    expect(fixture.componentInstance.rows().map((row) => row.key)).toEqual(['3', 'one']);
});

/**
 * Simulates an asynchronous validator settling before or after the user leaves a field.
 */
@Component({
    changeDetection: ChangeDetectionStrategy.OnPush,
    imports: [UiFormFieldComponent, UiFormItemComponent, UiFormMessageComponent],
    template: `
        <ui-form-field
            [invalid]="true"
            [dirty]="true"
            [touched]="touched()"
            [pending]="pending()"
            [submitted]="submitted()"
            [validationTiming]="timing()"
        >
            <ui-form-item><ui-form-message>Invalid</ui-form-message></ui-form-item>
        </ui-form-field>
    `,
})
class TimingHost {
    readonly timing = signal<'change' | 'blur' | 'submit'>('blur');
    readonly touched = signal(false);
    readonly pending = signal(false);
    readonly submitted = signal(false);
}

it('applies change, blur and submit timing only after pending checks settle', async () => {
    const fixture = TestBed.createComponent(TimingHost);
    const host: HTMLElement = fixture.nativeElement;
    const state = fixture.componentInstance;
    await fixture.whenStable();
    const item = host.querySelector('ui-form-item');
    expect(item?.hasAttribute('data-invalid')).toBe(false);
    state.touched.set(true);
    await fixture.whenStable();
    expect(item?.hasAttribute('data-invalid')).toBe(true);
    state.timing.set('submit');
    await fixture.whenStable();
    expect(item?.hasAttribute('data-invalid')).toBe(false);
    state.submitted.set(true);
    state.pending.set(true);
    await fixture.whenStable();
    expect(item?.hasAttribute('data-invalid')).toBe(false);
    state.pending.set(false);
    await fixture.whenStable();
    expect(item?.hasAttribute('data-invalid')).toBe(true);
    state.submitted.set(false);
    state.touched.set(false);
    state.timing.set('change');
    await fixture.whenStable();
    expect(item?.hasAttribute('data-invalid')).toBe(true);
});

it('discards drafts that still contain fields removed from the approved list', () => {
    const key = 'form-demo:removed-field';
    const earlier = new UiFormDraft(sessionStorage, key, ['user', 'note'], 1, 100);
    earlier.save({ user: 'Old user', note: 'Previously allowed' }, 20);
    const current = new UiFormDraft(sessionStorage, key, ['user'], 1, 100);
    expect(current.recover({ user: '' }, { user: '' }, 30)).toBeNull();
    expect(sessionStorage.getItem(key)).toBeNull();
});
