import { TestBed } from '@angular/core/testing';
import {
    UiDynamicFormComponent,
    parseUiFields,
    type UiDynamicValue,
} from '@ui/components/dynamic-form';

const choices = [
    { value: 'first', label: 'First' },
    { value: 'second', label: 'Second' },
];

describe('Schema editors', () => {
    it('renders the built-in editors and preserves a compatible text draft', async () => {
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        const fields = [
            'password',
            'textarea',
            'number',
            'date',
            'date-range',
            'time',
            'switch',
            'checkbox',
            'file',
            'color',
            'otp',
            'slider',
        ].map((type) => ({ name: 'entry-' + type, type, label: type }));
        fixture.componentRef.setInput('fields', [
            ...fields,
            { type: 'multi-select', name: 'many', label: 'Many', options: choices },
            { type: 'radio', name: 'one', label: 'One', options: choices },
        ]);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector('textarea')?.getAttribute('data-slot')).toBe('textarea');
        expect(root.querySelectorAll('input[type=date]')).toHaveLength(3);
        expect(root.querySelector('input[type=file]')?.getAttribute('data-slot')).toBe('input');
        expect(root.querySelector('label')?.getAttribute('data-slot')).toBe('field-label');
        const toggle = root.querySelector<HTMLInputElement>('[role=switch]');
        toggle?.click();
        const select = root.querySelector<HTMLSelectElement>('select[multiple]');
        if (!select) throw new Error('Missing list');
        select.options[0].selected = true;
        select.options[1].selected = true;
        select.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(fixture.componentInstance.data()).toMatchObject({
            'entry-switch': 'true',
            many: '["first","second"]',
        });
        expect(await fixture.componentInstance.submit()).toBe(true);
    });

    it('discards a dependent selection when the source key changes', async () => {
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        fixture.componentRef.setInput('fields', [
            { type: 'text', name: 'country', label: 'Country' },
            {
                type: 'select',
                name: 'city',
                source: 'cities',
                dependsOn: ['country'],
                label: 'City',
            },
        ]);
        const loader = vi.fn(async () => choices);
        fixture.componentRef.setInput('sources', { cities: loader });
        fixture.componentRef.setInput('value', { country: 'FR', city: 'first' });
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        await vi.waitFor(() => expect(root.querySelectorAll('option')).toHaveLength(3));
        const field = root.querySelector('input');
        if (!field) throw new Error('Missing parent field');
        field.value = 'DE';
        field.dispatchEvent(new Event('input'));
        await fixture.whenStable();
        expect(fixture.componentInstance.data()['city']).toBe('');
        await vi.waitFor(() => expect(loader).toHaveBeenCalledTimes(2));
    });

    it('applies conditions and derives fields only through trusted application functions', async () => {
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        fixture.componentRef.setInput('fields', [
            { type: 'text', name: 'first', label: 'First' },
            {
                type: 'text',
                name: 'last',
                label: 'Last',
                requiredWhen: { field: 'first', equals: 'A' },
            },
            {
                type: 'text',
                name: 'full',
                label: 'Full',
                compute: 'join',
                dependsOn: ['first', 'last'],
            },
        ]);
        fixture.componentRef.setInput('calculations', {
            join: (values: UiDynamicValue) => [values['first'], values['last']].join(' '),
        });
        fixture.componentRef.setInput('value', { first: 'A' });
        await fixture.whenStable();
        expect(await fixture.componentInstance.submit()).toBe(false);
        fixture.componentRef.setInput('value', { first: 'A', last: 'B' });
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        expect(root.querySelector<HTMLInputElement>('[name=full]')?.value).toBe('A B');
        expect(await fixture.componentInstance.submit()).toBe(true);
    });

    it('keeps a newer edit dirty when an earlier save completes', async () => {
        const fixture = TestBed.createComponent(UiDynamicFormComponent);
        fixture.componentRef.setInput('fields', [{ type: 'text', name: 'title', label: 'Title' }]);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const title = root.querySelector('input');
        if (!title) throw new Error('Missing title field.');
        const editor = fixture.componentInstance;
        const saved = editor.data();
        title.value = 'New';
        title.dispatchEvent(new Event('input'));
        await fixture.whenStable();
        editor.markSaved(saved);
        expect(editor.dirty()).toBe(true);
        editor.markSaved(editor.data());
        expect(editor.dirty()).toBe(false);
    });

    it('rejects sending credentials to a dependent loader', () => {
        expect(() =>
            parseUiFields([
                { name: 'token', label: 'Token', type: 'otp' },
                {
                    name: 'city',
                    label: 'City',
                    type: 'select',
                    source: 'cities',
                    dependsOn: ['token'],
                },
            ]),
        ).toThrow();
    });

    it('accepts the versioned schema envelope and refuses unknown wire versions', () => {
        const fields = [{ name: 'many', label: 'Many', type: 'multi-select', options: choices }];
        expect(parseUiFields({ version: 2, fields })).toEqual(fields);
        expect(() => parseUiFields({ version: 3, fields })).toThrow();
    });

    it('rejects recursive dependencies and untrusted editor arguments', () => {
        expect(() =>
            parseUiFields([
                { name: 'a', label: 'A', type: 'select', source: 'cities', dependsOn: ['a'] },
            ]),
        ).toThrow();
        expect(() =>
            parseUiFields([{ name: 'a', label: 'A', type: 'password', html: 'x' }]),
        ).toThrow();
    });
});
