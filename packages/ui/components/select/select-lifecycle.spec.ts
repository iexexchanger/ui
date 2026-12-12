import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { UiSelectComponent, UiSelectContentComponent, UiSelectItemComponent, UiSelectTriggerComponent, UiSelectValueComponent } from '@ui/components/select';

@Component({
    imports: [UiSelectComponent, UiSelectContentComponent, UiSelectItemComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        <ui-select defaultOpen>
            @if (replacement()) {
                <ui-select-trigger id="select-trigger-new"><ui-select-value /></ui-select-trigger>
            } @else {
                <ui-select-trigger id="select-trigger-old"><ui-select-value /></ui-select-trigger>
            }
            <ui-select-content [alignItemWithTrigger]="false"><ui-select-item value="a">A</ui-select-item></ui-select-content>
        </ui-select>
    `,
})
class ReplacedTriggerHost {
    readonly replacement = signal(false);
}

@Component({
    imports: [UiSelectComponent, UiSelectContentComponent, UiSelectItemComponent, UiSelectTriggerComponent, UiSelectValueComponent],
    template: `
        <ui-select defaultOpen>
            <ui-select-trigger [id]="triggerId()"><ui-select-value /></ui-select-trigger>
            <ui-select-content [alignItemWithTrigger]="false"><ui-select-item value="a">A</ui-select-item></ui-select-content>
        </ui-select>
    `,
})
class DynamicTriggerIdHost {
    readonly triggerId = signal('select-id-before');
}

describe('Select trigger changes with an open portal', () => {
    afterEach(() => vi.restoreAllMocks());

    it('moves the existing portal to a new anchor when a conditional trigger changes', async () => {
        // Supply only button geometry and let the component manage the CDK portal.
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
            return new DOMRect(0, 0, this.id === 'select-trigger-new' ? 240 : this.id === 'select-trigger-old' ? 80 : 0, 20);
        });
        const fixture = TestBed.createComponent(ReplacedTriggerHost);
        await fixture.whenStable();
        const root = fixture.debugElement.query(By.directive(UiSelectComponent)).injector.get(UiSelectComponent);
        const originalTrigger = root.getTriggerElement();
        const pane = document.querySelector<HTMLElement>('.cdk-overlay-pane');
        expect(pane?.style.getPropertyValue('--anchor-width')).toBe('80px');
        fixture.componentInstance.replacement.set(true);
        await fixture.whenStable();
        expect(originalTrigger?.isConnected).toBe(false);
        expect(root.getTriggerElement()?.id).toBe('select-trigger-new');
        expect(document.querySelector('.cdk-overlay-pane')).toBe(pane);
        expect(pane?.style.getPropertyValue('--anchor-width')).toBe('240px');
        expect(document.querySelector('[role="listbox"]')?.getAttribute('aria-labelledby')).toBe('select-trigger-new');
    });

    it('updates the list\'s aria-labelledby when the native trigger ID changes', async () => {
        const fixture = TestBed.createComponent(DynamicTriggerIdHost);
        await fixture.whenStable();
        const list = document.querySelector<HTMLElement>('[role="listbox"]');
        expect(list?.getAttribute('aria-labelledby')).toBe('select-id-before');
        fixture.componentInstance.triggerId.set('select-id-after');
        await fixture.whenStable();
        expect(document.querySelector('ui-select-trigger button')?.id).toBe('select-id-after');
        expect(list?.getAttribute('aria-labelledby')).toBe('select-id-after');
        expect(document.getElementById('select-id-before')).toBeNull();
    });
});
