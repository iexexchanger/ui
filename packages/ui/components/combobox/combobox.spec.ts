import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, form } from '@angular/forms/signals';
import {
    UiComboboxComponent,
    UiComboboxInputComponent,
    UiComboboxContentComponent,
    UiComboboxListComponent,
    UiComboboxItemComponent,
    UiComboboxEmptyComponent,
    UiComboboxTriggerComponent,
    UiComboboxChipsComponent,
    UiComboboxChipsInputComponent,
    UiComboboxChipComponent,
} from '@ui/components/combobox';
import type { UiComboboxValue } from '@ui/components/combobox';
import { observeDomListeners, ResizeObserverProbe } from '../../../../tools/testing/dom-resources';

const parts = [
    UiComboboxComponent,
    UiComboboxInputComponent,
    UiComboboxContentComponent,
    UiComboboxListComponent,
    UiComboboxItemComponent,
    UiComboboxEmptyComponent,
    UiComboboxTriggerComponent,
];

/**
 * Mount a searchable list with a portal, hidden form field, and configurable states. Dispatch
 * events through native elements.
 */
@Component({
    imports: parts,
    template: `
        <form (reset)="cancelReset() ? $event.preventDefault() : null">
            <ui-combobox
                id="search"
                name="framework"
                [(value)]="value"
                [(open)]="open"
                [items]="items"
                [multiple]="multiple()"
                [required]="required()"
                [readonly]="readonly()"
                [disabled]="disabled()"
                autoHighlight
            >
                @if (popupInput()) {
                    <ui-combobox-trigger aria-label="Выбрать технологию" />
                } @else {
                    <ui-combobox-input aria-label="Технология" showClear />
                }
                <ui-combobox-content>
                    @if (popupInput()) {
                        <ui-combobox-input aria-label="Поиск в панели" [showTrigger]="false" />
                    }
                    <ui-combobox-empty>Ничего не найдено</ui-combobox-empty>
                    <ui-combobox-list>
                        @for (item of items; track item.value) {
                            <ui-combobox-item [value]="item.value" [disabled]="item.disabled">
                                {{ item.label }}
                            </ui-combobox-item>
                        }
                    </ui-combobox-list>
                </ui-combobox-content>
            </ui-combobox>
            <button type="reset">Сбросить</button>
        </form>
        <button id="outside-combo">После поля</button>
    `,
})
class ComboboxHost {
    readonly value = signal<UiComboboxValue>('angular');
    readonly open = signal<boolean | null>(false);
    readonly multiple = signal(false);
    readonly required = signal(false);
    readonly readonly = signal(false);
    readonly disabled = signal(false);
    readonly cancelReset = signal(false);
    readonly popupInput = signal(false);
    readonly items = [
        { value: 'angular', label: 'Angular', disabled: false },
        { value: 'legacy', label: 'Архив', disabled: true },
        { value: 'react', label: 'React', disabled: false },
        { value: 'vue', label: 'Vue', disabled: false },
    ];
}

/**
 * Use the same typed model for classic and signal-based forms.
 */
@Component({
    imports: [...parts, ReactiveFormsModule, FormField],
    template: `
        <ui-combobox [formControl]="control" [items]="items">
            <ui-combobox-input aria-label="Reactive" />
            <ui-combobox-content>
                <ui-combobox-list>
                    <ui-combobox-item value="a">A</ui-combobox-item>
                    <ui-combobox-item value="b">B</ui-combobox-item>
                </ui-combobox-list>
            </ui-combobox-content>
        </ui-combobox>
        <ui-combobox [formField]="fields.choice" [items]="items">
            <ui-combobox-input aria-label="Signal" />
        </ui-combobox>
    `,
})
class ComboboxFormsHost {
    readonly control = new FormControl<UiComboboxValue>('a');
    readonly data = signal<{ choice: UiComboboxValue }>({ choice: 'b' });
    readonly fields = form(this.data);
    readonly items = [
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
    ];
}

@Component({
    imports: parts,
    template: `
        <ui-combobox autoHighlight>
            <ui-combobox-input aria-label="Порядок вариантов" />
            <ui-combobox-content>
                <ui-combobox-list>
                    @for (item of items(); track item) {
                        <ui-combobox-item [value]="item" [label]="item">{{ item }}</ui-combobox-item>
                    }
                </ui-combobox-list>
            </ui-combobox-content>
        </ui-combobox>
    `,
})
class ComboboxReorderHost {
    readonly items = signal(['a', 'b', 'c']);
}

