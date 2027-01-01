import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { UiIconComponent } from '@ui/utils';
import { ArrowUpRight, BadgeCheck, Bookmark } from '@lucide/icons';
import { UiBadgeComponent } from '@ui/components/badge';
import type { UiBadgeVariant } from '@ui/components/badge';
import { UiButtonComponent } from '@ui/components/button';
import { UiSpinnerComponent } from '@ui/components/spinner';

/**
 * Label and typed variant for the main set of examples.
 */
interface BadgeVariantExample {
    readonly value: UiBadgeVariant;
    readonly label: string;
}

/**
 * Custom badge color with separate light and dark theme utilities.
 */
interface BadgeColorExample {
    readonly label: string;
    readonly className: string;
}

/**
 * Demonstrates badge variants, native links, icons, and loading states.
 *
 * Uses only public components. Toggle direction and theme to compare logical spacing and colors
 * without reloading the page. Link arrows follow the direction of the example.
 */
@Component({
    selector: 'iex-badge-examples',
    imports: [UiIconComponent, RouterLink, UiBadgeComponent, UiButtonComponent, UiSpinnerComponent],
    host: { class: 'block min-w-0 w-full' },
    template: `
        <div
            class="grid grid-cols-1 items-start gap-6 rounded-lg bg-background p-4 text-foreground sm:grid-cols-2"
            [dir]="direction()"
            [class.dark]="dark()"
            data-example="badge-showcase"
        >
            <section class="example-stack min-w-0 sm:col-span-2">
                <h3 class="text-sm font-medium">All variants</h3>
                <div class="example-row" data-example="badge-variants">
                    @for (item of variants; track item.value) {
                        @if (item.value === 'link') {
                            <a
                                uiBadge
                                variant="link"
                                routerLink="/foundations"
                                fragment="badge-examples"
                            >
                                {{ item.label }}
                            </a>
                        } @else {
                            <ui-badge [variant]="item.value">{{ item.label }}</ui-badge>
                        }
                    }
                </div>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Icons</h3>
                <div class="example-row" data-example="badge-icons">
                    <ui-badge variant="secondary">
                        <ui-icon [icon]="verified" data-icon="inline-start" aria-hidden="true" />
                        Verified
                    </ui-badge>
                    <ui-badge variant="outline">
                        Bookmarked
                        <ui-icon [icon]="bookmark" data-icon="inline-end" aria-hidden="true" />
                    </ui-badge>
                    <ui-badge variant="secondary" class="h-4 py-0 text-[10px]">
                        <ui-icon [icon]="verified" data-icon="inline-start" aria-hidden="true" />
                        Compact
                    </ui-badge>
                </div>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Loading</h3>
                <div class="example-row" data-example="badge-loading">
                    <ui-badge variant="destructive" role="status">
                        <ui-spinner size="xs" data-icon="inline-start" aria-hidden="true" />
                        Deleting
                    </ui-badge>
                    <ui-badge variant="secondary" role="status">
                        Creation
                        <ui-spinner size="xs" data-icon="inline-end" aria-hidden="true" />
                    </ui-badge>
                </div>
            </section>

            <section class="example-stack min-w-0 sm:col-span-2">
                <h3 class="text-sm font-medium">Links</h3>
                <div class="example-row" data-example="badge-links">
                    @for (item of variants; track item.value) {
                        <a
                            uiBadge
                            [variant]="item.value"
                            routerLink="/foundations"
                            fragment="badge-examples"
                        >
                            {{ item.label }}
                            <ui-icon
                                [icon]="arrow"
                                data-icon="inline-end"
                                aria-hidden="true"
                                class="[&:dir(rtl)]:-scale-x-100"
                            />
                        </a>
                    }
                </div>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Custom colors</h3>
                <div class="example-row" data-example="badge-colors">
                    @for (item of colors; track item.label) {
                        <ui-badge [class]="item.className">{{ item.label }}</ui-badge>
                    }
                </div>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Focus and validation</h3>
                <div class="example-row" data-example="badge-focus">
                    <a
                        uiBadge
                        variant="outline"
                        routerLink="/foundations"
                        fragment="badge-examples"
                    >
                        Keyboard accessible
                    </a>
                    <a
                        uiBadge
                        variant="outline"
                        aria-invalid="true"
                        routerLink="/foundations"
                        fragment="badge-examples"
                    >
                        Needs review
                    </a>
                </div>
            </section>

            <section class="example-stack min-w-0">
                <h3 class="text-sm font-medium">Right-to-left text</h3>
                <div class="example-row" dir="rtl" lang="ar" data-example="badge-rtl">
                    <span uiBadge variant="secondary">
                        <ui-icon [icon]="verified" data-icon="inline-start" aria-hidden="true" />
                        تم التحقق
                    </span>
                    <span uiBadge variant="outline">
                        محفوظ
                        <ui-icon [icon]="bookmark" data-icon="inline-end" aria-hidden="true" />
                    </span>
                </div>
            </section>

            <div class="example-row min-w-0 sm:col-span-2">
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
export class BadgeExamplesComponent {
    protected readonly direction = signal<'ltr' | 'rtl'>('ltr');
    protected readonly dark = signal(false);

    protected readonly verified = BadgeCheck;
    protected readonly bookmark = Bookmark;
    protected readonly arrow = ArrowUpRight;

    protected readonly variants: readonly BadgeVariantExample[] = [
        { value: 'default', label: 'Default' },
        { value: 'secondary', label: 'Secondary' },
        { value: 'destructive', label: 'Destructive' },
        { value: 'outline', label: 'Outline' },
        { value: 'ghost', label: 'Ghost' },
        { value: 'link', label: 'Link' },
    ];

    protected readonly colors: readonly BadgeColorExample[] = [
        {
            label: 'Blue',
            className: 'bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300',
        },
        {
            label: 'Green',
            className: 'bg-green-50 text-green-700 dark:bg-green-950 dark:text-green-300',
        },
        { label: 'Sky', className: 'bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300' },
        {
            label: 'Purple',
            className: 'bg-purple-50 text-purple-700 dark:bg-purple-950 dark:text-purple-300',
        },
        { label: 'Red', className: 'bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300' },
    ];

    /**
     * Mirrors the examples while preserving component order and state.
     *
     * Logical CSS properties position the icons without rearranging DOM nodes.
     */
    protected toggleDirection(): void {
        this.direction.update((direction) => (direction === 'ltr' ? 'rtl' : 'ltr'));
    }

    /**
     * Toggles the theme inside the badge demo.
     *
     * User preferences continue to control the application theme.
     */
    protected toggleTheme(): void {
        this.dark.update((dark) => !dark);
    }
}
