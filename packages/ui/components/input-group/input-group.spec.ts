import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { UiFormControlDirective, UiFormItemComponent } from '@ui/components/form';
import {
    UiInputGroupAddonComponent,
    UiInputGroupButtonDirective,
    UiInputGroupComponent,
    UiInputGroupInputDirective,
    UiInputGroupTextComponent,
    UiInputGroupTextareaDirective,
    inputGroupAddonVariants,
    inputGroupButtonVariants,
} from '@ui/components/input-group';
import type { UiInputGroupAddonAlign } from '@ui/components/input-group';

/**
 * Combine native fields, actions, and nested groups. Typed FormControl instances use the native
 * Angular Forms adapters.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiInputGroupComponent,
        UiInputGroupAddonComponent,
        UiInputGroupInputDirective,
        UiInputGroupTextareaDirective,
        UiInputGroupButtonDirective,
        UiInputGroupTextComponent,
    ],
    template: `
        <button id="outside" type="button">Вне группы</button>
        <form (submit)="onSubmit($event)">
            <label for="name">Имя</label>
            <ui-input-group id="main" aria-label="Параметры имени">
                <input
                    uiInputGroupInput
                    id="name"
                    name="name"
                    [formControl]="name"
                    autocomplete="name"
                    [readonly]="readonly()"
                    aria-describedby="hint"
                    [attr.aria-invalid]="invalid() ? 'true' : null"
                />
                <ui-input-group-addon id="prefix" [align]="align()" (click)="onAddonClick($event)">
                    <span uiInputGroupText id="hint">Подпись</span>
                    <button
                        uiInputGroupButton
                        id="action"
                        (click)="actions = actions + 1"
                        [disabled]="blocked()"
                    >
                        Действие
                    </button>
                    <button uiInputGroupButton id="submit" type="submit">Отправить</button>
                    <a
                        uiInputGroupButton
                        id="link"
                        href="#destination"
                        tabindex="2"
                        [disabled]="blocked()"
                        (click)="onLink($event)"
                    >
                        <span>Ссылка</span>
                    </a>
                    <label for="external" id="external-label">Внешняя подпись</label>
                    <span role="button" tabindex="0" id="custom-action">Собственное действие</span>
                </ui-input-group-addon>
            </ui-input-group>
        </form>
        <input id="external" />
        <div uiInputGroup id="multiline">
            <textarea
                uiInputGroupTextarea
                id="comment"
                [formControl]="comment"
                aria-label="Комментарий"
            ></textarea>
            <div uiInputGroupAddon align="block-end" id="footer"><span uiInputGroupText>Статус</span></div>
        </div>
        <ui-input-group id="custom">
            <textarea data-slot="input-group-control" id="custom-control"></textarea>
            <ui-input-group-addon id="custom-addon" align="block-start">Редактор</ui-input-group-addon>
        </ui-input-group>
        <fieldset [disabled]="fieldsetDisabled()">
            <ui-input-group>
                <input uiInputGroupInput id="fieldset-input" />
                <ui-input-group-addon id="fieldset-addon">
                    Текст
                    <button uiInputGroupButton id="fieldset-button" (click)="actions = actions + 1">
                        Действие
                    </button>
                </ui-input-group-addon>
            </ui-input-group>
        </fieldset>
        <ui-input-group id="outer">
            <input uiInputGroupInput id="outer-control" />
            <ui-input-group-addon id="outer-addon" align="block-end">
                <ui-input-group>
                    <input uiInputGroupInput id="inner-control" />
                    <ui-input-group-addon id="inner-addon">Внутри</ui-input-group-addon>
                </ui-input-group>
                <span id="outer-text">Снаружи</span>
            </ui-input-group-addon>
        </ui-input-group>
        <ui-input-group>
            <input uiInputGroupInput id="amount" type="number" [formControl]="amount" />
        </ui-input-group>
    `,
})
class InputGroupTestHost {
    readonly name = new FormControl('Анна', { nonNullable: true });
    readonly comment = new FormControl('Комментарий', { nonNullable: true });
    readonly amount = new FormControl<number | null>(5);
    readonly align = signal<UiInputGroupAddonAlign>('inline-start');
    readonly blocked = signal(false);
    readonly readonly = signal(false);
    readonly invalid = signal(false);
    readonly cancelAddon = signal(false);
    readonly fieldsetDisabled = signal(false);
    actions = 0;
    submissions = 0;
    links = 0;

    /**
     * Prevent default form navigation and count actual submissions to distinguish a regular button
     * from an explicit submit button.
     */
    onSubmit(event: Event): void {
        event.preventDefault();
        this.submissions += 1;
    }

    /**
     * Simulate a consumer canceling the add-on's default action. Built-in focus delegation must
     * respect preventDefault.
     */
    onAddonClick(event: Event): void {
        if (this.cancelAddon()) {
            event.preventDefault();
        }
    }

    /**
     * Count allowed link actions without navigating the test page. Disabled links must never invoke
     * this handler.
     */
    onLink(event: Event): void {
        event.preventDefault();
        this.links += 1;
    }
}