@Component({
    imports: [UiComboboxComponent, UiComboboxChipsComponent, UiComboboxChipComponent, UiComboboxChipsInputComponent],
    template: `
        <ui-combobox multiple [(value)]="value">
            <ui-combobox-chips>
                @for (entry of value(); track entry) {
                    <ui-combobox-chip [value]="entry">{{ entry }}</ui-combobox-chip>
                }
                <ui-combobox-chips-input aria-label="Новый элемент" />
            </ui-combobox-chips>
        </ui-combobox>
        <button id="after-chips">После меток</button>
    `,
})
class ComboboxChipsHost {
    readonly value = signal(['a', 'b']);
}

@Component({
    imports: [UiComboboxComponent, UiComboboxInputComponent],
    template: `
        <ui-combobox aria-describedby="root-help shared-help">
            <ui-combobox-input aria-describedby="input-help shared-help" />
        </ui-combobox>
        <p id="root-help">Описание выбора</p>
        <p id="shared-help">Общее описание</p>
        <p id="input-help">Описание ввода</p>
        <p id="form-help">Ошибка формы</p>
    `,
})
class ComboboxDescriptionHost {}

/**
 * Find a required native node and report its selector if composition fails.
 */
function element<T extends HTMLElement = HTMLElement>(selector: string): T {
    const target = document.querySelector<T>(selector);
    if (!target) {
        throw new Error(`No element matches ${selector}.`);
    }
    return target;
}

/**
 * Enter text through the same editing path as a user.
 */
function type(input: HTMLInputElement, text: string): void {
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Dispatch a cancelable key event to check IME and Tab handling independently.
 */
function key(input: HTMLElement, key: string, options: KeyboardEventInit = {}): KeyboardEvent {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...options });
    input.dispatchEvent(event);
    return event;
}

beforeEach(() => {
    ResizeObserverProbe.instances.length = 0;
    vi.stubGlobal('ResizeObserver', ResizeObserverProbe);
});
afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

