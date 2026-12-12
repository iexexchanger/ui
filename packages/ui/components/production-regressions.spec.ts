import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Overlay } from '@angular/cdk/overlay';
import { UiComboboxComponent, UiComboboxInputComponent, UiComboboxItemComponent, UiComboboxContentComponent } from '@ui/components/combobox';
import { UiTextareaDirective } from '@ui/components/textarea';
import { UiFormControlDirective, UiFormItemComponent } from '@ui/components/form';
import { UiDialogService } from '@ui/components/dialog';
import { UiCommandComponent, UiCommandInputComponent, UiCommandItemComponent, UiCommandListComponent } from '@ui/components/command';
import { UiSelectComponent, UiSelectItemComponent, UiSelectTriggerComponent, UiSelectContentComponent } from '@ui/components/select';
import { UiTooltipComponent, UiTooltipTriggerComponent, UiTooltipContentComponent } from '@ui/components/tooltip';

/** A missing element must fail the test instead of silently skipping an assertion. */
function element<T extends HTMLElement>(root: ParentNode, selector: string): T {
    const result = root.querySelector<T>(selector);
    if (!result) {
        throw new Error(`No element matches ${selector}.`);
    }
    return result;
}

@Component({
    imports: [UiComboboxComponent, UiComboboxInputComponent, UiComboboxItemComponent],
    template: `
        <ui-combobox [autoHighlight]="autoHighlight()">
            <ui-combobox-input />
            <ui-combobox-item value="usd" label="Доллар" [disabled]="disabled()">Доллар</ui-combobox-item>
            <ui-combobox-item value="eur" label="Евро">Евро</ui-combobox-item>
        </ui-combobox>
    `,
})
class ComboboxHost {
    readonly disabled = signal(false);
    readonly autoHighlight = signal(false);
}

@Component({
    imports: [UiTextareaDirective, ReactiveFormsModule],
    template: '<textarea uiTextarea autosize [formControl]="control()"></textarea>',
})
class ReplaceableTextareaHost {
    readonly control = signal(new FormControl('', { nonNullable: true }));
}

@Component({
    selector: 'changing-control',
    template: `
        @if (first()) { <input id="original-first" aria-describedby="first-help" /> }
        @else { <input id="original-second" aria-describedby="second-help" /> }
    `,
})
class ChangingControl {
    readonly first = signal(true);
}

@Component({
    imports: [ChangingControl, UiFormItemComponent, UiFormControlDirective],
    template: '<ui-form-item><changing-control uiFormControl id="account-control" describedBy="form-help" /></ui-form-item>',
})
class ChangingControlHost {}

@Component({ template: '<button>Действие</button>' })
class ModalContent {}

@Component({
    imports: [UiTooltipComponent, UiTooltipTriggerComponent],
    template: `
        <ui-tooltip><ui-tooltip-trigger>
            @if (first()) { <button aria-describedby="first-help">Первое действие</button> }
            @else { <button aria-describedby="second-help">Второе действие</button> }
        </ui-tooltip-trigger></ui-tooltip>
    `,
})
class ChangingTooltipHost {
    readonly first = signal(true);
}

@Component({
    imports: [
        UiSelectComponent, UiSelectTriggerComponent, UiSelectContentComponent, UiSelectItemComponent,
        UiComboboxComponent, UiComboboxInputComponent, UiComboboxContentComponent, UiComboboxItemComponent,
        UiTooltipComponent, UiTooltipTriggerComponent, UiTooltipContentComponent,
    ],
    template: `
        <ui-select><ui-select-trigger>Счёт</ui-select-trigger>
            <ui-select-content><ui-select-item value="usd">Доллар</ui-select-item></ui-select-content>
        </ui-select>
        <ui-combobox><ui-combobox-input />
            <ui-combobox-content><ui-combobox-item value="usd">Доллар</ui-combobox-item></ui-combobox-content>
        </ui-combobox>
        <ui-tooltip><ui-tooltip-trigger><button>Действие</button></ui-tooltip-trigger>
            <ui-tooltip-content>Подсказка</ui-tooltip-content>
        </ui-tooltip>
    `,
})
class PopupLifecycleHost {}