/**
 * Combine a details field with the form state directive. UiFormControl sets its own data-slot on
 * the same element. The group's independent marker must survive on inputs and textareas so the
 * border reflects focus and disabled state.
 */
@Component({
    imports: [
        ReactiveFormsModule,
        UiInputGroupComponent,
        UiInputGroupInputDirective,
        UiInputGroupTextareaDirective,
        UiInputGroupAddonComponent,
        UiFormItemComponent,
        UiFormControlDirective,
    ],
    template: `
        <ui-form-item>
            <ui-input-group id="form-input-group">
                <input uiInputGroupInput uiFormControl [formControl]="name" />
                <ui-input-group-addon>Имя</ui-input-group-addon>
            </ui-input-group>
        </ui-form-item>
        <ui-form-item>
            <ui-input-group id="form-textarea-group">
                <textarea uiInputGroupTextarea uiFormControl [formControl]="comment"></textarea>
                <ui-input-group-addon align="block-end">Комментарий</ui-input-group-addon>
            </ui-input-group>
        </ui-form-item>
    `,
})
class InputGroupFormTestHost {
    readonly name = new FormControl('Анна', { nonNullable: true });
    readonly comment = new FormControl('Комментарий', { nonNullable: true });
}

/**
 * Find a required template element and verify that it exists.
 *
 * @param root Test component's root DOM node.
 * @param selector Selector for a known template element.
 * @returns The element typed according to its native tag.
 */
function element<T extends HTMLElement>(root: HTMLElement, selector: string): T {
    const found = root.querySelector<T>(selector);
    if (!found) {
        throw new Error(`No element matches ${selector}.`);
    }
    return found;
}