describe('Combobox search and selection', () => {
    it('includes the field name and visible selection in the search button’s accessible name', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        fixture.componentInstance.popupInput.set(true);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('ui-combobox-trigger button');
        const labelledBy = trigger.getAttribute('aria-labelledby')?.split(/\s+/) ?? [];
        expect(labelledBy).toHaveLength(2);
        expect(labelledBy.map((id) => element(`#${id}`).textContent?.trim()))
            .toEqual(['Выбрать технологию', 'Angular']);
        expect(trigger.getAttribute('role')).toBeNull();

        fixture.componentInstance.value.set('react');
        await fixture.whenStable();
        expect(labelledBy.map((id) => element(`#${id}`).textContent?.trim()))
            .toEqual(['Выбрать технологию', 'React']);
        trigger.click();
        await fixture.whenStable();
        expect(element<HTMLInputElement>('input[role="combobox"]').getAttribute('aria-label'))
            .toBe('Поиск в панели');
        expect(fixture.componentInstance.open()).toBe(true);
    });

    it('shows the selected label before opening and keeps the query empty', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        expect(input.value).toBe('Angular');
        input.focus();
        type(input, 'Re');
        await fixture.whenStable();
        expect(element('[role="listbox"] ui-combobox-item').style.display).toBe('none');
        type(input, '');
        await fixture.whenStable();
        expect(input.value).toBe('');
        expect(element('[role="listbox"]').textContent).toContain('Angular');
        key(input, 'Escape');
        await fixture.whenStable();
        expect(input.value).toBe('Angular');
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('selects with Enter from the input, skips disabled options, and retains the filter on exit', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        input.focus();
        await fixture.whenStable();
        key(input, 'ArrowDown');
        await fixture.whenStable();
        expect(document.activeElement).toBe(input);
        expect(element(`#${input.getAttribute('aria-activedescendant')}`).textContent).toContain('React');
        type(input, 'Vue');
        await fixture.whenStable();
        const list = element('[role="listbox"]');
        key(input, 'Enter');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('vue');
        expect(fixture.componentInstance.open()).toBe(false);
        expect(input.value).toBe('Vue');
        expect(list.querySelector<HTMLElement>('ui-combobox-item')?.style.display).toBe('none');
        expect(document.activeElement).toBe(input);
    });

    it('toggles through a real button and stays closed after Escape', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        fixture.componentInstance.value.set(null);
        await fixture.whenStable();
        const button = element<HTMLButtonElement>('button[aria-label="Показать варианты"]');
        button.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(true);
        button.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
        button.click();
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        key(input, 'Escape');
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('leaves ongoing IME composition and Tab untouched', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        input.focus();
        await fixture.whenStable();
        expect(key(input, 'Enter', { isComposing: true }).defaultPrevented).toBe(false);
        expect(fixture.componentInstance.open()).toBe(true);
        expect(key(input, 'Tab').defaultPrevented).toBe(false);
        await fixture.whenStable();
        expect(fixture.componentInstance.open()).toBe(false);
    });

    it('supports multiple selection, Backspace, and clearing without mutating the source array', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        const initial = ['angular', 'react'];
        fixture.componentInstance.multiple.set(true);
        fixture.componentInstance.value.set(initial);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        key(input, 'Backspace');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual(['angular']);
        expect(initial).toEqual(['angular', 'react']);
        element<HTMLButtonElement>('button[aria-label="Очистить выбор"]').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual([]);
    });

    it('respects readonly and disabled states and integrates required validation with the native form', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        fixture.componentInstance.required.set(true);
        fixture.componentInstance.value.set(null);
        await fixture.whenStable();
        const root = fixture.debugElement
            .query(By.directive(UiComboboxComponent))
            .injector.get(UiComboboxComponent);
        expect(element<HTMLFormElement>('form').checkValidity()).toBe(false);
        root.selectValue('angular');
        await fixture.whenStable();
        expect(element<HTMLFormElement>('form').checkValidity()).toBe(true);
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        root.selectValue('react');
        root.clearSelection();
        expect(fixture.componentInstance.value()).toBe('angular');
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        expect(element<HTMLInputElement>('input[role="combobox"]').disabled).toBe(true);
        expect(new FormData(element<HTMLFormElement>('form')).has('framework')).toBe(false);
    });

    it('resets through the native form and honors cancellation', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        await fixture.whenStable();
        const root = fixture.debugElement
            .query(By.directive(UiComboboxComponent))
            .injector.get(UiComboboxComponent);
        root.selectValue('vue');
        await fixture.whenStable();
        fixture.componentInstance.cancelReset.set(true);
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('vue');
        fixture.componentInstance.cancelReset.set(false);
        element<HTMLFormElement>('form').reset();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('angular');
        expect(element<HTMLInputElement>('input[role="combobox"]').value).toBe('Angular');
    });

    it('keeps the external anchor while searching inside the panel and restores focus to it', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        fixture.componentInstance.popupInput.set(true);
        await fixture.whenStable();
        const trigger = element<HTMLButtonElement>('[data-slot="combobox-trigger"] button');
        trigger.click();
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        expect(document.activeElement).toBe(input);
        expect(trigger.id).toBe('search');
        expect(input.id).toBe('search-search');
        expect(document.querySelectorAll('#search')).toHaveLength(1);
        const controls = trigger.getAttribute('aria-controls');
        expect(controls).not.toBeNull();
        expect(document.getElementById(controls!)?.getAttribute('role')).toBe('listbox');
        expect(input.getAttribute('aria-controls')).toBe(controls);
        const root = fixture.debugElement
            .query(By.directive(UiComboboxComponent))
            .injector.get(UiComboboxComponent);
        expect(root.getTriggerElement()).toBe(trigger);
        type(input, 'Vue');
        await fixture.whenStable();
        key(input, 'Enter');
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toBe('vue');
        expect(document.activeElement).toBe(trigger);
        expect(trigger.getAttribute('aria-controls')).toBeNull();
    });

    it('syncs the value with both Angular Forms APIs', async () => {
        const fixture = TestBed.createComponent(ComboboxFormsHost);
        await fixture.whenStable();
        const roots = fixture.debugElement
            .queryAll(By.directive(UiComboboxComponent))
            .map((node) => node.injector.get(UiComboboxComponent));
        roots[0]!.selectValue('b');
        roots[1]!.selectValue('a');
        await fixture.whenStable();
        expect(fixture.componentInstance.control.value).toBe('b');
        expect(fixture.componentInstance.data().choice).toBe('a');
        fixture.componentInstance.control.reset('a');
        await fixture.whenStable();
        expect(element<HTMLInputElement>('input[aria-label="Reactive"]').value).toBe('A');
    });

    it('releases the panel, observers, and global listeners on destroy', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        await fixture.whenStable();
        const listeners = observeDomListeners(document, ['focusin']);
        element<HTMLInputElement>('input[role="combobox"]').focus();
        await fixture.whenStable();
        expect(document.querySelector('[data-ui-combobox-overlay]')).not.toBeNull();
        fixture.destroy();
        expect(document.querySelector('[data-ui-combobox-overlay]')).toBeNull();
        expect(listeners.remaining()).toEqual([]);
        expect(ResizeObserverProbe.instances.every((observer) => observer.targets.size === 0)).toBe(true);
        listeners.restore();
    });

    it('follows reordered DOM nodes with stable track keys for arrow keys, Home, and End', async () => {
        const fixture = TestBed.createComponent(ComboboxReorderHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        input.focus();
        await fixture.whenStable();
        fixture.componentInstance.items.set(['c', 'a', 'b']);
        await fixture.whenStable();
        key(input, 'ArrowDown');
        await fixture.whenStable();
        expect(element(`#${input.getAttribute('aria-activedescendant')}`).textContent?.trim()).toBe('b');
        const highlighted = element<HTMLButtonElement>(`#${input.getAttribute('aria-activedescendant')}`);
        highlighted.focus();
        key(highlighted, 'Home');
        await fixture.whenStable();
        expect(document.activeElement?.textContent?.trim()).toBe('c');
        key(document.activeElement as HTMLElement, 'End');
        await fixture.whenStable();
        expect(document.activeElement?.textContent?.trim()).toBe('b');
    });

    it('focuses the input before removing the selected tag', async () => {
        const fixture = TestBed.createComponent(ComboboxChipsHost);
        await fixture.whenStable();
        const remove = element<HTMLButtonElement>('ui-combobox-chip button');
        const input = element<HTMLInputElement>('input[role="combobox"]');
        remove.focus();
        remove.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.value()).toEqual(['b']);
        expect(remove.isConnected).toBe(false);
        expect(document.activeElement).toBe(input);
        expect(element<HTMLElement>('ui-combobox').getAttribute('data-state')).toBe('closed');
    });

    it('deduplicates descriptions from the root, input, and form', async () => {
        const fixture = TestBed.createComponent(ComboboxDescriptionHost);
        await fixture.whenStable();
        const root = fixture.debugElement.query(By.directive(UiComboboxComponent)).componentInstance as UiComboboxComponent;
        root.setUiFormControlState({ id: 'field-id', labelledBy: null, describedBy: 'form-help shared-help', invalid: true, required: false, disabled: false });
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        expect(input.getAttribute('aria-describedby')).toBe('input-help shared-help root-help form-help');
        root.setUiFormControlState(null);
        await fixture.whenStable();
        expect(input.getAttribute('aria-describedby')).toBe('input-help shared-help root-help');
    });

    it('links the field and button via aria-controls only to the active mounted list', async () => {
        const fixture = TestBed.createComponent(ComboboxHost);
        fixture.componentInstance.value.set(null);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        const trigger = element<HTMLButtonElement>('button[aria-label="Показать варианты"]');
        expect(input.getAttribute('aria-controls')).toBeNull();
        expect(trigger.getAttribute('aria-controls')).toBeNull();
        input.focus();
        await fixture.whenStable();
        const list = element<HTMLElement>('[role="listbox"]');
        expect(input.getAttribute('aria-controls')).toBe(list.id);
        expect(trigger.getAttribute('aria-controls')).toBe(list.id);
        key(input, 'Escape');
        await fixture.whenStable();
        // The list remains mounted for the exit animation, but the field no longer controls it.
        expect(list.isConnected).toBe(true);
        expect(input.getAttribute('aria-controls')).toBeNull();
        expect(trigger.getAttribute('aria-controls')).toBeNull();
    });

    it('omits ARIA references on chips when opening without a list portal', async () => {
        const fixture = TestBed.createComponent(ComboboxChipsHost);
        await fixture.whenStable();
        const input = element<HTMLInputElement>('input[role="combobox"]');
        expect(input.getAttribute('aria-controls')).toBeNull();
        input.focus();
        await fixture.whenStable();
        expect(input.getAttribute('aria-expanded')).toBe('true');
        expect(input.getAttribute('aria-controls')).toBeNull();
    });
});
