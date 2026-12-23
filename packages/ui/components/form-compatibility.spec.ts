import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { By } from '@angular/platform-browser';
import { TestBed } from '@angular/core/testing';
import { FormControl, FormsModule, NgModel, ReactiveFormsModule } from '@angular/forms';
import { disabled, form, FormField, readonly as formReadonly } from '@angular/forms/signals';
import { UiPasswordInputComponent } from '@ui/components/password-input';

const bindings = ['native', 'reactive CVA', 'template-driven CVA', 'Signal Forms'] as const;
type Binding = (typeof bindings)[number];

/**
 * Uses the same public Password Input in each form model. A native owner keeps FormData and
 * native reset observable independently of Angular's directive on the form itself.
 */
@Component({
    imports: [UiPasswordInputComponent, FormsModule, ReactiveFormsModule, FormField],
    changeDetection: ChangeDetectionStrategy.OnPush,
    template: `
        <form ngNoForm>
            @switch (mode()) {
                @case ('native') {
                    <ui-password-input
                        [(value)]="text"
                        [disabled]="locked()"
                        [readonly]="fixed()"
                        name="sample"
                    />
                }
                @case ('reactive CVA') {
                    <ui-password-input [formControl]="control" [readonly]="fixed()" name="sample" />
                }
                @case ('template-driven CVA') {
                    <ui-password-input
                        [(ngModel)]="text"
                        [disabled]="locked()"
                        [readonly]="fixed()"
                        name="sample"
                    />
                }
                @case ('Signal Forms') {
                    <ui-password-input [formField]="fields.sample" />
                }
            }
        </form>
    `,
})
class PasswordMatrixHost {
    readonly mode = signal<Binding>('native');
    readonly locked = signal(false);
    readonly fixed = signal(false);
    readonly text = signal('Initial');
    readonly control = new FormControl('Initial', { nonNullable: true });
    readonly source = signal({ sample: 'Initial' });
    readonly fields = form(this.source, (path) => {
        disabled(path.sample, () => this.locked());
        formReadonly(path.sample, () => this.fixed());
    });

    /**
     * Reads the consumer model instead of treating text in the DOM as proof of propagation.
     */
    value(): string {
        if (this.mode() === 'reactive CVA') return this.control.value;
        if (this.mode() === 'Signal Forms') return this.source().sample;
        return this.text();
    }

    /**
     * Uses each form owner's public touched state. In native mode the component owns it.
     */
    touched(password: UiPasswordInputComponent, templateControl: NgModel | null): boolean {
        switch (this.mode()) {
            case 'reactive CVA':
                return this.control.touched;
            case 'template-driven CVA':
                return templateControl?.touched === true;
            case 'Signal Forms':
                return this.fields.sample().touched();
            case 'native':
                return password.touched();
        }
    }

    /**
     * Writes through each owner to surface loops between writeValue and change callbacks.
     */
    write(value: string): void {
        this.control.setValue(value, { emitEvent: false });
        this.source.set({ sample: value });
        this.text.set(value);
    }

    /**
     * Each owner chooses its reset value. Template-driven forms reset through the NgModel
     * directive while native mode delegates to the browser.
     */
    reset(owner: HTMLFormElement, templateControl: NgModel | null): void {
        switch (this.mode()) {
            case 'reactive CVA':
                this.control.reset();
                break;
            case 'template-driven CVA':
                if (!templateControl) throw new Error('Expected ngModel on the field.');
                templateControl.reset('Initial');
                break;
            case 'Signal Forms':
                this.fields().reset({ sample: 'Initial' });
                break;
            case 'native':
                owner.reset();
                break;
        }
    }
}

describe.each(bindings)('Password Input compatibility · %s', (mode) => {
    afterEach(() => TestBed.resetTestingModule());

    it('preserves IME composition, submits once and reflects readonly, disabled, touched and reset', async () => {
        const fixture = TestBed.createComponent(PasswordMatrixHost);
        const host = fixture.componentInstance;
        host.mode.set(mode);
        await fixture.whenStable();
        const root: HTMLElement = fixture.nativeElement;
        const field = root.querySelector('input');
        const owner = root.querySelector('form');
        if (!field || !owner) throw new Error('The input must render in a native form.');
        expect(field.name).not.toBe('');
        const notifications: string[] = [];
        const injector = fixture.debugElement.query(
            By.directive(UiPasswordInputComponent),
        ).injector;
        const password = injector.get(UiPasswordInputComponent);
        const templateControl = injector.get(NgModel, null);
        // Observe the consumer channel. A model signal can change during a CVA write without
        // invoking the registered form callback or marking a Signal Forms field dirty.
        const reactive = host.control.valueChanges.subscribe((value) => notifications.push(value));
        const template = templateControl?.update.subscribe((value: string) =>
            notifications.push(value),
        );
        const native =
            mode === 'native'
                ? password.value.subscribe((value) => notifications.push(value))
                : null;
        host.write('External');
        await fixture.whenStable();
        expect(field.value).toBe('External');
        expect(notifications).toEqual([]);
        expect(host.fields.sample().dirty()).toBe(false);
        const signalOutput =
            mode === 'Signal Forms'
                ? password.value.subscribe((value) => notifications.push(value))
                : null;
        field.focus();
        field.value = '候';
        field.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
        await fixture.whenStable();
        expect(host.value()).toBe('External');
        field.value = '候補';
        field.dispatchEvent(
            new CompositionEvent('compositionend', { bubbles: true, data: '候補' }),
        );
        field.dispatchEvent(
            new InputEvent('input', { bubbles: true, inputType: 'insertFromComposition' }),
        );
        await fixture.whenStable();
        expect(host.value()).toBe('候補');
        expect(notifications).toEqual(['候補']);
        reactive.unsubscribe();
        template?.unsubscribe();
        native?.unsubscribe();
        signalOutput?.unsubscribe();
        expect(host.touched(password, templateControl)).toBe(false);
        field.blur();
        await fixture.whenStable();
        expect(host.touched(password, templateControl)).toBe(true);
        host.fixed.set(true);
        await fixture.whenStable();
        expect(field.readOnly).toBe(true);
        expect(new FormData(owner).getAll(field.name)).toEqual(['候補']);
        host.fixed.set(false);
        host.locked.set(true);
        host.control.disable();
        await fixture.whenStable();
        expect(field.disabled).toBe(true);
        expect(new FormData(owner).has(field.name)).toBe(false);
        host.locked.set(false);
        host.control.enable();
        await fixture.whenStable();
        host.reset(owner, templateControl);
        await fixture.whenStable();
        expect(host.value()).toBe('Initial');
        expect(field.value).toBe('Initial');
        expect(new FormData(owner).getAll(field.name)).toEqual(['Initial']);
    });
});
