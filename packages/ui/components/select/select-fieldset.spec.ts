import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import {
    UiSelectComponent,
    UiSelectContentComponent,
    UiSelectItemComponent,
    UiSelectTriggerComponent,
} from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';

/**
 * Use a native form to change the fieldset before observer delivery. The portal sits outside the
 * fieldset but still follows its trigger's disabled state.
 */
@Component({
    imports: [
        UiSelectComponent,
        UiSelectContentComponent,
        UiSelectItemComponent,
        UiSelectTriggerComponent,
    ],
    template: `
        <form>
            <fieldset>
                <legend>Владелец</legend>
                <ui-select [(value)]="value">
                    <ui-select-trigger>Открыть</ui-select-trigger>
                    <ui-select-content>
                        <ui-select-item value="a">А</ui-select-item>
                        <ui-select-item value="b">Б</ui-select-item>
                    </ui-select-content>
                </ui-select>
            </fieldset>
        </form>
    `,
})
class SelectFieldsetHost {
    readonly value = signal<UiSelectValue>('a');
}

/**
 * Find the required control part, including options in a portal.
 */
function fieldsetElement<T extends HTMLElement>(selector: string): T {
    const found = document.querySelector<T>(selector);
    if (!found) throw new Error(`No Select fieldset matches ${selector}.`);
    return found;
}

describe('Select disabled state inherited from a native fieldset', () => {
    afterEach(() => TestBed.resetTestingModule());

    it('blocks selection in the open portal synchronously and closes the session after disabling', async () => {
        const fixture = TestBed.createComponent(SelectFieldsetHost);
        await fixture.whenStable();
        fieldsetElement('ui-select-trigger button').click();
        await fixture.whenStable();
        const option = Array.from(
            document.querySelectorAll<HTMLButtonElement>('[role="option"]'),
        ).find((node) => node.textContent?.trim() === 'Б');
        if (!option) throw new Error('Missing the second option.');
        const fieldset = fieldsetElement<HTMLFieldSetElement>('fieldset');
        fieldset.disabled = true;
        option.click();
        expect(fixture.componentInstance.value()).toBe('a');
        await fixture.whenStable();
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        expect(select.isOpen()).toBe(false);
        expect(fieldsetElement<HTMLButtonElement>('ui-select-trigger button').disabled).toBe(true);
        fieldset.disabled = false;
        // The native MutationObserver must first notify the zoneless scheduler.
        await Promise.resolve();
        await fixture.whenStable();
        expect(select.isSelectDisabled()).toBe(false);
        expect(fieldsetElement<HTMLButtonElement>('ui-select-trigger button').disabled).toBe(false);
    });

    it('respects the first legend exception and disables the control after it moves outside', async () => {
        const fixture = TestBed.createComponent(SelectFieldsetHost);
        await fixture.whenStable();
        const fieldset = fieldsetElement<HTMLFieldSetElement>('fieldset');
        const legend = fieldsetElement('legend');
        const host = fieldsetElement('ui-select');
        legend.append(host);
        fieldset.disabled = true;
        await fixture.whenStable();
        const select = fixture.debugElement
            .query(By.directive(UiSelectComponent))
            .injector.get(UiSelectComponent);
        expect(select.isSelectDisabled()).toBe(false);
        fieldsetElement('ui-select-trigger button').click();
        await fixture.whenStable();
        expect(select.isOpen()).toBe(true);
        fieldset.append(host);
        select.onContentKeydown(
            new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }),
        );
        await fixture.whenStable();
        expect(select.isOpen()).toBe(false);
        expect(fixture.componentInstance.value()).toBe('a');
        expect(select.isSelectDisabled()).toBe(true);
    });
});
