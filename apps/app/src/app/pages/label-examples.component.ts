import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { disabled, form, FormField } from '@angular/forms/signals';
import { UiBadgeComponent } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import { UiCheckboxComponent } from '@ui/components/checkbox';
import { UiInputDirective } from '@ui/components/input';
import { UiLabelDirective } from '@ui/components/label';

/**
 * Values of independent demo fields synchronized through a signal form.
 */
interface LabelExampleModel {
    readonly terms: boolean;
    readonly email: string;
    readonly peerConsent: boolean;
    readonly groupConsent: boolean;
    readonly nestedConsent: boolean;
    readonly rtlConsent: boolean;
}

/**
 * Exercises label behavior with native fields and a composite checkbox.
 *
 * Labels use for and id to identify controls. The signal form supplies disabled states. Native
 * browser behavior handles focus and toggling without custom label listeners.
 */
@Component({
    selector: 'iex-label-examples',
    imports: [
        FormField,
        UiBadgeComponent,
        UiButtonComponent,
        UiCheckboxComponent,
        UiInputDirective,
        UiLabelDirective,
    ],
    host: { class: 'block min-w-0 w-full' },
    template: `
        <div
            class="grid grid-cols-1 items-start gap-6 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
            [dir]="direction()"
            [class.dark]="dark()"
            data-example="label-showcase"
        >
            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Checkbox label</h3>
                <div class="flex items-center gap-2">
                    <ui-checkbox id="label-demo-terms" [formField]="fields.terms" />
                    <label uiLabel for="label-demo-terms">I accept the terms</label>
                </div>
                <p class="text-xs text-muted-foreground" data-example="label-terms-state">
                    {{ model().terms ? 'Terms accepted' : 'Click the label or checkbox' }}
                </p>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Field label and badge</h3>
                <div class="grid gap-3">
                    <label uiLabel for="label-demo-email" class="flex-wrap">
                        Email
                        <ui-badge variant="secondary">Optional</ui-badge>
                    </label>
                    <input
                        uiInput
                        id="label-demo-email"
                        type="email"
                        autocomplete="email"
                        class="h-9 rounded-md"
                        placeholder="name@example.com"
                        [formField]="fields.email"
                    />
                </div>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Disabled adjacent input</h3>
                <div class="flex items-center gap-2" data-example="label-peer">
                    <input
                        id="label-demo-peer"
                        type="checkbox"
                        class="peer size-4 shrink-0 accent-primary"
                        [formField]="fields.peerConsent"
                    />
                    <label uiLabel for="label-demo-peer">Receive newsletters</label>
                </div>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Disabled group</h3>
                <div
                    class="group flex items-center gap-2"
                    [attr.data-disabled]="fields.groupConsent().disabled()"
                    data-example="label-group"
                >
                    <ui-checkbox id="label-demo-group" [formField]="fields.groupConsent" />
                    <label uiLabel for="label-demo-group">Event notifications</label>
                </div>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Input inside a label</h3>
                <label uiLabel data-example="label-nested">
                    <input
                        type="checkbox"
                        class="size-4 shrink-0 accent-primary"
                        [formField]="fields.nestedConsent"
                    />
                    Remember selection
                </label>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Right-to-left text</h3>
                <div class="flex items-center gap-2" dir="rtl" lang="ar" data-example="label-rtl">
                    <ui-checkbox id="label-demo-rtl" [formField]="fields.rtlConsent" />
                    <label uiLabel for="label-demo-rtl">أوافق على الشروط والأحكام</label>
                </div>
            </section>

            <div class="example-row min-w-0 sm:col-span-2">
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="locked()"
                    (click)="toggleDisabled()"
                >
                    {{ locked() ? 'Enable inputs' : 'Disable inputs' }}
                </button>
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="direction() === 'rtl'"
                    (click)="toggleDirection()"
                >
                    {{ direction() === 'rtl' ? 'Direction: RTL' : 'Direction: LTR' }}
                </button>
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="dark()"
                    (click)="toggleTheme()"
                >
                    {{ dark() ? 'Theme: dark' : 'Theme: light' }}
                </button>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LabelExamplesComponent {
    protected readonly direction = signal<'ltr' | 'rtl'>('ltr');
    protected readonly dark = signal(false);
    protected readonly locked = signal(true);

    protected readonly model = signal<LabelExampleModel>({
        terms: false,
        email: '',
        peerConsent: false,
        groupConsent: false,
        nestedConsent: false,
        rtlConsent: false,
    });

    /**
     * Shared disabled state for the field and its label container.
     *
     * Apply the rules to just two fields. Keep the remaining examples available to test native
     * label associations.
     */
    protected readonly fields = form(this.model, (path) => {
        disabled(path.peerConsent, { when: () => this.locked() });
        disabled(path.groupConsent, { when: () => this.locked() });
    });

    /**
     * Toggles the disabled rules while preserving form values.
     *
     * Label styles respond to the actual field or its container.
     */
    protected toggleDisabled(): void {
        this.locked.update((locked) => !locked);
    }

    /**
     * Switches text direction within the examples while preserving for and id associations.
     *
     * Each switch preserves the selected field values.
     */
    protected toggleDirection(): void {
        this.direction.update((direction) => (direction === 'ltr' ? 'rtl' : 'ltr'));
    }

    /**
     * Toggles the local theme to check inherited label colors.
     *
     * Application theme settings and form state remain unchanged.
     */
    protected toggleTheme(): void {
        this.dark.update((dark) => !dark);
    }
}
