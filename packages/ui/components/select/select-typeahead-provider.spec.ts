import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { UI_TYPEAHEAD_FACTORY } from '@ui/utils';
import type { UiTypeahead, UiTypeaheadFactory } from '@ui/utils';
import { UiSelectComponent, UiSelectContentComponent, UiSelectItemComponent, UiSelectTriggerComponent } from '@ui/components/select';
import type { UiSelectValue } from '@ui/components/select';

/**
 * Replace the search engine while keeping the Select composition intact. Distinct labels reveal the
 * selected adapter through the public model.
 */
@Component({
    imports: [UiSelectComponent, UiSelectContentComponent, UiSelectItemComponent, UiSelectTriggerComponent],
    template: `
        <ui-select [(value)]="value">
            <ui-select-trigger aria-label="Подключаемый поиск">Выбрать</ui-select-trigger>
            <ui-select-content>
                <ui-select-item value="alpha">Alpha</ui-select-item>
                <ui-select-item value="beta">Beta</ui-select-item>
            </ui-select-content>
        </ui-select>
    `,
})
class TypeaheadProviderHost {
    readonly value = signal<UiSelectValue>(null);
}

describe('Select pluggable typeahead factory', () => {
    it('forwards keys to the selected adapter and disposes it on destroy', async () => {
        const reset = vi.fn();
        const search: UiTypeahead = Object.assign(
            vi.fn((_key: string, labels: string[], _current: number): number => labels.indexOf('beta')),
            { reset, active: (): boolean => false },
        );
        const factory = vi.fn<UiTypeaheadFactory>(() => search);
        TestBed.configureTestingModule({
            providers: [{ provide: UI_TYPEAHEAD_FACTORY, useValue: factory }],
        });
        const fixture = TestBed.createComponent(TypeaheadProviderHost);
        await fixture.whenStable();
        const trigger = (fixture.nativeElement as HTMLElement).querySelector('button');
        if (!trigger) {
            throw new Error('Select did not render a native trigger.');
        }

        trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true, cancelable: true }));
        await fixture.whenStable();

        expect(factory).toHaveBeenCalledExactlyOnceWith(500);
        expect(search).toHaveBeenCalledWith('x', ['alpha', 'beta'], -1);
        expect(fixture.componentInstance.value()).toBe('beta');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');

        fixture.destroy();
        expect(reset).toHaveBeenCalledOnce();
    });
});
