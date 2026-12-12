import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
    UiInputGroupAddonComponent,
    UiInputGroupComponent,
    UiInputGroupInputDirective,
} from '@ui/components/input-group';

/**
 * Keep visible and hidden native fields in normal DOM order within one group. The add-on should
 * focus the first available field.
 */
@Component({
    imports: [UiInputGroupComponent, UiInputGroupAddonComponent, UiInputGroupInputDirective],
    template: `
        <button id="outside-hidden-group" type="button">Снаружи</button>
        <ui-input-group>
            <input uiInputGroupInput id="hidden-control" />
            <input uiInputGroupInput id="visible-control" />
            <ui-input-group-addon id="hidden-group-addon">Код</ui-input-group-addon>
        </ui-input-group>
    `,
})
class HiddenInputGroupHost {}

/**
 * Find the actual element and surface template errors that optional chaining could hide.
 *
 * @param root Component root.
 * @param selector Selector for the required element.
 * @returns The matching element with its expected native behavior.
 */
function focusElement<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const element = root.querySelector<T>(selector);
    if (!element) {
        throw new Error(`No element matches ${selector}.`);
    }
    return element;
}

describe('InputGroup focus targets hidden by CSS', () => {
    afterEach(() => TestBed.resetTestingModule());

    it.each(['display', 'visibility'] as const)('skips an input hidden by %s', async (property) => {
        const fixture = TestBed.createComponent(HiddenInputGroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const hidden = focusElement<HTMLInputElement>(root, '#hidden-control');
        if (property === 'display') {
            hidden.style.display = 'none';
        } else {
            hidden.style.visibility = 'hidden';
        }
        focusElement(root, '#outside-hidden-group').focus();
        focusElement(root, '#hidden-group-addon').click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(focusElement(root, '#visible-control'));
    });

    it('skips a field inside an ancestor hidden by CSS', async () => {
        const fixture = TestBed.createComponent(HiddenInputGroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const hidden = focusElement<HTMLInputElement>(root, '#hidden-control');
        const wrapper = document.createElement('div');
        wrapper.style.display = 'none';
        hidden.before(wrapper);
        wrapper.appendChild(hidden);
        focusElement(root, '#outside-hidden-group').focus();
        focusElement(root, '#hidden-group-addon').click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(focusElement(root, '#visible-control'));
    });

    it('lets a child restore focusability with visibility=visible', async () => {
        const fixture = TestBed.createComponent(HiddenInputGroupHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = focusElement<HTMLInputElement>(root, '#hidden-control');
        const wrapper = document.createElement('div');
        wrapper.style.visibility = 'hidden';
        input.before(wrapper);
        wrapper.appendChild(input);
        input.style.visibility = 'visible';
        focusElement(root, '#hidden-group-addon').click();
        await fixture.whenStable();
        expect(document.activeElement).toBe(input);
    });
});
