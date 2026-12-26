import {deferred} from '../../../../tests/helpers/deferred';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiDynamicFormComponent,
    parseUiFields,
    type UiDynamicField,
    type UiDynamicValue,
} from '@ui/components/dynamic-form';
import { provideUi } from '@ui/components/drawer';
import { uiCanDeactivate } from '@ui/core/behavior';
import { buildUiForm } from './form-state';

const fields: readonly UiDynamicField[] = [
    { type: 'text', name: 'title', label: 'Title', required: true },
    {
        type: 'group',
        name: 'details',
        label: 'Details',
        fields: [{ type: 'decimal', name: 'weight', label: 'Weight', scale: 2 }],
    },
    {
        type: 'select',
        name: 'mode',
        label: 'Kind',
        options: [
            { value: 'private', label: 'Private' },
            { value: 'team', label: 'Team' },
        ],
    },
    { type: 'text', name: 'team', label: 'Team', when: { field: 'mode', equals: 'team' } },
];

/**
 * Exercise the same group both as a standalone form section and an Angular control.
 */
@Component({
    imports: [ReactiveFormsModule, UiDynamicFormComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form novalidate>
            @if (native()) {
                <ui-dynamic-form
                    [fields]="fields"
                    [(value)]="value"
                    (submitted)="submitted($event)"
                />
            } @else {
                <ui-dynamic-form [fields]="fields" [formControl]="control" />
            }
        </form>
    `,
})
class FormHost {
    readonly fields = fields;
    readonly native = signal(true);
    readonly value = signal<UiDynamicValue>({
        title: 'Initial',
        details: { weight: '001.20' },
        mode: 'private',
        team: 'Draft',
        extra: 'secret',
    });
    readonly control = new FormControl(this.value(), { nonNullable: true });
    readonly submitted = vi.fn();
}

/**
 * Enter a value through the browser event used by the editor.
 */
function enter(root: HTMLElement, name: string, value: string): void {
    const input = root.querySelector<HTMLInputElement>('input[name="' + name + '"]');
    if (!input) throw new Error('Missing field ' + name);
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

describe('Schema forms', () => {
    afterEach(() => TestBed.resetTestingModule());

    it.each(
        [
            [{ type: 'text', name: '__proto__', label: 'X' }],
            [{ type: 'text', name: 'constructor', label: 'X' }],
            [{ type: 'text', name: 'a.b', label: 'X' }],
            [{ type: 'text', name: 'x', label: 'X', fields: [] }],
            [{ type: 'select', name: 'x', label: 'X', options: ['bad'] }],
            [{ type: 'decimal', name: 'x', label: 'X', scale: -1 }],
            [{ type: 'html', name: 'x', label: 'X' }],
            [{ type: 'text', name: 'requestSubmit', label: 'Name' }],
            [{ type: 'text', name: 'addEventListener', label: 'Name' }],
            [{ type: 'text', name: 'reset', label: 'Name' }],
            [
                {
                    type: 'select',
                    name: 'x',
                    label: 'X',
                    options: [{ label: 'A', value: 'a', disabled: true }],
                },
            ],
            [
                fields[0],
                {
                    type: 'text',
                    name: 'x',
                    label: 'X',
                    when: { field: 'title', equals: '', unknown: true },
                },
            ],
            [
                { type: 'group', name: 'x', label: 'X', fields: [] },
                { type: 'text', name: 'y', label: 'Y', when: { field: 'x', equals: 'a' } },
            ],
            [fields[0], fields[0]],
        ].map((invalid) => ({ invalid })),
    )('rejects an invalid schema %# before rendering', ({ invalid }) => {
        expect(() => parseUiFields(invalid)).toThrow('Invalid UI form schema');
    });

    it('projects active fields into FormData and canonical nested data and resets the draft', async () => {
        const fixture = TestBed.createComponent(FormHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        if (!form) throw new Error('Missing native form');
        enter(root, 'title', 'Updated');
        await fixture.whenStable();
        expect(Object.fromEntries(new FormData(form))).toEqual({
            title: 'Updated',
            'details.weight': '1.20',
            mode: 'private',
        });
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        await vi.waitFor(() =>
            expect(fixture.componentInstance.submitted).toHaveBeenCalledWith({
                title: 'Updated',
                details: { weight: '1.20' },
                mode: 'private',
            }),
        );
        expect(fixture.componentInstance.value()['team']).toBe('Draft');
        form.reset();
        await Promise.resolve();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()['title']).toBe('Initial');
    });

    it('ignores malformed and cyclic external drafts without echoing the write', async () => {
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        const editor = fixture.componentInstance;
        fixture.componentRef.setInput('fields', fields);
        const changed = vi.fn();
        editor.registerOnChange(changed);
        const cyclic: Record<string, unknown> = {};
        cyclic['details'] = cyclic;
        for (const invalid of [null, { title: 13 }, { guest: ['string'] }, cyclic]) {
            editor.writeValue({ title: 'Valid' });
            await fixture.whenStable();
            expect(editor.data()['title']).toBe('Valid');
            editor.writeValue(invalid);
            await fixture.whenStable();
            expect(editor.data()).toEqual({});
            expect(editor.dirty()).toBe(false);
        }
        expect(changed).not.toHaveBeenCalled();
    });

    it('does not echo a CVA write and excludes disabled controls', async () => {
        const fixture = TestBed.createComponent(FormHost);
        const host = fixture.componentInstance;
        host.native.set(false);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const next = vi.fn();
        const sub = host.control.valueChanges.subscribe(next);
        host.control.setValue({ title: 'External' }, { emitEvent: false });
        await fixture.whenStable();
        expect(next).not.toHaveBeenCalled();
        enter(root, 'title', 'Local');
        expect(host.control.value['title']).toBe('Local');
        expect(next).toHaveBeenCalledTimes(1);
        host.control.disable();
        await fixture.whenStable();
        expect(root.querySelector('input')?.disabled).toBe(true);
        sub.unsubscribe();
    });

    it('cancels stale asynchronous validation and focuses a server error', async () => {
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        const editor = fixture.componentInstance;
        const root: HTMLElement = fixture.nativeElement;
        const complete = deferred<string | null>();
        const check = vi.fn(
            (_value: string, _data: UiDynamicValue, _signal: AbortSignal) => complete.promise,
        );
        fixture.componentRef.setInput('fields', [{ ...fields[0], validator: 'check' }]);
        fixture.componentRef.setInput('validators', { check });
        await fixture.whenStable();
        enter(root, 'title', 'First');
        const result = editor.submit();
        expect(editor.pending()).toBe(true);
        enter(root, 'title', 'Second');
        expect(check.mock.calls[0][2].aborted).toBe(true);
        complete.resolve('Old error');
        expect(await result).toBe(false);
        fixture.componentRef.setInput('serverErrors', { title: 'Already used' });
        await fixture.whenStable();
        expect(await editor.submit()).toBe(false);
        await fixture.whenStable();
        expect(root.querySelector('input')).toBe(document.activeElement);
        expect(root.textContent).not.toContain('Old error');
        fixture.componentRef.setInput('serverErrors', {});
        await fixture.whenStable();
        expect(root.textContent).not.toContain('Already used');
    });

    it('bounds expanded option lists before mounting repeated native selects', () => {
        const options = Array.from({ length: 2000 }, (_, i) => ({
            label: String(i),
            value: String(i),
        }));
        const schema = parseUiFields([
            {
                name: 'rows',
                type: 'repeat',
                label: 'Row',
                fields: [{ name: 'city', label: 'City', type: 'select', options }],
            },
        ]);
        const rows = Array.from({ length: 100 }, () => ({}));
        expect(() => buildUiForm(schema, { rows }, new Map())).toThrow(/too many/i);
    });

    it('keeps error IDs distinct from sibling names and focuses the invalid editor', async () => {
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        fixture.componentRef.setInput('fields', [
            fields[0],
            { type: 'text', name: 'title-error', label: 'Other' },
        ]);
        await fixture.whenStable();
        expect(await fixture.componentInstance.submit()).toBe(false);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const ids = Array.from(root.querySelectorAll('[id]'), (node) => node.id);
        expect(new Set(ids).size).toBe(ids.length);
        expect(root.querySelector('input')?.getAttribute('aria-describedby')).toBe(
            root.querySelector('[role="alert"]')?.id,
        );
        expect(document.activeElement).toBe(root.querySelector('input'));
    });

    it('does not submit a native request that a preceding handler canceled', async () => {
        const fixture = TestBed.createComponent(FormHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        if (!form) throw new Error('Missing form');
        form.addEventListener('submit', (event) => event.preventDefault(), { capture: true });
        form.dispatchEvent(new Event('submit', { cancelable: true }));
        await fixture.whenStable();
        expect(fixture.componentInstance.submitted).not.toHaveBeenCalled();
    });

    it('rejects stale approvals after another edit and protects beforeunload only while dirty', async () => {
        const decision = deferred<'discard'>();
        TestBed.configureTestingModule({
            providers: provideUi({
                forms: {
                    protectUnsavedChanges: true,
                    confirm: () => decision.promise,
                },
            }),
        });
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        fixture.componentRef.setInput('fields', fields);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        enter(root, 'title', 'First');
        await fixture.whenStable();
        expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
        const pending = uiCanDeactivate(fixture.componentInstance);
        enter(root, 'title', 'Second');
        decision.resolve('discard');
        expect(await pending).toBe(false);
        fixture.componentInstance.markSaved();
        await fixture.whenStable();
        expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true);
    });
});
