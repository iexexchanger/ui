import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UiAccordionComponent, UiAccordionContentComponent, UiAccordionItemComponent, UiAccordionTriggerComponent } from '@ui/components/accordion';

@Component({
    imports: [UiAccordionComponent, UiAccordionContentComponent, UiAccordionItemComponent, UiAccordionTriggerComponent],
    template: `
        <ui-accordion>
            @for (value of values(); track value) {
                <ui-accordion-item [value]="value">
                    <ui-accordion-trigger>{{ value }}</ui-accordion-trigger>
                    <ui-accordion-content>{{ value }}</ui-accordion-content>
                </ui-accordion-item>
            }
        </ui-accordion>
    `,
})
class AccordionHost {
    readonly values = signal(['Account', 'account', ' account ', 'third']);
}

/**
 * Reuse item instances as keys change. Apply the initial expanded state once the data source
 * finishes reordering the items.
 */
@Component({
    imports: [UiAccordionComponent, UiAccordionItemComponent, UiAccordionTriggerComponent],
    template: `
        <ui-accordion type="multiple" [expandAll]="expanded()">
            @for (key of keys(); track $index) {
                <ui-accordion-item [value]="key">
                    <ui-accordion-trigger>{{ key }}</ui-accordion-trigger>
                </ui-accordion-item>
            }
        </ui-accordion>
    `,
})
class AccordionKeysHost {
    readonly keys = signal(['a', 'b']);
    readonly expanded = signal(false);
}

describe('Accordion item identity and ordering', () => {
    it('expands both registered items after their keys are swapped', async () => {
        const fixture = TestBed.createComponent(AccordionKeysHost);
        await fixture.whenStable();
        fixture.componentInstance.keys.set(['b', 'a']);
        await fixture.whenStable();
        fixture.componentInstance.expanded.set(true);
        await fixture.whenStable();

        const root: HTMLElement = fixture.nativeElement;
        expect(Array.from(root.querySelectorAll('button[aria-expanded="true"]'), (button) =>
            button.textContent?.trim(),
        )).toEqual(['b', 'a']);
    });

    it('assigns distinct ARIA IDs to keys that differ in case or whitespace', async () => {
        const fixture = TestBed.createComponent(AccordionHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const buttons = [...root.querySelectorAll('button')];
        expect(new Set(buttons.map((button) => button.id)).size).toBe(buttons.length);
        for (const button of buttons) {
            const target = root.querySelector<HTMLElement>(`#${button.getAttribute('aria-controls')}`);
            expect(target?.getAttribute('aria-labelledby')).toBe(button.id);
        }
    });

    it.each([{ shiftKey: true }, { keyCode: 229 }])(
        'keeps focus on the current section when %o is canceled',
        async (options) => {
            const fixture = TestBed.createComponent(AccordionHost);
            await fixture.whenStable();
            const root: HTMLElement = fixture.nativeElement;
            const first = root.querySelector('button');
            if (!first) throw new Error('Missing first section button.');
            first.focus();
            const event = new KeyboardEvent('keydown', {
                key: 'End', bubbles: true, cancelable: true, ...options,
            });
            first.dispatchEvent(event);
            await fixture.whenStable();
            expect(event.defaultPrevented).toBe(false);
            expect(document.activeElement).toBe(first);
        },
    );

    it('follows the rendered focus order after @for reorders items', async () => {
        const fixture = TestBed.createComponent(AccordionHost);
        await fixture.whenStable();
        fixture.componentInstance.values.set(['third', 'account', 'Account', ' account ']);
        await fixture.whenStable();
        const buttons = [...fixture.nativeElement.querySelectorAll('button')] as HTMLButtonElement[];
        buttons[0]!.focus();
        buttons[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
        expect(document.activeElement).toBe(buttons[1]);
        buttons[1]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }));
        expect(document.activeElement).toBe(buttons.at(-1));
    });
});
