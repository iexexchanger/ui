import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiInputDirective } from '@ui/components/input';
import type { UiInputAriaInvalid } from '@ui/components/input';

/**
 * Combine native ARIA management with a temporary invalid override. The consumer controls the
 * dynamic value unless they explicitly opt into the alias API.
 */
@Component({
    imports: [UiInputDirective],
    template: `
        <input uiInput id="native-owned" [attr.aria-invalid]="nativeAria()" [invalid]="invalid()" />
        <input uiInput id="static-owned" aria-invalid="spelling" [invalid]="invalid()" />
        <input uiInput id="api-owned" [aria-invalid]="apiAria()" [invalid]="invalid()" />
    `,
})
class InputAriaOwnershipHost {
    readonly nativeAria = signal<string | null>('grammar');
    readonly apiAria = signal<UiInputAriaInvalid | null | undefined>('grammar');
    readonly invalid = signal(true);
}

/**
 * Find a required native field in the Angular fixture.
 *
 * @param root Root of the mounted template.
 * @param id ID of the expected field.
 * @returns The matching input with native semantics intact.
 */
function ownedInput(root: HTMLElement, id: string): HTMLInputElement {
    const input = root.querySelector<HTMLInputElement>(`#${id}`);
    if (!input) {
        throw new Error(`Missing test field with ID ${id}.`);
    }
    return input;
}

describe('Input ARIA override cleanup', () => {
    afterEach(() => TestBed.resetTestingModule());

    it.each(['spelling', null])('retains a later native value of %s after invalid=false', async (value) => {
        const fixture = TestBed.createComponent(InputAriaOwnershipHost);
        await fixture.whenStable();
        const input = ownedInput(fixture.nativeElement, 'native-owned');
        expect(input.getAttribute('aria-invalid')).toBe('true');
        fixture.componentInstance.nativeAria.set(value);
        await fixture.whenStable();
        expect(input.getAttribute('aria-invalid')).toBe(value);

        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();

        expect(input.getAttribute('aria-invalid')).toBe(value);
    });

    it('keeps a later native ARIA attribute on the server', async () => {
        TestBed.overrideProvider(PLATFORM_ID, { useValue: 'server' });
        const fixture = TestBed.createComponent(InputAriaOwnershipHost);
        await fixture.whenStable();
        fixture.componentInstance.nativeAria.set('spelling');
        await fixture.whenStable();
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(ownedInput(fixture.nativeElement, 'native-owned').getAttribute('aria-invalid')).toBe('spelling');
    });

    it('restores the previous static attribute when there was no external write', async () => {
        const fixture = TestBed.createComponent(InputAriaOwnershipHost);
        await fixture.whenStable();
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(ownedInput(fixture.nativeElement, 'static-owned').getAttribute('aria-invalid')).toBe('spelling');
    });

    it('prioritizes invalid with the explicit ARIA API and accepts a matching true value', async () => {
        const fixture = TestBed.createComponent(InputAriaOwnershipHost);
        await fixture.whenStable();
        fixture.componentInstance.apiAria.set(true);
        await fixture.whenStable();
        fixture.componentInstance.invalid.set(false);
        await fixture.whenStable();
        expect(ownedInput(fixture.nativeElement, 'api-owned').getAttribute('aria-invalid')).toBe('true');
    });
});
