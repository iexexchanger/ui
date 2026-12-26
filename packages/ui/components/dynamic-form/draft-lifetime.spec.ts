import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { TestBed, type ComponentFixture } from '@angular/core/testing';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { By } from '@angular/platform-browser';
import {
    UiDynamicFormComponent,
    type UiDynamicField,
    type UiDynamicValue,
} from '@ui/components/dynamic-form';

const fields: readonly UiDynamicField[] = [
    { type: 'text', name: 'title', label: 'Title', required: true },
    { type: 'textarea', name: 'note', label: 'Note' },
    { type: 'checkbox', name: 'active', label: 'Active' },
    {
        type: 'select',
        name: 'mode',
        label: 'Mode',
        options: [
            { value: 'private', label: 'Private' },
            { value: 'team', label: 'Team' },
        ],
    },
];

/**
 * Exercise native form events and two-way model updates on the same mounted editor.
 */
@Component({
    imports: [UiDynamicFormComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form novalidate>
            <ui-dynamic-form [fields]="schema()" [(value)]="draft" />
        </form>
    `,
})
class DraftHost {
    readonly schema = signal(fields);
    readonly draft = signal<UiDynamicValue>({
        title: 'First',
        note: 'Original note',
        active: 'true',
        mode: 'team',
    });
}

/**
 * Let the Angular parent reset the model while the browser resets native descendants.
 */
@Component({
    imports: [ReactiveFormsModule, UiDynamicFormComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form [formGroup]="group">
            <ui-dynamic-form [fields]="schema" formControlName="record" />
        </form>
    `,
})
class ReactiveHost {
    readonly schema = fields;
    readonly group = new FormGroup({
        record: new FormControl<UiDynamicValue>(
            { title: 'Original', active: 'true', mode: 'team', note: 'Original note' },
            { nonNullable: true },
        ),
    });
}

/**
 * Resolve the editor through Angular's injector to inspect the public form state.
 */
function editorOf(fixture: ComponentFixture<DraftHost>): UiDynamicFormComponent {
    const node = fixture.debugElement.query(By.directive(UiDynamicFormComponent));
    return node.injector.get(UiDynamicFormComponent);
}

/**
 * Commit a title through the native input event and return the node for identity checks.
 */
function editTitle(root: HTMLElement, value: string): HTMLInputElement {
    const title = root.querySelector<HTMLInputElement>('[name=title]');
    if (!title) throw new Error('Missing title.');
    title.value = value;
    title.dispatchEvent(new Event('input', { bubbles: true }));
    return title;
}

/**
 * jsdom has no DataTransfer. Emulate its single-file selection and the browser's
 * removal of that selection when the application clears the input.
 */
function attachFile(input: HTMLInputElement): void {
    const file = new File(['document'], 'first.txt');
    const selection = { length: 1, item: vi.fn().mockReturnValue(file) };
    Object.defineProperties(input, {
        files: { value: selection },
        value: {
            /**
             * Match the only assignment a browser accepts on a file input.
             */
            set(value: string): void {
                if (value !== '') throw new Error('Cannot assign a local path.');
                selection.length = 0;
                selection.item.mockReturnValue(null);
            },
        },
    });
    input.dispatchEvent(new Event('change', { bubbles: true }));
}

describe('Dynamic form draft lifetime', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('restores unchanged native controls as well as the draft after a form reset', async () => {
        const fixture = TestBed.createComponent(DraftHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        if (!form) throw new Error('Missing native form.');
        const original = fixture.componentInstance.draft();
        expect(Object.fromEntries(new FormData(form))).toEqual(original);
        form.reset();
        await Promise.resolve();
        await fixture.whenStable();
        expect(Object.fromEntries(new FormData(form))).toEqual(original);
        expect(fixture.componentInstance.draft()).toEqual(original);
    });

    it('keeps edits and native control identities when another handler cancels a reset', async () => {
        const fixture = TestBed.createComponent(DraftHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        if (!form) throw new Error('Missing native form.');
        const title = editTitle(root, 'Local');
        await fixture.whenStable();
        form.addEventListener('reset', (event) => event.preventDefault(), { once: true });
        form.reset();
        await Promise.resolve();
        await fixture.whenStable();
        expect(root.querySelector('input')).toBe(title);
        expect(new FormData(form).get('title')).toBe('Local');
        expect(editorOf(fixture).dirty()).toBe(true);
    });

    it('restores native controls without echoing a reactive form reset', async () => {
        const fixture = TestBed.createComponent(ReactiveHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const form = root.querySelector('form');
        if (!form) throw new Error('Missing native form.');
        const record = fixture.componentInstance.group.controls.record;
        const changed = vi.fn();
        const subscription = record.valueChanges.subscribe(changed);
        form.reset();
        await Promise.resolve();
        await fixture.whenStable();
        subscription.unsubscribe();
        expect(changed).toHaveBeenCalledTimes(1);
        expect(Object.fromEntries(new FormData(form))).toEqual(record.value);
        expect(record.dirty).toBe(false);
    });

    it('uses the replacement record as the new reset baseline', async () => {
        const fixture = TestBed.createComponent(DraftHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        host.draft.set({ title: 'Second' });
        await fixture.whenStable();
        const editor = editorOf(fixture);
        editTitle(fixture.nativeElement, 'Local');
        await fixture.whenStable();
        expect(editor.dirty()).toBe(true);
        editor.reset();
        await fixture.whenStable();
        expect(host.draft()).toEqual({ title: 'Second' });
        expect(editor.dirty()).toBe(false);
    });

    it.each(['record', 'schema'])(
        'keeps a file across two-way edits and releases it on a new %s',
        async (replacement) => {
            const fixture = TestBed.createComponent(DraftHost);
            const host = fixture.componentInstance;
            const upload: UiDynamicField = {
                type: 'file',
                name: 'proof',
                label: 'Proof',
                required: true,
            };
            host.schema.set([fields[0], upload]);
            await fixture.whenStable();
            const editor = editorOf(fixture);
            const root: HTMLElement = fixture.nativeElement;
            const file = root.querySelector<HTMLInputElement>('[name=proof]');
            if (!file) throw new Error('Missing upload.');
            attachFile(file);
            await fixture.whenStable();
            editTitle(root, 'Edited');
            await fixture.whenStable();
            expect(host.draft()['title']).toBe('Edited');
            expect(editor.dirty()).toBe(true);
            expect(await editor.submit()).toBe(true);
            if (replacement === 'record') host.draft.set({ title: 'Second' });
            else host.schema.set([fields[0], { ...upload, label: 'Identity document' }]);
            await fixture.whenStable();
            expect(await editor.submit()).toBe(false);
            await fixture.whenStable();
            expect(root.querySelector<HTMLInputElement>('[name=proof]')?.files).toHaveLength(0);
            if (replacement === 'record') expect(editor.dirty()).toBe(false);
        },
    );

    it.each(['', '  '])(
        'ignores a blank server message %j on a required field',
        async (message) => {
            const fixture = TestBed.createComponent(UiDynamicFormComponent);
            fixture.componentRef.setInput('fields', [fields[0]]);
            fixture.componentRef.setInput('serverErrors', { title: message });
            const submitted = vi.fn();
            fixture.componentInstance.submitted.subscribe(submitted);
            await fixture.whenStable();
            expect(await fixture.componentInstance.submit()).toBe(false);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            expect(submitted).not.toHaveBeenCalled();
            expect(root.querySelector('[role=alert]')?.textContent?.trim()).toBeTruthy();
            expect(root.querySelector('input')?.getAttribute('aria-invalid')).toBe('true');
            editTitle(root, 'Valid');
            await fixture.whenStable();
            expect(await fixture.componentInstance.submit()).toBe(true);
            expect(submitted).toHaveBeenCalledWith({ title: 'Valid' });
        },
    );
});
