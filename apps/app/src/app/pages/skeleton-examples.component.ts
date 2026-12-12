import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';

import { UiButtonComponent } from '@ui/components/button';
import {
    UiCardComponent,
    UiCardContentComponent,
    UiCardHeaderComponent,
} from '@ui/components/card';
import { UiSkeletonComponent } from '@ui/components/skeleton';
import type { UiSkeletonAnimation, UiSkeletonTone } from '@ui/components/skeleton';

/**
 * Shows placeholders for common content types and a transition between loading and loaded
 * states.
 *
 * The layout sizes placeholders so lines and tables fit narrow screens. Signals toggle
 * animation and theme without recreating the placeholders. The interactive example announces
 * loading once for the entire region.
 */
@Component({
    selector: 'iex-skeleton-examples',
    imports: [
        UiButtonComponent,
        UiCardComponent,
        UiCardContentComponent,
        UiCardHeaderComponent,
        UiSkeletonComponent,
    ],
    template: `
        <div [class.dark]="dark()" class="min-w-0 rounded-xl bg-background text-foreground">
            <div class="mb-6 flex flex-wrap gap-2">
                <button
                    uiButton
                    size="sm"
                    variant="outline"
                    [attr.aria-pressed]="dark()"
                    (click)="toggleTheme()"
                >
                    Dark Skeleton theme
                </button>
                <button
                    uiButton
                    size="sm"
                    variant="outline"
                    [attr.aria-pressed]="animated()"
                    (click)="toggleAnimation()"
                >
                    Pulse animation
                </button>
            </div>

            <div class="grid min-w-0 gap-8 md:grid-cols-2">
                <section class="min-w-0 space-y-3" data-example="skeleton-avatar">
                    <h3 class="text-sm font-medium">Avatar</h3>
                    <div class="flex w-full items-center gap-4">
                        <ui-skeleton
                            [animation]="animation()"
                            class="size-10 shrink-0 rounded-full"
                        />
                        <div class="grid min-w-0 gap-2">
                            <ui-skeleton [animation]="animation()" class="h-4 w-37.5 max-w-full" />
                            <ui-skeleton [animation]="animation()" class="h-4 w-25 max-w-full" />
                        </div>
                    </div>
                </section>

                <section class="min-w-0 space-y-3" data-example="skeleton-card">
                    <h3 class="text-sm font-medium">Card</h3>
                    <ui-card class="w-full">
                        <ui-card-header>
                            <ui-skeleton [animation]="animation()" class="h-4 w-2/3" />
                            <ui-skeleton [animation]="animation()" class="h-4 w-1/2" />
                        </ui-card-header>
                        <ui-card-content>
                            <ui-skeleton [animation]="animation()" class="aspect-square w-full" />
                        </ui-card-content>
                    </ui-card>
                </section>

                <section class="min-w-0 space-y-3" data-example="skeleton-text">
                    <h3 class="text-sm font-medium">Text</h3>
                    <div class="flex w-full flex-col gap-2">
                        <ui-skeleton [animation]="animation()" class="h-4 w-full" />
                        <ui-skeleton [animation]="animation()" class="h-4 w-full" />
                        <ui-skeleton [animation]="animation()" class="h-4 w-3/4" />
                    </div>
                </section>

                <section class="min-w-0 space-y-3" data-example="skeleton-form">
                    <h3 class="text-sm font-medium">Form</h3>
                    <div class="flex w-full flex-col gap-7">
                        <div class="flex flex-col gap-3">
                            <ui-skeleton [animation]="animation()" class="h-4 w-20" />
                            <ui-skeleton [animation]="animation()" class="h-10 w-full" />
                        </div>
                        <div class="flex flex-col gap-3">
                            <ui-skeleton [animation]="animation()" class="h-4 w-24" />
                            <ui-skeleton [animation]="animation()" class="h-10 w-full" />
                        </div>
                        <ui-skeleton [animation]="animation()" class="h-9 w-24" />
                    </div>
                </section>

                <section class="min-w-0 space-y-3" data-example="skeleton-table">
                    <h3 class="text-sm font-medium">Table</h3>
                    <div class="flex w-full flex-col gap-2">
                        @for (row of tableRows; track row) {
                            <div class="flex min-w-0 gap-4">
                                <ui-skeleton [animation]="animation()" class="h-4 min-w-0 flex-1" />
                                <ui-skeleton
                                    [animation]="animation()"
                                    class="h-4 w-24 max-w-[30%]"
                                />
                                <ui-skeleton
                                    [animation]="animation()"
                                    class="h-4 w-20 max-w-[25%]"
                                />
                            </div>
                        }
                    </div>
                </section>

                <section dir="rtl" class="min-w-0 space-y-3" data-example="skeleton-rtl">
                    <h3 class="text-sm font-medium">واجهة عربية · RTL</h3>
                    <div class="flex w-full items-center gap-4">
                        <ui-skeleton
                            [animation]="animation()"
                            class="size-10 shrink-0 rounded-full"
                        />
                        <div class="grid min-w-0 gap-2">
                            <ui-skeleton [animation]="animation()" class="h-4 w-37.5 max-w-full" />
                            <ui-skeleton [animation]="animation()" class="h-4 w-25 max-w-full" />
                        </div>
                    </div>
                </section>

                <section class="min-w-0 space-y-3" data-example="skeleton-tones">
                    <h3 class="text-sm font-medium">Additional tones</h3>
                    @for (tone of tones; track tone.value) {
                        <div class="grid gap-2">
                            <p class="text-xs text-muted-foreground">{{ tone.label }}</p>
                            <ui-skeleton
                                [animation]="animation()"
                                [tone]="tone.value"
                                class="h-4 w-full"
                            />
                        </div>
                    }
                </section>

                <section class="min-w-0 space-y-3" data-example="skeleton-loading">
                    <h3 class="text-sm font-medium">Loading state</h3>
                    <button uiButton size="sm" variant="outline" (click)="toggleLoading()">
                        {{ loading() ? 'Show content' : 'Show loading state' }}
                    </button>
                    <div [attr.aria-busy]="loading()" class="flex h-10 w-full items-center gap-4">
                        @if (loading()) {
                            <ui-skeleton
                                [animation]="animation()"
                                class="size-10 shrink-0 rounded-full"
                            />
                            <div class="grid min-w-0 gap-2">
                                <ui-skeleton
                                    [animation]="animation()"
                                    class="h-4 w-37.5 max-w-full"
                                />
                                <ui-skeleton
                                    [animation]="animation()"
                                    class="h-4 w-25 max-w-full"
                                />
                            </div>
                        } @else {
                            <div
                                aria-hidden="true"
                                class="grid size-10 shrink-0 place-items-center rounded-full bg-muted text-sm font-medium"
                            >
                                AK
                            </div>
                            <div class="grid min-w-0 gap-2 text-xs leading-4">
                                <p class="truncate font-medium">Alexander Kim</p>
                                <p class="truncate text-muted-foreground">Team member</p>
                            </div>
                        }
                    </div>
                    <p role="status" class="text-xs text-muted-foreground">{{ loadingStatus() }}</p>
                </section>
            </div>
        </div>
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SkeletonExamplesComponent {
    protected readonly dark = signal(false);
    protected readonly animated = signal(true);
    protected readonly loading = signal(true);
    protected readonly tableRows = [1, 2, 3] as const;
    protected readonly tones: readonly {
        readonly value: UiSkeletonTone;
        readonly label: string;
    }[] = [
        { value: 'default', label: 'Standard' },
        { value: 'soft', label: 'Soft' },
        { value: 'strong', label: 'High contrast' },
    ];

    protected readonly animation = computed<UiSkeletonAnimation>(() => {
        return this.animated() ? 'pulse' : 'none';
    });

    protected readonly loadingStatus = computed<string>(() => {
        return this.loading() ? 'Loading data.' : 'Data loaded.';
    });

    /**
     * Changes the theme inside the examples and preserves the page settings. Placeholders
     * inherit their colors from semantic tokens.
     */
    protected toggleTheme(): void {
        this.dark.update((value) => !value);
    }

    /**
     * Toggles pulsing across the existing DOM elements. The system's reduced motion preference
     * still applies.
     */
    protected toggleAnimation(): void {
        this.animated.update((value) => !value);
    }

    /**
     * Switches between the placeholder and content without changing the profile row height. The
     * user controls the transition, so no background timers are needed.
     */
    protected toggleLoading(): void {
        this.loading.update((value) => !value);
    }
}
