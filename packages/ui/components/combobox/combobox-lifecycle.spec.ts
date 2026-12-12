import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import {
    UiComboboxComponent, UiComboboxContentComponent, UiComboboxGroupComponent, UiComboboxInputComponent,
    UiComboboxItemComponent, UiComboboxLabelComponent, UiComboboxListComponent,
} from '@ui/components/combobox';

@Component({
    imports: [ReactiveFormsModule, UiComboboxComponent, UiComboboxInputComponent],
    template: `
        <form>
            <ui-combobox multiple required name="framework" [formControl]="control">
                <ui-combobox-input aria-label="Технологии" />
            </ui-combobox>
        </form>
    `,
})
class MultipleResetHost {
    readonly control = new FormControl<string[] | null>(['angular']);
}

@Component({
    imports: [UiComboboxComponent, UiComboboxInputComponent],
    template: `
        <form>
            <ui-combobox multiple [value]="value()" name="framework">
                <ui-combobox-input aria-label="Технологии" />
            </ui-combobox>
        </form>
    `,
})
class BoundMultipleHost {
    readonly value = signal<string[] | null>(['angular']);
}

@Component({
    imports: [UiComboboxComponent, UiComboboxInputComponent, UiComboboxContentComponent, UiComboboxListComponent,
        UiComboboxGroupComponent, UiComboboxLabelComponent, UiComboboxItemComponent],
    template: `
        <ui-combobox defaultOpen>
            <ui-combobox-input aria-label="Технология" />
            <ui-combobox-content>
                <ui-combobox-list>
                    <ui-combobox-group [id]="groupId()">
                        <ui-combobox-label>Технологии</ui-combobox-label>
                        <ui-combobox-item value="angular" label="Angular">Angular</ui-combobox-item>
                    </ui-combobox-group>
                </ui-combobox-list>
            </ui-combobox-content>
        </ui-combobox>
    `,
})
class DynamicGroupHost {
    readonly groupId = signal('frameworks-before');
}

@Component({
    imports: [UiComboboxComponent, UiComboboxInputComponent, UiComboboxContentComponent,
        UiComboboxListComponent, UiComboboxItemComponent],
    template: `
        <ui-combobox [id]="id()" defaultOpen>
            <ui-combobox-input aria-label="Технология" />
            <ui-combobox-content>
                @if (showList()) {
                    <ui-combobox-list>
                        <ui-combobox-item value="angular" label="Angular">Angular</ui-combobox-item>
                    </ui-combobox-list>
                }
            </ui-combobox-content>
        </ui-combobox>
    `,
})
class ConditionalListHost {
    readonly id = signal('conditional-list-before');
    readonly showList = signal(true);
}

describe('Combobox CVA reset and dynamic groups', () => {
    it('clears multiple selection, hidden data, and required state on FormControl.reset(null)', async () => {
        const fixture = TestBed.createComponent(MultipleResetHost);
        await fixture.whenStable();
        const root = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const form: HTMLFormElement = fixture.nativeElement.querySelector('form');
        expect(new FormData(form).getAll('framework')).toEqual(['angular']);
        fixture.componentInstance.control.reset();
        await fixture.whenStable();
        // Angular Forms owns null. The legacy values array must not restore the previous selection.
        expect(fixture.componentInstance.control.value).toBeNull();
        expect(root.value()).toBeNull();
        expect(root.getSelectedValues()).toEqual([]);
        expect(root.hasSelection()).toBe(false);
        expect(new FormData(form).getAll('framework')).toEqual([]);
        expect(form.checkValidity()).toBe(false);
    });

    it('ignores legacy values and suppresses consumer onChange on empty CVA writes', async () => {
        const fixture = TestBed.createComponent(MultipleResetHost);
        await fixture.whenStable();
        const root = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const changed = vi.fn();
        root.registerOnChange(changed);
        root.writeValue(undefined);
        expect(root.getSelectedValues()).toEqual([]);
        expect(root.values()).toEqual([]);
        expect(changed).not.toHaveBeenCalled();
    });

    it('discards the previous selection when the value binding clears', async () => {
        const fixture = TestBed.createComponent(BoundMultipleHost);
        await fixture.whenStable();
        const root = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        root.selectValue('vue');
        await fixture.whenStable();
        expect(root.getSelectedValues()).toEqual(['angular', 'vue']);
        fixture.componentInstance.value.set(null);
        await fixture.whenStable();
        expect(root.value()).toBeNull();
        expect(root.values()).toEqual([]);
        expect(root.getSelectedValues()).toEqual([]);
        expect(new FormData(fixture.nativeElement.querySelector('form')).getAll('framework')).toEqual([]);
    });

    it('keeps a populated group and its options available after its ID changes', async () => {
        const fixture = TestBed.createComponent(DynamicGroupHost);
        await fixture.whenStable();
        const root = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const group = document.querySelector<HTMLElement>('ui-combobox-group');
        expect(group?.style.display).not.toBe('none');
        fixture.componentInstance.groupId.set('frameworks-after');
        await fixture.whenStable();
        expect(group?.style.display).not.toBe('none');
        expect(root.hasVisibleItemsInGroup('frameworks-after')).toBe(true);
        expect(root.hasVisibleItemsInGroup('frameworks-before')).toBe(false);
        expect(document.querySelector('[role="option"]')?.textContent).toContain('Angular');
    });

    it('removes aria-controls with the list and restores it on registration', async () => {
        const fixture = TestBed.createComponent(ConditionalListHost);
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input[role="combobox"]') as HTMLInputElement;
        expect(input.getAttribute('aria-controls')).toBe('conditional-list-before-content');
        fixture.componentInstance.showList.set(false);
        await fixture.whenStable();
        // An open panel can display a loading state without a list. Drop the reference to the
        // removed ID.
        expect(document.getElementById('conditional-list-before-content')).toBeNull();
        expect(input.getAttribute('aria-controls')).toBeNull();
        fixture.componentInstance.showList.set(true);
        await fixture.whenStable();
        expect(input.getAttribute('aria-controls')).toBe('conditional-list-before-content');
        fixture.componentInstance.id.set('conditional-list-after');
        await fixture.whenStable();
        expect(input.getAttribute('aria-controls')).toBe('conditional-list-after-content');
        expect(document.getElementById('conditional-list-after-content')?.getAttribute('role')).toBe('listbox');
        expect(document.getElementById('conditional-list-before-content')).toBeNull();
    });

    it('adds aria-controls when the list appears after its portal opens', async () => {
        const fixture = TestBed.createComponent(ConditionalListHost);
        fixture.componentInstance.showList.set(false);
        await fixture.whenStable();
        const input = fixture.nativeElement.querySelector('input[role="combobox"]') as HTMLInputElement;
        expect(input.getAttribute('aria-controls')).toBeNull();
        fixture.componentInstance.showList.set(true);
        await fixture.whenStable();
        expect(input.getAttribute('aria-controls')).toBe('conditional-list-before-content');
        expect(document.getElementById('conditional-list-before-content')?.getAttribute('role')).toBe('listbox');
    });
});