@Component({
    imports: [
        UiCommandComponent, UiCommandInputComponent, UiCommandListComponent, UiCommandItemComponent,
        UiComboboxComponent, UiComboboxItemComponent, UiSelectComponent, UiSelectItemComponent,
    ],
    template: `
        <ui-command>
            <ui-command-input />
            <ui-command-list><ui-command-item>{{ label() }}</ui-command-item></ui-command-list>
        </ui-command>
        <ui-combobox><ui-combobox-item value="usd">{{ label() }}</ui-combobox-item></ui-combobox>
        <ui-select value="usd"><ui-select-item value="usd">{{ label() }}</ui-select-item></ui-select>
    `,
})
class DynamicLabelHost {
    readonly label = signal('Старое название');
}

describe('Pre-release edge cases', () => {
    afterEach(() => vi.restoreAllMocks());

    it.each(['select', 'combobox', 'tooltip'] as const)(
        'resets the open state of %s after external CDK Overlay removal and allows reopening',
        async (kind) => {
            const fixture = TestBed.createComponent(PopupLifecycleHost);
            await fixture.whenStable();
            const select = fixture.debugElement.query(By.directive(UiSelectComponent)).injector.get(UiSelectComponent);
            const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
            const tooltip = fixture.debugElement.query(By.directive(UiTooltipComponent)).injector.get(UiTooltipComponent);
            const popup = {
                select: { open: () => select.openMenu(), isOpen: () => select.isOpen() },
                combobox: { open: () => combobox.openCombobox(), isOpen: () => combobox.isOpen() },
                tooltip: { open: () => tooltip.onTriggerFocus(), isOpen: () => tooltip.isOpen() },
            }[kind];
            const created = vi.spyOn(Overlay.prototype, 'create');
            popup.open();
            await fixture.whenStable();
            const result = created.mock.results.at(-1);
            if (result?.type !== 'return') {
                throw new Error('Missing CDK overlay panel.');
            }
            expect(popup.isOpen()).toBe(true);
            // CDK performs the same disposal during navigation while the component remains mounted.
            result.value.dispose();
            await fixture.whenStable();
            expect(popup.isOpen()).toBe(false);
            popup.open();
            await fixture.whenStable();
            expect(popup.isOpen()).toBe(true);
            expect(created).toHaveBeenCalledTimes(2);
        },
    );

    it('moves Tooltip registration and preserves each replacement button\'s own descriptions', async () => {
        const fixture = TestBed.createComponent(ChangingTooltipHost);
        await fixture.whenStable();
        const tooltip = fixture.debugElement.query(By.directive(UiTooltipComponent)).injector.get(UiTooltipComponent);
        const first = element<HTMLButtonElement>(fixture.nativeElement, 'button');
        first.focus();
        await fixture.whenStable();
        expect(first.getAttribute('aria-describedby')).toBe('first-help');
        fixture.componentInstance.first.set(false);
        await fixture.whenStable();
        const replacement = element<HTMLButtonElement>(fixture.nativeElement, 'button');
        expect(tooltip.getTriggerElement()).toBe(replacement);
        expect(replacement.getAttribute('aria-describedby')).toBe('second-help');
        expect(tooltip.isOpen()).toBe(false);
        expect(first.getAttribute('aria-describedby')).toBe('first-help');
        fixture.destroy();
        expect(tooltip.getTriggerElement()).toBeNull();
        expect(replacement.getAttribute('aria-describedby')).toBe('second-help');
    });

    it('retains the manual Combobox highlight and resets it on a new search', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        fixture.componentInstance.autoHighlight.set(true);
        await fixture.whenStable();
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const options: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('[role="option"]');
        const first = options.item(0);
        const second = options.item(1);
        combobox.openCombobox();
        await fixture.whenStable();
        expect(combobox.isItemHighlighted(first.id)).toBe(true);
        combobox.setHighlightedItem(second.id);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(combobox.isItemHighlighted(second.id)).toBe(true);
        fixture.componentInstance.disabled.set(false);
        combobox.setSearchValue('Доллар');
        await fixture.whenStable();
        expect(combobox.isItemHighlighted(first.id)).toBe(true);
        combobox.closeCombobox();
        await fixture.whenStable();
        expect(combobox.isItemHighlighted(first.id)).toBe(false);
    });

    it('updates search and the selected label when projected text changes', async () => {
        const fixture = TestBed.createComponent(DynamicLabelHost);
        await fixture.whenStable();
        const command = fixture.debugElement.query(By.directive(UiCommandComponent)).injector.get(UiCommandComponent);
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        const select = fixture.debugElement.query(By.directive(UiSelectComponent)).injector.get(UiSelectComponent);
        command.setSearchValue('Новое');
        combobox.setSearchValue('Новое');
        select.setSearchQuery('Новое');
        await fixture.whenStable();
        expect(command.hasVisibleItems()).toBe(false);
        expect(combobox.getVisibleItems()).toHaveLength(0);
        expect(select.hasVisibleItems()).toBe(false);

        fixture.componentInstance.label.set('Новое название');
        await fixture.whenStable();
        expect(command.hasVisibleItems()).toBe(true);
        expect(combobox.getVisibleItems()).toHaveLength(1);
        expect(select.hasVisibleItems()).toBe(true);
        expect(select.getSelectedLabels()).toEqual(['Новое название']);
    });

    it('links the Command field, list, and highlighted item through ARIA', async () => {
        const fixture = TestBed.createComponent(DynamicLabelHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, 'ui-command-input input');
        const list = element<HTMLElement>(root, 'ui-command-list');
        const option = element<HTMLElement>(root, 'ui-command-item');
        expect(input.getAttribute('role')).toBe('combobox');
        expect(list.id).not.toBe('');
        expect(option.id).not.toBe('');
        expect(input.getAttribute('aria-controls')).toBe(list.id);
        expect(input.getAttribute('aria-activedescendant')).toBe(option.id);
        const command = fixture.debugElement.query(By.directive(UiCommandComponent)).injector.get(UiCommandComponent);
        command.setSearchValue('Неизвестная команда');
        await fixture.whenStable();
        expect(input.getAttribute('aria-activedescendant')).toBeNull();
    });

    it('ignores Enter on a Combobox item disabled after highlighting', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, 'input');
        const option = element<HTMLButtonElement>(root, '[role="option"]');
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        input.focus();
        combobox.setHighlightedItem(option.id);
        await fixture.whenStable();
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
        await fixture.whenStable();
        expect(combobox.value()).toBeNull();
        expect(input.getAttribute('aria-activedescendant')).not.toBe(option.id);
    });

    it('keeps Combobox closed when restoring focus after mouse selection', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, 'input');
        const option = element<HTMLButtonElement>(root, '[role="option"]');
        const combobox = fixture.debugElement.query(By.directive(UiComboboxComponent)).injector.get(UiComboboxComponent);
        input.focus();
        await fixture.whenStable();
        // A real mouse press first moves focus from the input to the button.
        option.focus();
        option.click();
        await fixture.whenStable();
        expect(combobox.value()).toBe('usd');
        expect(document.activeElement).toBe(input);
        expect(combobox.isOpen()).toBe(false);
    });

    it('measures the new Textarea FormControl and stops listening to the previous one', async () => {
        const fixture = TestBed.createComponent(ReplaceableTextareaHost);
        await fixture.whenStable();
        const original = fixture.componentInstance.control();
        const replacement = new FormControl('Новое поле', { nonNullable: true });
        fixture.componentInstance.control.set(replacement);
        await fixture.whenStable();
        const textarea = element<HTMLTextAreaElement>(fixture.nativeElement, 'textarea');
        const styles = vi.spyOn(window, 'getComputedStyle');
        replacement.setValue('Обновлённое значение');
        await fixture.whenStable();
        expect(styles.mock.calls.filter(([target]) => target === textarea)).toHaveLength(1);
        styles.mockClear();
        original.setValue('Устаревшее значение');
        await fixture.whenStable();
        expect(styles).not.toHaveBeenCalled();
        expect(textarea.value).toBe('Обновлённое значение');
    });

    it.each([
        { boxSizing: 'border-box', expectedHeight: '118px' },
        { boxSizing: 'content-box', expectedHeight: '100px' },
    ])('accounts for Textarea borders and padding with $boxSizing', async ({ boxSizing, expectedHeight }) => {
        const fixture = TestBed.createComponent(ReplaceableTextareaHost);
        await fixture.whenStable();
        const textarea = element<HTMLTextAreaElement>(fixture.nativeElement, 'textarea');
        Object.assign(textarea.style, {
            boxSizing, minHeight: '0px', lineHeight: '20px', paddingTop: '8px', paddingBottom: '8px',
            borderTopWidth: '1px', borderBottomWidth: '1px',
        });
        // jsdom has no layout. Use 100 px of text and 16 px of vertical padding.
        vi.spyOn(textarea, 'scrollHeight', 'get').mockReturnValue(116);
        fixture.componentInstance.control().setValue('Пять строк текста');
        await fixture.whenStable();
        expect(textarea.style.height).toBe(expectedHeight);
    });

    it.each([
        { minHeight: '0px', maxHeight: '70px', expectedHeight: '70px', overflow: 'auto' },
        { minHeight: '140px', maxHeight: '70px', expectedHeight: '140px', overflow: 'hidden' },
    ])('respects Textarea CSS limits of $minHeight and $maxHeight', async (bounds) => {
        const fixture = TestBed.createComponent(ReplaceableTextareaHost);
        await fixture.whenStable();
        const textarea = element<HTMLTextAreaElement>(fixture.nativeElement, 'textarea');
        Object.assign(textarea.style, {
            boxSizing: 'content-box', padding: '0px', minHeight: bounds.minHeight, maxHeight: bounds.maxHeight,
        });
        vi.spyOn(textarea, 'scrollHeight', 'get').mockReturnValue(100);
        fixture.componentInstance.control().setValue('Текст с ограничениями высоты');
        await fixture.whenStable();
        expect(textarea.style.height).toBe(bounds.expectedHeight);
        expect(textarea.style.overflowY).toBe(bounds.overflow);
    });

    it('keeps percentage max-height values relative for Textarea', async () => {
        const fixture = TestBed.createComponent(ReplaceableTextareaHost);
        await fixture.whenStable();
        const textarea = element<HTMLTextAreaElement>(fixture.nativeElement, 'textarea');
        Object.assign(textarea.style, { boxSizing: 'content-box', padding: '0px', minHeight: '0px', maxHeight: '50%' });
        vi.spyOn(textarea, 'scrollHeight', 'get').mockReturnValue(100);
        fixture.componentInstance.control().setValue('Текст в контейнере с относительной высотой');
        await fixture.whenStable();
        // Let the browser resolve the relative limit. Automatic scrolling keeps the text accessible
        // if the actual height falls below the required 100 px.
        expect(textarea.style.height).toBe('100px');
        expect(textarea.style.overflowY).toBe('auto');
    });

    it('transfers form semantics to the replacement inner element', async () => {
        const fixture = TestBed.createComponent(ChangingControlHost);
        await fixture.whenStable();
        const first = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(first.id).toBe('account-control');
        fixture.debugElement.query(By.directive(ChangingControl)).injector.get(ChangingControl).first.set(false);
        await fixture.whenStable();
        const replacement = element<HTMLInputElement>(fixture.nativeElement, 'input');
        expect(replacement).not.toBe(first);
        expect(replacement.id).toBe('account-control');
        expect(replacement.getAttribute('aria-describedby')).toBe('second-help form-help');
        expect(first.id).toBe('original-first');
        expect(first.getAttribute('aria-describedby')).toBe('first-help');
    });

    it('keeps the page locked when the first of two dialogs closes', () => {
        vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(2000);
        vi.spyOn(window, 'scroll').mockImplementation(() => undefined);
        const service = TestBed.inject(UiDialogService);
        const first = service.open(ModalContent, { autoFocus: false });
        const second = service.open(ModalContent, { autoFocus: false });
        /**
         * Check that the shared helper or CDK locks the document's actual scroll container. Body
         * should no longer add a scroll ancestor for sticky elements.
         */
        const isLocked = (): boolean => document.documentElement.style.overflow === 'hidden'
            || document.documentElement.classList.contains('cdk-global-scrollblock');
        try {
            expect(isLocked()).toBe(true);
            first.dispose();
            expect(isLocked()).toBe(true);
            second.dispose();
            expect(isLocked()).toBe(false);
        } finally {
            first.dispose();
            second.dispose();
        }
    });
});
