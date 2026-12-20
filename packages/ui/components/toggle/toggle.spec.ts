import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { FormField, disabled, form } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';
import {
    UiFormControlDirective,
    UiFormDescriptionComponent,
    UiFormItemComponent,
    UiFormLabelDirective,
} from '@ui/components/form';
import { UiToggleComponent, toggleVariants } from '@ui/components/toggle';
import { UiToggleGroupComponent, UiToggleGroupItemComponent } from '@ui/components/toggle-group';

/**
 * Compare native toggles with different labels in an Angular template. A nested span
 * exposes duplicate toggles from click bubbling.
 */
@Component({
    imports: [UiToggleComponent],
    template: `
        <form (submit)="onSubmit($event)">
            <button
                uiToggle
                id="native-toggle"
                type="submit"
                name="formatting"
                value="bold"
                [(pressed)]="pressed"
                (click)="onNativeClick($event)"
                [disabled]="disabled()"
                aria-label="Полужирный"
            >
                <span>Полужирный</span>
            </button>
            <button
                uiToggle
                id="labelled-toggle"
                defaultPressed
                aria-label="Закладка"
                aria-labelledby="toggle-label"
                aria-describedby="toggle-hint"
            >
                <span>Закладка</span>
            </button>
            <fieldset [disabled]="locked()">
                <button uiToggle id="locked-toggle">Заблокирован</button>
            </fieldset>
        </form>
        <label id="toggle-label" for="labelled-toggle">Закладка</label>
        <p id="toggle-hint">Сохранить страницу</p>
    `,
})
class NativeToggleHost {
    readonly pressed = signal(false);
    readonly cancelClick = signal(false);
    readonly disabled = signal(false);
    readonly locked = signal(true);
    readonly submitted = signal(0);

    /**
     * Cancels a click only when requested. Returning false from a template listener would
     * also cancel the event, including in the ordinary activation test.
     */
    onNativeClick(event: MouseEvent): void {
        if (this.cancelClick()) {
            event.preventDefault();
        }
    }

    /**
     * Record unintentional submissions while preventing navigation away from the test page.
     */
    onSubmit(event: Event): void {
        event.preventDefault();
        this.submitted.update((value) => value + 1);
    }
}

/**
 * Exercise deferred blur updates, repeated reset, and Signal Forms integration. Deliberately set
 * defaultPressed to conflict with the form's false value to verify precedence.
 */
@Component({
    imports: [UiToggleComponent, ReactiveFormsModule, FormField],
    template: `
        <button uiToggle id="reactive-toggle" defaultPressed [formControl]="control">Избранное</button>
        <button uiToggle id="signal-toggle" defaultPressed [formField]="fields.pinned">Закрепить</button>
    `,
})
class FormsToggleHost {
    readonly control = new FormControl(false, { nonNullable: true, updateOn: 'blur' });
    readonly preferences = signal({ pinned: false });
    readonly locked = signal(false);
    readonly fields = form(this.preferences, (path) => {
        disabled(path.pinned, () => this.locked());
    });
}

/**
 * Check that the label and description reach the focusable inner button.
 */
@Component({
    imports: [
        UiToggleComponent,
        ReactiveFormsModule,
        UiFormItemComponent,
        UiFormControlDirective,
        UiFormLabelDirective,
        UiFormDescriptionComponent,
    ],
    template: `
        <ui-form-item>
            <label uiFormLabel>Избранное</label>
            <button uiToggle uiFormControl [formControl]="control" aria-describedby="extra-hint">Выбрать</button>
            <ui-form-description>Добавить в избранное</ui-form-description>
        </ui-form-item>
        <p id="extra-hint">Не меняет доступность документа</p>
    `,
})
class DescribedToggleHost {
    readonly control = new FormControl(false, { nonNullable: true });
}

/**
 * Use the shared Toggle factory in an existing group while preserving its own selection.
 */
@Component({
    imports: [UiToggleGroupComponent, UiToggleGroupItemComponent],
    template: `
        <ui-toggle-group type="multiple" variant="outline" [defaultValue]="['email']">
            <ui-toggle-group-item value="email">Почта</ui-toggle-group-item>
            <ui-toggle-group-item value="webhook">Webhook</ui-toggle-group-item>
        </ui-toggle-group>
    `,
})
class ToggleGroupHost {}