describe('Input Group native composition and focus', () => {
    afterEach(() => {
        TestBed.resetTestingModule();
        vi.restoreAllMocks();
    });

    it.each([
        { groupId: '#form-input-group', controlName: 'name' as const },
        { groupId: '#form-textarea-group', controlName: 'comment' as const },
    ])('preserves focus and disabled state on $controlName with uiFormControl', async ({ groupId, controlName }) => {
        const fixture = TestBed.createComponent(InputGroupFormTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const group = element(root, groupId);
        const control = element<HTMLInputElement | HTMLTextAreaElement>(group, 'input, textarea');
        const addon = element(group, 'ui-input-group-addon');
        const formControl = fixture.componentInstance[controlName];

        expect(control.getAttribute('data-slot')).toBe('form-control-input');
        expect(control.hasAttribute('data-input-group-control')).toBe(true);

        addon.click();

        expect(root.ownerDocument.activeElement).toBe(control);
        expect(control.matches('[data-input-group-control]:focus')).toBe(true);

        formControl.disable();
        await fixture.whenStable();

        expect(control.matches('[data-input-group-control]:disabled')).toBe(true);
        expect(control.getAttribute('data-disabled')).toBe('true');

        formControl.enable();
        await fixture.whenStable();

        expect(control.disabled).toBe(false);
        expect(control.hasAttribute('data-input-group-control')).toBe(true);
    });

    it('repositions only the add-on while preserving semantics and DOM order', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const group = element(root, '#main');
        const input = element<HTMLInputElement>(root, '#name');
        expect(group.getAttribute('role')).toBe('group');
        expect(group.getAttribute('aria-label')).toBe('Параметры имени');
        expect(group.children[0]).toBe(input);
        expect(input.getAttribute('data-slot')).toBe('input-group-control');
        expect(input.name).toBe('name');
        expect(input.autocomplete).toBe('name');
        expect(input.getAttribute('aria-describedby')).toBe('hint');
        expect(element(root, 'label[for="name"]')).toBeTruthy();
        fixture.componentInstance.align.set('block-start');
        fixture.componentInstance.invalid.set(true);
        await fixture.whenStable();
        expect(element(root, '#prefix').getAttribute('data-align')).toBe('block-start');
        expect(group.children[0]).toBe(input);
        expect(input.getAttribute('aria-invalid')).toBe('true');
    });

    it('handles user input, programmatic values, reset, and disabled state through Angular Forms', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const input = element<HTMLInputElement>(root, '#name');
        input.value = 'Мария';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(fixture.componentInstance.name.value).toBe('Мария');
        fixture.componentInstance.name.setValue('Ольга');
        expect(input.value).toBe('Ольга');
        fixture.componentInstance.name.disable();
        expect(input.disabled).toBe(true);
        fixture.componentInstance.name.enable();
        fixture.componentInstance.name.reset();
        expect(input.disabled).toBe(false);
        expect(input.value).toBe('Анна');
        input.dispatchEvent(new Event('blur'));
        expect(fixture.componentInstance.name.touched).toBe(true);
    });

    it('supports textareas and number inputs without a second value accessor', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const textarea = element<HTMLTextAreaElement>(root, '#comment');
        textarea.value = 'Новая строка\nЕщё одна';
        textarea.dispatchEvent(new Event('input', { bubbles: true }));
        expect(fixture.componentInstance.comment.value).toBe('Новая строка\nЕщё одна');
        const input = element<HTMLInputElement>(root, '#amount');
        input.value = '12.5';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(fixture.componentInstance.amount.value).toBe(12.5);
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        expect(fixture.componentInstance.amount.value).toBeNull();
    });

    it('focuses inputs, textareas, and custom controls when the add-on is pressed', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        for (const [addon, control] of [
            ['#hint', '#name'],
            ['#footer', '#comment'],
            ['#custom-addon', '#custom-control'],
        ]) {
            element(root, addon).click();
            expect(document.activeElement).toBe(element(root, control));
        }
    });

    it('leaves focus on interactive elements inside the add-on', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const focus = vi.spyOn(element(root, '#name'), 'focus');
        for (const selector of ['#action', '#link span', '#external-label', '#custom-action']) {
            element(root, selector).click();
        }
        expect(focus).not.toHaveBeenCalled();
        expect(fixture.componentInstance.actions).toBe(1);
        expect(fixture.componentInstance.links).toBe(1);
    });

    it('honors a consumer\'s preventDefault before delegating focus', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        fixture.componentInstance.cancelAddon.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        element(root, '#outside').focus();
        element(root, '#hint').click();
        expect(document.activeElement).toBe(element(root, '#outside'));
    });

    it('skips disabled fields but allows focus on readonly fields', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const focus = vi.spyOn(element(root, '#name'), 'focus');
        fixture.componentInstance.name.disable();
        element(root, '#hint').click();
        expect(focus).not.toHaveBeenCalled();
        fixture.componentInstance.name.enable();
        fixture.componentInstance.readonly.set(true);
        await fixture.whenStable();
        element(root, '#hint').click();
        expect(focus).toHaveBeenCalledOnce();
    });

    it('respects disabled fieldsets even for programmatic button actions', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        fixture.componentInstance.fieldsetDisabled.set(true);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const focus = vi.spyOn(element(root, '#fieldset-input'), 'focus');
        element(root, '#fieldset-addon').click();
        element(root, '#fieldset-button').dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true }),
        );
        expect(focus).not.toHaveBeenCalled();
        expect(fixture.componentInstance.actions).toBe(0);
    });

    it('isolates focus delegation in nested groups', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        element(root, '#inner-addon').click();
        expect(document.activeElement).toBe(element(root, '#inner-control'));
        element(root, '#outer-text').click();
        expect(document.activeElement).toBe(element(root, '#outer-control'));
    });

    it('removes the add-on handler on component teardown', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const addon = element(root, '#hint');
        const focus = vi.spyOn(element(root, '#name'), 'focus');
        addon.click();
        expect(focus).toHaveBeenCalledOnce();
        fixture.destroy();
        focus.mockClear();
        addon.click();
        expect(focus).not.toHaveBeenCalled();
    });

    it('submits the form only with an explicit submit type', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const action = element<HTMLButtonElement>(root, '#action');
        expect(action.type).toBe('button');
        expect(action.getAttribute('data-variant')).toBe('ghost');
        expect(action.getAttribute('data-size')).toBe('default');
        action.click();
        expect(fixture.componentInstance.submissions).toBe(0);
        element(root, '#submit').click();
        expect(fixture.componentInstance.submissions).toBe(1);
    });

    it('blocks click and auxclick before the consumer handler and restores the link', async () => {
        const fixture = TestBed.createComponent(InputGroupTestHost);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const link = element<HTMLAnchorElement>(root, '#link');
        fixture.componentInstance.blocked.set(true);
        await fixture.whenStable();
        expect(link.getAttribute('aria-disabled')).toBe('true');
        expect(link.tabIndex).toBe(-1);
        expect(link.hasAttribute('disabled')).toBe(false);
        expect(link.hasAttribute('type')).toBe(false);
        for (const eventName of ['click', 'auxclick']) {
            const event = new MouseEvent(eventName, { bubbles: true, cancelable: true });
            link.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        }
        element(root, '#action').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        expect(fixture.componentInstance.links).toBe(0);
        expect(fixture.componentInstance.actions).toBe(0);
        fixture.componentInstance.blocked.set(false);
        await fixture.whenStable();
        expect(link.tabIndex).toBe(2);
        expect(link.getAttribute('aria-disabled')).toBeNull();
        link.click();
        expect(fixture.componentInstance.links).toBe(1);
    });

    it('allows style overrides without conflicting sizes or spacing', () => {
        const button = inputGroupButtonVariants({
            size: 'icon-xs',
            className: 'size-10 p-2 rounded-none',
        }).split(' ');
        expect(button).toContain('size-10');
        expect(button).not.toContain('size-6');
        expect(button).not.toContain('h-8');
        expect(button).toContain('p-2');
        expect(button).not.toContain('p-0');
        const addon = inputGroupAddonVariants({ align: 'block-start', className: 'px-4 justify-end' }).split(
            ' ',
        );
        expect(addon).toContain('px-4');
        expect(addon).not.toContain('px-2.5');
        expect(addon).not.toContain('justify-start');
    });
});
