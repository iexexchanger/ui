import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiAttachmentComponent, UiAttachmentTriggerDirective } from '@ui/components/attachment';

/**
 * Bind tabIndex to a native link and button while toggling disabled. Composite widgets need
 * negative indexes to manage their own focus order.
 */
@Component({
    imports: [UiAttachmentComponent, UiAttachmentTriggerDirective],
    template: `
        <ui-attachment [disabled]="disabled()">
            <a uiAttachmentTrigger href="#file" [tabIndex]="tabIndex()" aria-label="Файл"></a>
        </ui-attachment>
        <ui-attachment [disabled]="disabled()">
            <button uiAttachmentTrigger [tabIndex]="tabIndex()" aria-label="Открыть"></button>
        </ui-attachment>
        <a uiAttachmentTrigger href="#static-file" tabindex="2" aria-label="Статический файл"></a>
    `,
})
class AttachmentTabIndexHost {
    readonly disabled = signal(false);
    readonly tabIndex = signal<number | null | undefined>(-1);
}

describe('Attachment trigger tab order', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('preserves the bound tabIndex on first render and after re-enabling', async () => {
        const fixture = TestBed.createComponent(AttachmentTabIndexHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const controls = root.querySelectorAll<HTMLElement>(
            'ui-attachment > a, ui-attachment > button',
        );
        expect(Array.from(controls, (control) => control.tabIndex)).toEqual([-1, -1]);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        expect(Array.from(controls, (control) => control.tabIndex)).toEqual([-1, -1]);
        expect(root.querySelector<HTMLElement>('[aria-label="Статический файл"]')?.tabIndex).toBe(
            2,
        );
    });

    it('keeps disabled links out of the tab order and restores the latest bound tabIndex', async () => {
        const fixture = TestBed.createComponent(AttachmentTabIndexHost);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const controls = root.querySelectorAll<HTMLElement>(
            'ui-attachment > a, ui-attachment > button',
        );
        fixture.componentInstance.tabIndex.set(3);
        await fixture.whenStable();
        expect(Array.from(controls, (control) => control.tabIndex)).toEqual([-1, -1]);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        expect(Array.from(controls, (control) => control.tabIndex)).toEqual([3, 3]);
    });

    it.each([null, undefined, Number.NaN, Number.POSITIVE_INFINITY])(
        'restores native tab order for tabIndex=%s',
        async (value) => {
            const fixture = TestBed.createComponent(AttachmentTabIndexHost);
            fixture.componentInstance.tabIndex.set(value);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const controls = root.querySelectorAll<HTMLElement>(
                'ui-attachment > a, ui-attachment > button',
            );
            expect(Array.from(controls, (control) => control.tabIndex)).toEqual([0, 0]);
        },
    );
});
