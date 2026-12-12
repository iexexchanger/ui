import { Component, ViewEncapsulation, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiSelectComponent,
    UiSelectTriggerComponent,
    UiSelectValueComponent,
} from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';

/**
 * Place a virtual Select in a separate consumer DOM tree. The hidden input and reset must use the
 * same form even when an element in the document has a matching ID.
 */
@Component({
    encapsulation: ViewEncapsulation.ShadowDom,
    imports: [UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        @if (maskOwner()) {
            <div id="select-audit-shadow-form"></div>
        }
        @if (formVisible()) {
            @if (replaceForm()) {
                <form id="select-audit-shadow-form" data-replacement></form>
            } @else {
                <form id="select-audit-shadow-form">
                    @if (!external()) {
                        <ui-select
                            virtualScroll
                            name="choice"
                            defaultValue="0"
                            [(value)]="value"
                            [items]="items"
                        >
                            <ui-select-trigger><ui-select-value /></ui-select-trigger>
                        </ui-select>
                    }
                </form>
            }
        }
        <form id="select-audit-shadow-next"></form>
        @if (external()) {
            <ui-select
                virtualScroll
                name="choice"
                defaultValue="0"
                [(value)]="value"
                [form]="formId()"
                [items]="items"
            >
                <ui-select-trigger><ui-select-value /></ui-select-trigger>
            </ui-select>
        }
    `,
})
class SelectShadowFormAuditHost {
    readonly external = signal(true);
    readonly formVisible = signal(true);
    readonly replaceForm = signal(false);
    readonly maskOwner = signal(false);
    readonly formId = signal('select-audit-shadow-form');
    readonly value = signal<UiSelectValue>('4999');
    readonly items = Array.from({ length: 5000 }, (_, index) => ({
        value: String(index),
        label: `Вариант ${index}`,
    }));
}

/**
 * Move a standalone Select into a detached DOM tree. Its public form input should agree with the
 * hidden input's actual form owner.
 */
@Component({
    imports: [UiSelectComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        <form id="select-audit-detached-form"></form>
        <ui-select
            virtualScroll
            name="choice"
            defaultValue="0"
            [(value)]="value"
            [form]="formId()"
            [items]="items"
        >
            <ui-select-trigger><ui-select-value /></ui-select-trigger>
        </ui-select>
    `,
})
class SelectDetachedFormAuditHost {
    readonly formId = signal('select-audit-detached-form');
    readonly value = signal<UiSelectValue>('4999');
    readonly items = [
        { value: '0', label: 'Начальное значение' },
        { value: '4999', label: 'Последнее значение' },
    ];
}

/**
 * Read the native ShadowRoot nodes without inspecting Select internals.
 *
 * @param element Root of the Angular consumer component.
 * @returns Browser-provided ShadowRoot, form, and serialization field.
 */
function shadowFormNodes(element: HTMLElement): {
    readonly shadow: ShadowRoot;
    readonly form: HTMLFormElement;
    readonly input: HTMLInputElement;
} {
    const shadow = element.shadowRoot;
    const form = shadow?.querySelector<HTMLFormElement>('form');
    const input = shadow?.querySelector<HTMLInputElement>('input[type="hidden"]');
    if (!shadow || !form || !input) throw new Error('The shadow DOM fixture did not render a native form.');
    return { shadow, form, input };
}

describe('Virtual Select native form tree scope', () => {
    it('resets through the nearest form inside a ShadowRoot', async () => {
        const fixture = TestBed.createComponent(SelectShadowFormAuditHost);
        fixture.componentInstance.external.set(false);
        await fixture.whenStable();
        const { form, input } = shadowFormNodes(fixture.nativeElement);
        expect(input.form).toBe(form);
        expect(new FormData(form).get('choice')).toBe('4999');

        form.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('0');
        expect(new FormData(form).get('choice')).toBe('0');
    });

    it('resets the virtual value through an external form in the same ShadowRoot', async () => {
        const fixture = TestBed.createComponent(SelectShadowFormAuditHost);
        await fixture.whenStable();
        const { form, input } = shadowFormNodes(fixture.nativeElement);
        expect(input.form).toBe(form);
        expect(new FormData(form).get('choice')).toBe('4999');

        form.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('0');
        expect(new FormData(form).get('choice')).toBe('0');
    });

    it('ignores reset from a matching form ID in another tree scope', async () => {
        const unrelated = document.createElement('form');
        unrelated.id = 'select-audit-shadow-form';
        document.body.appendChild(unrelated);
        try {
            const fixture = TestBed.createComponent(SelectShadowFormAuditHost);
            await fixture.whenStable();
            const { form, input } = shadowFormNodes(fixture.nativeElement);
            expect(input.form).toBe(form);
            expect(new FormData(unrelated).has('choice')).toBe(false);

            unrelated.reset();
            await fixture.whenStable();

            expect(fixture.componentInstance.value()).toBe('4999');
            expect(new FormData(form).get('choice')).toBe('4999');
        } finally {
            unrelated.remove();
        }
    });

    it('rebinds to an external form in the ShadowRoot and ignores the old owner', async () => {
        const fixture = TestBed.createComponent(SelectShadowFormAuditHost);
        await fixture.whenStable();
        const { shadow, form: previous, input } = shadowFormNodes(fixture.nativeElement);
        const next = shadow.querySelector<HTMLFormElement>('#select-audit-shadow-next');
        if (!next) throw new Error('Missing new form owner in the shadow root.');
        fixture.componentInstance.formId.set(next.id);
        await fixture.whenStable();
        expect(input.form).toBe(next);
        expect(new FormData(previous).has('choice')).toBe(false);
        expect(new FormData(next).get('choice')).toBe('4999');

        previous.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('4999');
        next.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('0');
        expect(new FormData(next).get('choice')).toBe('0');
    });

    it('respects the first matching ID even when it belongs to a different element type', async () => {
        const fixture = TestBed.createComponent(SelectShadowFormAuditHost);
        fixture.componentInstance.maskOwner.set(true);
        await fixture.whenStable();
        const { form, input } = shadowFormNodes(fixture.nativeElement);
        expect(input.form).toBeNull();
        expect(new FormData(form).has('choice')).toBe(false);

        form.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('4999');
    });

    it('resets through an external form after moving the live component to a detached DOM tree', async () => {
        const fixture = TestBed.createComponent(SelectDetachedFormAuditHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const form = host.querySelector<HTMLFormElement>('form');
        const input = host.querySelector<HTMLInputElement>('input[type="hidden"]');
        if (!form || !input) throw new Error('Missing detachable native form.');
        host.remove();
        expect(input.form).toBe(form);
        expect(new FormData(form).get('choice')).toBe('4999');

        form.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('0');
        expect(new FormData(form).get('choice')).toBe('0');
    });

    it('includes the root form itself when rebinding in a detached tree', async () => {
        const fixture = TestBed.createComponent(SelectDetachedFormAuditHost);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const previous = host.querySelector<HTMLFormElement>('form');
        const select = host.querySelector<HTMLElement>('ui-select');
        const input = host.querySelector<HTMLInputElement>('input[type="hidden"]');
        if (!previous || !select || !input) throw new Error('Missing movable Select.');
        const next = document.createElement('form');
        next.id = 'select-audit-detached-root';
        next.appendChild(select);
        fixture.componentInstance.formId.set(next.id);
        await fixture.whenStable();
        expect(input.form).toBe(next);
        expect(new FormData(next).get('choice')).toBe('4999');
        previous.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('4999');

        next.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('0');
        expect(new FormData(next).get('choice')).toBe('0');
    });

    it('accepts reset from a new form with the same ID in the original ShadowRoot', async () => {
        const fixture = TestBed.createComponent(SelectShadowFormAuditHost);
        await fixture.whenStable();
        const { shadow, form: previous, input } = shadowFormNodes(fixture.nativeElement);
        fixture.componentInstance.replaceForm.set(true);
        await fixture.whenStable();
        const current = shadow.querySelector<HTMLFormElement>('#select-audit-shadow-form');
        if (!current) throw new Error('Missing replacement form.');
        expect(current).not.toBe(previous);
        expect(input.form).toBe(current);
        expect(new FormData(current).get('choice')).toBe('4999');
        previous.reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('4999');

        current.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('0');
        expect(new FormData(current).get('choice')).toBe('0');
    });

    it('accepts reset from a form created after Select in the same ShadowRoot', async () => {
        const fixture = TestBed.createComponent(SelectShadowFormAuditHost);
        fixture.componentInstance.formVisible.set(false);
        await fixture.whenStable();
        const host: HTMLElement = fixture.nativeElement;
        const shadow = host.shadowRoot;
        const input = shadow?.querySelector<HTMLInputElement>('input[type="hidden"]');
        if (!shadow || !input) throw new Error('Missing Select without an initial form.');
        expect(input.form).toBeNull();
        fixture.componentInstance.formVisible.set(true);
        await fixture.whenStable();
        const form = shadow.querySelector<HTMLFormElement>('#select-audit-shadow-form');
        if (!form) throw new Error('Missing form created after Select.');
        expect(input.form).toBe(form);

        form.reset();
        await fixture.whenStable();

        expect(fixture.componentInstance.value()).toBe('0');
        expect(new FormData(form).get('choice')).toBe('0');
    });
});