/**
 * Find a required element and report missing markup without casting null.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const result = root.querySelector<T>(selector);
    if (!result) {
        throw new Error(`No Toggle element matches ${selector}.`);
    }
    return result;
}

describe('Toggle semantics, interaction, and forms', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it('uses a single native button and omits its value from form submissions', async () => {
        const fixture = TestBed.createComponent(NativeToggleHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = element<HTMLButtonElement>(root, '#native-toggle');
        expect(button.querySelector('button')).toBeNull();
        expect(button.type).toBe('button');
        expect(button.getAttribute('data-slot')).toBe('toggle');
        expect(button.getAttribute('aria-pressed')).toBe('false');
        element(root, '#native-toggle span').click();
        await fixture.whenStable();
        expect(fixture.componentInstance.pressed()).toBe(true);
        expect(button.getAttribute('aria-pressed')).toBe('true');
        expect(button.hasAttribute('data-pressed')).toBe(true);
        expect(fixture.componentInstance.submitted()).toBe(0);
        expect(new FormData(element<HTMLFormElement>(root, 'form')).has('formatting')).toBe(false);
    });

    it('toggles the labelled button exactly once and forwards its ID and ARIA attributes to the button', async () => {
        const fixture = TestBed.createComponent(NativeToggleHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = element<HTMLButtonElement>(root, '#labelled-toggle');
        expect(button.tagName).toBe('BUTTON');
        expect(root.querySelectorAll('#labelled-toggle')).toHaveLength(1);
        expect(button.getAttribute('aria-label')).toBe('Закладка');
        expect(button.getAttribute('aria-labelledby')).toBe('toggle-label');
        expect(button.getAttribute('aria-describedby')).toBe('toggle-hint');
        expect(button.getAttribute('aria-pressed')).toBe('true');
        element(root, '#labelled-toggle span').click();
        await fixture.whenStable();
        expect(button.getAttribute('aria-pressed')).toBe('false');
        element<HTMLLabelElement>(root, 'label[for="labelled-toggle"]').click();
        await fixture.whenStable();
        expect(button.getAttribute('aria-pressed')).toBe('true');
    });

    it('respects external false and applies defaultPressed only once', async () => {
        const fixture = TestBed.createComponent(UiToggleComponent);
        fixture.componentRef.setInput('pressed', false);
        fixture.componentRef.setInput('defaultPressed', true);
        await fixture.whenStable();
        const button: HTMLButtonElement = fixture.nativeElement;
        expect(button.getAttribute('aria-pressed')).toBe('false');
        button.click();
        await fixture.whenStable();
        fixture.componentRef.setInput('defaultPressed', false);
        await fixture.whenStable();
        expect(fixture.componentInstance.pressed()).toBe(true);
        fixture.componentRef.setInput('pressed', true);
        await fixture.whenStable();
        fixture.componentRef.setInput('pressed', false);
        await fixture.whenStable();
        expect(button.getAttribute('aria-pressed')).toBe('false');
    });

    it('cancels a request before notifying the form and accepts the next press', async () => {
        const fixture = TestBed.createComponent(UiToggleComponent);
        await fixture.whenStable();
        const component = fixture.componentInstance;
        const change = vi.fn();
        component.registerOnChange(change);
        const cancel = component.pressedChangeDetails.subscribe((details) => {
            expect(details.pressed).toBe(true);
            expect(details.event.type).toBe('click');
            details.cancel();
            expect(details.isCanceled).toBe(true);
        });
        const button: HTMLButtonElement = fixture.nativeElement;
        button.click();
        await fixture.whenStable();
        expect(component.pressed()).toBe(false);
        expect(change).not.toHaveBeenCalled();
        cancel.unsubscribe();
        button.click();
        await fixture.whenStable();
        expect(component.pressed()).toBe(true);
        expect(change).toHaveBeenCalledExactlyOnceWith(true);
    });

    it('lets the Angular template cancel activation before updating the bound value', async () => {
        const fixture = TestBed.createComponent(NativeToggleHost);
        fixture.componentInstance.cancelClick.set(true);
        await fixture.whenStable();
        const button = element<HTMLButtonElement>(fixture.nativeElement, '#native-toggle');
        button.click();
        await fixture.whenStable();
        expect(fixture.componentInstance.pressed()).toBe(false);
        expect(button.getAttribute('aria-pressed')).toBe('false');
    });

    it('honors preventDefault on the original event', async () => {
        const fixture = TestBed.createComponent(UiToggleComponent);
        await fixture.whenStable();
        const button: HTMLButtonElement = fixture.nativeElement;
        const event = new MouseEvent('click', { bubbles: true, cancelable: true });
        event.preventDefault();
        button.dispatchEvent(event);
        await fixture.whenStable();
        expect(fixture.componentInstance.pressed()).toBe(false);
    });

    it('blocks synthetic clicks inside a disabled fieldset', async () => {
        const fixture = TestBed.createComponent(NativeToggleHost);
        await fixture.whenStable();
        const button = element<HTMLButtonElement>(fixture.nativeElement, '#locked-toggle');
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await fixture.whenStable();
        expect(button.getAttribute('aria-pressed')).toBe('false');
        fixture.componentInstance.locked.set(false);
        await fixture.whenStable();
        button.click();
        await fixture.whenStable();
        expect(button.getAttribute('aria-pressed')).toBe('true');
    });

    it('combines disabled state from the form and component input', async () => {
        const fixture = TestBed.createComponent(NativeToggleHost);
        fixture.componentInstance.disabled.set(true);
        await fixture.whenStable();
        const button = element<HTMLButtonElement>(fixture.nativeElement, '#native-toggle');
        const toggle = fixture.debugElement.query(By.css('#native-toggle')).injector.get(UiToggleComponent);
        toggle.setDisabledState(true);
        toggle.setDisabledState(false);
        button.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await fixture.whenStable();
        expect(button.disabled).toBe(true);
        expect(fixture.componentInstance.pressed()).toBe(false);
        fixture.componentInstance.disabled.set(false);
        await fixture.whenStable();
        expect(button.disabled).toBe(false);
    });

    it('normalizes the CVA value without writing back or emitting a user event', async () => {
        const fixture = TestBed.createComponent(UiToggleComponent);
        await fixture.whenStable();
        const component = fixture.componentInstance;
        const change = vi.fn();
        const details = vi.fn();
        component.registerOnChange(change);
        component.pressedChangeDetails.subscribe(details);
        for (const value of [null, undefined, 'false', 'true', 1, {}, false]) {
            component.writeValue(value);
            expect(component.pressed()).toBe(false);
        }
        component.writeValue(true);
        await fixture.whenStable();
        expect(component.pressed()).toBe(true);
        expect(change).not.toHaveBeenCalled();
        expect(details).not.toHaveBeenCalled();
    });

    it('commits on blur during each visit, including after reset', async () => {
        const fixture = TestBed.createComponent(FormsToggleHost);
        await fixture.whenStable();
        const button = element<HTMLButtonElement>(fixture.nativeElement, '#reactive-toggle');
        const control = fixture.componentInstance.control;
        expect(button.getAttribute('aria-pressed')).toBe('false');
        for (let iteration = 0; iteration < 2; iteration++) {
            button.click();
            await fixture.whenStable();
            expect(control.value).toBe(false);
            expect(control.touched).toBe(false);
            button.dispatchEvent(new FocusEvent('blur'));
            await fixture.whenStable();
            expect(control.value).toBe(true);
            expect(control.touched).toBe(true);
            control.reset();
            await fixture.whenStable();
            expect(button.getAttribute('aria-pressed')).toBe('false');
        }
    });

    it('syncs the value, touched state, disabled state, and programmatic reset with Signal Forms', async () => {
        const fixture = TestBed.createComponent(FormsToggleHost);
        await fixture.whenStable();
        const host = fixture.componentInstance;
        const button = element<HTMLButtonElement>(fixture.nativeElement, '#signal-toggle');
        expect(button.getAttribute('aria-pressed')).toBe('false');
        button.click();
        await fixture.whenStable();
        expect(host.preferences().pinned).toBe(true);
        button.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(host.fields.pinned().touched()).toBe(true);
        host.locked.set(true);
        await fixture.whenStable();
        expect(button.disabled).toBe(true);
        host.fields().reset({ pinned: false });
        await fixture.whenStable();
        expect(host.fields.pinned().touched()).toBe(false);
        expect(button.getAttribute('aria-pressed')).toBe('false');
        host.locked.set(false);
        await fixture.whenStable();
        expect(button.disabled).toBe(false);
    });

    it('links uiFormControl to the inner button without duplicate IDs', async () => {
        const fixture = TestBed.createComponent(DescribedToggleHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const button = element<HTMLButtonElement>(root, 'button');
        const label = element<HTMLLabelElement>(root, 'label');
        const description = element(root, '[data-slot="form-description"]');
        expect(label.htmlFor).toBe(button.id);
        expect(root.querySelectorAll(`[id="${button.id}"]`)).toHaveLength(1);
        expect(button.getAttribute('aria-describedby')?.split(' ')).toEqual(
            expect.arrayContaining([description.id, 'extra-hint']),
        );
        fixture.componentInstance.control.disable();
        await fixture.whenStable();
        expect(button.disabled).toBe(true);
    });

    it('focuses the inner button and clears touched state without changing selection', async () => {
        const fixture = TestBed.createComponent(UiToggleComponent);
        await fixture.whenStable();
        const button: HTMLButtonElement = fixture.nativeElement;
        const focus = vi.spyOn(button, 'focus');
        fixture.componentInstance.focus({ preventScroll: true });
        expect(focus).toHaveBeenCalledWith({ preventScroll: true });
        button.click();
        button.dispatchEvent(new FocusEvent('blur'));
        await fixture.whenStable();
        expect(fixture.componentInstance.touched()).toBe(true);
        fixture.componentInstance.reset();
        expect(fixture.componentInstance.touched()).toBe(false);
        expect(fixture.componentInstance.pressed()).toBe(true);
    });

    it('updates aria-invalid and forwards the custom class to the native button', async () => {
        const fixture = TestBed.createComponent(UiToggleComponent);
        fixture.componentRef.setInput('aria-invalid', 'grammar');
        fixture.componentRef.setInput('class', 'rounded-none h-12');
        await fixture.whenStable();
        const button: HTMLButtonElement = fixture.nativeElement;
        expect(button.getAttribute('aria-invalid')).toBe('grammar');
        expect(button.classList.contains('h-12')).toBe(true);
        expect(button.classList.contains('h-8')).toBe(false);
        fixture.componentRef.setInput('invalid', true);
        await fixture.whenStable();
        expect(button.getAttribute('aria-invalid')).toBe('true');
    });

    it('preserves independent multiple selection in an existing Toggle Group', async () => {
        const fixture = TestBed.createComponent(ToggleGroupHost);
        await fixture.whenStable();
        const buttons: NodeListOf<HTMLButtonElement> = fixture.nativeElement.querySelectorAll('button');
        expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
        buttons[1]?.click();
        await fixture.whenStable();
        expect(buttons[0]?.getAttribute('aria-pressed')).toBe('true');
        expect(buttons[1]?.getAttribute('aria-pressed')).toBe('true');
        const group = fixture.debugElement.query(By.directive(UiToggleGroupComponent))
            .componentInstance as UiToggleGroupComponent;
        expect(group.isPressed('email')).toBe(true);
        expect(group.isPressed('webhook')).toBe(true);
    });

    it('keeps shared factory sizing and prioritizes the custom background', () => {
        const compact = toggleVariants({ size: 'sm', variant: 'outline' });
        expect(compact.split(' ')).toEqual(expect.arrayContaining(['h-7', 'min-w-7', 'border-input']));
        const custom = toggleVariants({ pressed: true, className: 'bg-transparent h-12' }).split(' ');
        expect(custom).toContain('bg-transparent');
        expect(custom).not.toContain('bg-muted');
        expect(custom).not.toContain('h-8');
    });
});
