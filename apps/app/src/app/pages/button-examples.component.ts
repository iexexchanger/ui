import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIconComponent } from '@ui/utils';
import { ArrowRight, Plus } from '@lucide/icons';
import { UiButtonComponent, buttonVariants } from '@ui/components/button';
import type { UiButtonSize, UiButtonVariant } from '@ui/components/button';
import { UiSpinnerComponent } from '@ui/components/spinner';

/**
 * Interactive examples of Button sizes and variants. Arrows follow the direction selected
 * in the example, independently of the surrounding page.
 */
@Component({
    selector: 'iex-button-examples',
    imports: [UiIconComponent, RouterLink, UiButtonComponent, UiSpinnerComponent],
    // This component is a grid item and must allow the card to shrink.
    host: { class: 'block min-w-0 w-full' },
    template: `
        <div
            class="grid grid-cols-1 items-start gap-6 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
            [dir]="direction()"
            [class.dark]="dark()"
            data-example="button-showcase"
        >
            <section class="example-stack min-w-0 sm:col-span-2">
                <h3 class="text-sm font-medium">Variants</h3>
                <div class="example-row" data-example="button-variants">
                    @for (item of variants; track item.value) {
                        <button uiButton [variant]="item.value" (click)="action.set(item.label)">
                            {{ item.label }}
                        </button>
                    }
                </div>
            </section>
            <section class="example-stack min-w-0 sm:col-span-2">
                <h3 class="text-sm font-medium">All sizes</h3>
                <div class="example-row" data-example="button-sizes">
                    @for (item of sizes; track item.value) {
                        <button uiButton variant="outline" [size]="item.value">
                            {{ item.label }}
                        </button>
                        <button
                            uiButton
                            variant="outline"
                            [size]="item.icon"
                            [attr.aria-label]="'Add, ' + item.label"
                        >
                            <ui-icon [icon]="plus" />
                        </button>
                    }
                </div>
            </section>
            <section class="example-stack min-w-0 sm:col-span-2">
                <h3 class="text-sm font-medium">Icons in every size</h3>
                <div class="example-row" data-example="button-icon-sizes">
                    @for (item of sizes; track item.value) {
                        <button
                            uiButton
                            variant="outline"
                            [size]="item.value"
                            [attr.data-example-size]="item.value"
                        >
                            <ui-icon [icon]="plus" data-icon="inline-start" />
                            {{ item.label }}
                            <ui-icon
                                [icon]="arrow"
                                data-icon="inline-end"
                                class="[&:dir(rtl)]:rotate-180"
                            />
                        </button>
                    }
                </div>
            </section>
            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Icons and rounded corners</h3>
                <div class="example-row" data-example="button-icons">
                    <button uiButton variant="outline">
                        <ui-icon [icon]="plus" data-icon="inline-start" />
                        Create
                    </button>
                    <button uiButton variant="outline">
                        Continue
                        <ui-icon
                            [icon]="arrow"
                            data-icon="inline-end"
                            class="[&:dir(rtl)]:rotate-180"
                        />
                    </button>
                    <button uiButton class="rounded-full">
                        Get Started
                        <ui-icon
                            [icon]="arrow"
                            data-icon="inline-end"
                            class="[&:dir(rtl)]:rotate-180"
                        />
                    </button>
                </div>
            </section>
            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Disabled and invalid states</h3>
                <div class="example-row">
                    <button uiButton disabled>Disabled</button>
                    <button uiButton variant="outline" disabled focusableWhenDisabled>
                        Focusable when disabled
                    </button>
                    <button uiButton variant="outline" aria-invalid="true">Validation error</button>
                </div>
            </section>
            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Loading while preserving focus</h3>
                <button
                    uiButton
                    [disabled]="saving()"
                    focusableWhenDisabled
                    [attr.aria-busy]="saving()"
                    aria-labelledby="button-demo-save-label"
                    (click)="save()"
                >
                    @if (saving()) {
                        <ui-spinner size="sm" data-icon="inline-start" aria-hidden="true" />
                    }
                    <span id="button-demo-save-label">
                        {{ saving() ? 'Saving…' : 'Save example' }}
                    </span>
                </button>
            </section>
            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Links and other HTML elements</h3>
                <div class="example-row">
                    <a
                        [class]="linkClass"
                        routerLink="/foundations"
                        fragment="button-group-examples"
                    >
                        Explore Button Group
                    </a>
                    <span
                        uiButton
                        variant="secondary"
                        (click)="action.set('Span button activated')"
                    >
                        Button on a span
                    </span>
                </div>
            </section>
            <div class="example-row sm:col-span-2">
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="direction() === 'rtl'"
                    (click)="toggleDirection()"
                >
                    RTL buttons
                </button>
                <button
                    uiButton
                    variant="outline"
                    size="sm"
                    [attr.aria-pressed]="dark()"
                    (click)="dark.set(!dark())"
                >
                    Dark button theme
                </button>
                <p class="text-sm text-muted-foreground" aria-live="polite">{{ action() }}</p>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ButtonExamplesComponent {
    protected readonly plus = Plus;
    protected readonly arrow = ArrowRight;
    protected readonly linkClass = buttonVariants({ variant: 'outline' });
    protected readonly direction = signal<'ltr' | 'rtl'>('ltr');
    protected readonly dark = signal(false);
    protected readonly saving = signal(false);
    protected readonly action = signal('Choose an action or try keyboard navigation.');
    protected readonly variants: readonly {
        readonly value: UiButtonVariant;
        readonly label: string;
    }[] = [
        { value: 'default', label: 'Primary' },
        { value: 'outline', label: 'Outline' },
        { value: 'secondary', label: 'Secondary' },
        { value: 'ghost', label: 'Ghost' },
        { value: 'destructive', label: 'Delete' },
        { value: 'link', label: 'Link' },
    ];
    protected readonly sizes: readonly {
        readonly value: UiButtonSize;
        readonly icon: UiButtonSize;
        readonly label: string;
    }[] = [
        { value: 'xs', icon: 'icon-xs', label: 'XS' },
        { value: 'sm', icon: 'icon-sm', label: 'SM' },
        { value: 'default', icon: 'icon', label: 'Default' },
        { value: 'lg', icon: 'icon-lg', label: 'LG' },
    ];
    private completionTimer: ReturnType<typeof setTimeout> | undefined;

    /**
     * Cancels the demo timer when the user leaves the page.
     *
     * The page's DestroyRef owns cleanup so the timer cannot update signals after the example
     * is removed.
     */
    constructor() {
        inject(DestroyRef).onDestroy(() => clearTimeout(this.completionTimer));
    }

    /**
     * Simulates an action and blocks repeated clicks until it finishes.
     *
     * The button stays in the tab order while disabled. When the timer expires, the example
     * clears the pending state and enables the button.
     */
    protected save(): void {
        if (this.saving()) {
            return;
        }
        this.saving.set(true);
        this.completionTimer = setTimeout(() => {
            this.saving.set(false);
            this.action.set('Example saved');
        }, 1200);
    }

    /**
     * Mirrors logical spacing and directional icons across the example.
     *
     * Only the display direction changes. DOM order stays fixed for keyboard navigation checks.
     */
    protected toggleDirection(): void {
        this.direction.update((value) => (value === 'ltr' ? 'rtl' : 'ltr'));
    }
}
